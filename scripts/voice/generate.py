"""Generate the companion's voice lines (run by .github/workflows/voice-lines.yml).

Voice: Chatterbox Multilingual (Resemble AI, MIT licence) conditioned on a
male reference built from the CMU ARCTIC "rms" speaker (recorded for speech
synthesis research, permissive licence). No personal recording is used.

For every line and locale: generate several takes, transcribe each with
Whisper, keep the take closest to the text with a sane length, and export it
as a small mono MP3 to out/voice/{locale}/{id}.mp3. Every take and a
report.json (transcripts, scores, median pitch) are kept for review.
"""

import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
import torch
import torchaudio as ta
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from faster_whisper import WhisperModel

HERE = Path(__file__).parent
OUT = Path("out")
TAKES = 3
LINES = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))
ARCTIC = Path(sys.argv[1])  # extracted cmu_us_rms_arctic/wav


def build_reference() -> Path:
    """~12 s of clean, consistent male speech from the first ARCTIC prompts."""
    pieces, total = [], 0.0
    for wav in sorted(ARCTIC.glob("arctic_a0*.wav")):
        audio, sr = librosa.load(wav, sr=24000)
        audio, _ = librosa.effects.trim(audio, top_db=35)
        pieces.append(audio)
        pieces.append(np.zeros(int(0.25 * sr), dtype=np.float32))
        total += len(audio) / sr
        if total >= 12:
            break
    ref = OUT / "reference.wav"
    sf.write(ref, np.concatenate(pieces), 24000)
    return ref


def median_pitch(path: Path) -> float:
    audio, sr = librosa.load(path, sr=16000)
    f0, voiced, _ = librosa.pyin(audio, fmin=60, fmax=400, sr=sr)
    f0 = f0[voiced] if voiced is not None else f0
    f0 = f0[~np.isnan(f0)]
    return float(np.median(f0)) if f0.size else 0.0


DIACRITICS = re.compile(r"[\u064B-\u0652\u0640]")


def normalise(text: str) -> str:
    text = DIACRITICS.sub("", text.lower())
    text = re.sub(r"[إأآ]", "ا", text).replace("ة", "ه").replace("ى", "ي")
    return re.sub(r"[^\w]+", " ", text).strip()


def similarity(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, normalise(a), normalise(b)).ratio()


OUT.mkdir(exist_ok=True)
reference = build_reference()
print(f"reference median pitch: {median_pitch(reference):.0f} Hz", flush=True)

torch.set_num_threads(4)
tts = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
asr = WhisperModel("small", device="cpu", compute_type="int8")

report = {}
for line_id, texts in LINES.items():
    for locale, text in texts.items():
        takes_dir = OUT / "takes" / locale / line_id
        takes_dir.mkdir(parents=True, exist_ok=True)
        scored = []
        for take in range(TAKES):
            torch.manual_seed(1000 + take)
            wav = tts.generate(
                text,
                language_id=locale,
                audio_prompt_path=str(reference),
                exaggeration=0.45,
                cfg_weight=0.5,
                temperature=0.75,
            )
            wav_path = takes_dir / f"take{take}.wav"
            ta.save(str(wav_path), wav, tts.sr)
            seconds = wav.shape[-1] / tts.sr
            segments, _ = asr.transcribe(str(wav_path), language=locale, beam_size=5)
            heard = " ".join(s.text for s in segments).strip()
            score = similarity(text, heard)
            expected = max(1.0, len(text) / 13)  # ~13 characters a second
            if not (0.5 * expected <= seconds <= 2.2 * expected):
                score -= 0.3
            scored.append(
                {"take": take, "seconds": round(seconds, 2), "heard": heard, "score": round(score, 3)}
            )
            print(f"{locale}/{line_id} take{take}: {score:.3f} {seconds:.1f}s | {heard}", flush=True)
        best = max(scored, key=lambda s: s["score"])
        final_dir = OUT / "voice" / locale
        final_dir.mkdir(parents=True, exist_ok=True)
        final = final_dir / f"{line_id}.mp3"
        subprocess.run(
            [
                "ffmpeg", "-v", "error", "-y",
                "-i", str(takes_dir / f"take{best['take']}.wav"),
                "-af",
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                "loudnorm=I=-18:TP=-2:LRA=7",
                "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k",
                str(final),
            ],
            check=True,
        )
        report[f"{locale}/{line_id}"] = {
            "text": text,
            "best": best,
            "pitchHz": round(median_pitch(final), 1),
            "takes": scored,
        }

(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print("done", len(report), "clips")
