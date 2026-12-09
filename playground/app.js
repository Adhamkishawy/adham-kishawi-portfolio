/**
 * app.js — playground wiring: theme, input (keyboard + dock), inspector,
 * atlas strip. The mascot engine itself lives in mascot-engine.js and stays
 * embeddable (no UI dependencies).
 */
import { PortfolioMascot } from './mascot-engine.js';

/* ---------------------------------------------------------------- themes */
const CANVAS_THEMES = {
  dark: {
    bgStops: ['#141A26', '#0E1118'],
    gridDot: 'rgba(190, 205, 230, 0.07)',
    floorFill: '#181D29', floorEdge: '#2E3648',
    floorTick: 'rgba(190, 205, 230, 0.08)',
    floorLabel: 'rgba(190, 205, 230, 0.30)',
    floorShadow: 'rgba(0, 0, 0, 0.35)',
    cardFill: '#1B2130', cardStroke: '#303A4E',
    cardTop: 'rgba(232, 165, 75, 0.10)', cardTopLine: 'rgba(232, 165, 75, 0.55)',
    cardIcon: '#E8A54B', cardLabel: '#F2EFE8', cardSub: 'rgba(242, 239, 232, 0.55)',
    cardShadow: 'rgba(0, 0, 0, 0.30)',
    speedLine: 'rgba(226, 233, 245, 0.25)',
    dust: 'rgba(196, 200, 210, 0.85)', spark: '#FFE3A6',
    bubbleFill: '#F8F5EE', bubbleStroke: '#10131A',
    bubbleText: '#14171F', bubbleSub: 'rgba(20, 23, 31, 0.58)',
  },
  light: {
    bgStops: ['#FBF8F1', '#EFE9DC'],
    gridDot: 'rgba(20, 23, 31, 0.08)',
    floorFill: '#E9E2D2', floorEdge: '#C9BFA6',
    floorTick: 'rgba(20, 23, 31, 0.10)',
    floorLabel: 'rgba(20, 23, 31, 0.35)',
    floorShadow: 'rgba(90, 75, 45, 0.14)',
    cardFill: '#FFFDF8', cardStroke: '#CFC6AE',
    cardTop: 'rgba(168, 82, 10, 0.08)', cardTopLine: 'rgba(168, 82, 10, 0.55)',
    cardIcon: '#A8520A', cardLabel: '#14171F', cardSub: 'rgba(20, 23, 31, 0.55)',
    cardShadow: 'rgba(90, 75, 45, 0.16)',
    speedLine: 'rgba(20, 23, 31, 0.20)',
    dust: 'rgba(140, 130, 110, 0.8)', spark: '#B4680F',
    bubbleFill: '#14171F', bubbleStroke: '#F2EFE8',
    bubbleText: '#F8F5EE', bubbleSub: 'rgba(248, 245, 238, 0.62)',
  },
};

/* ---------------------------------------------------------------- helpers */
const $ = (id) => document.getElementById(id);

const canvas = $('stage');
const engine = new PortfolioMascot(canvas, {
  manifestUrl: '../sprites/sprites-manifest.json',
  atlasUrl: '../sprites/clean/mascot-atlas.png',
  theme: CANVAS_THEMES.dark,
  onFrame: (name) => highlightAtlas(name),
  onState: (r) => onEngineState(r),
});

/* ---------------------------------------------------------------- theme */
let themeName = 'dark';
function applyTheme(next) {
  themeName = next;
  document.documentElement.dataset.theme = next;
  engine.setTheme(CANVAS_THEMES[next]);
  $('btn-theme').setAttribute('aria-pressed', next === 'light' ? 'true' : 'false');
}
$('btn-theme').addEventListener('click', () => applyTheme(themeName === 'dark' ? 'light' : 'dark'));

/* ------------------------------------------------------------- sunglasses */
function toggleCool() { engine.actions.push('glasses'); }
$('btn-cool').addEventListener('click', toggleCool);
$('dk-cool').addEventListener('click', toggleCool);

/* ------------------------------------------------------------- inspector */
const inspector = $('inspector');
const scrim = $('insp-scrim');
function openInspector(open) {
  inspector.classList.toggle('open', open);
  inspector.setAttribute('aria-hidden', open ? 'false' : 'true');
  try { inspector.inert = !open; } catch (_) { /* older browsers */ }
  scrim.hidden = !open;
  $('btn-inspector').setAttribute('aria-pressed', open ? 'true' : 'false');
}
$('btn-inspector').addEventListener('click', () => openInspector(!inspector.classList.contains('open')));
$('btn-insp-close').addEventListener('click', () => openInspector(false));
scrim.addEventListener('click', () => openInspector(false));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && inspector.classList.contains('open')) openInspector(false);
});

/* ---------------------------------------------------------------- input */
const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyW: 'jump', ArrowUp: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash',
};

addEventListener('keydown', (e) => {
  if (e.repeat) { if (KEYMAP[e.code]) e.preventDefault(); return; }
  const slot = KEYMAP[e.code];
  if (slot) { engine.input[slot] = true; e.preventDefault(); return; }
  if (e.code === 'KeyG') { toggleCool(); return; }
  if (e.code === 'KeyE') { engine.actions.push('wave'); return; }
  if (e.code === 'KeyQ') { engine.actions.push('guide'); return; }
});
addEventListener('keyup', (e) => {
  const slot = KEYMAP[e.code];
  if (slot) { engine.input[slot] = false; e.preventDefault(); }
});
addEventListener('blur', () => {
  engine.input.left = engine.input.right = engine.input.jump = engine.input.dash = false;
});

/* hold-to-move dock buttons */
function holdButton(id, slot) {
  const btn = $(id);
  const on = (e) => { e.preventDefault(); engine.input[slot] = true; btn.classList.add('pressed'); };
  const off = () => { engine.input[slot] = false; btn.classList.remove('pressed'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
holdButton('dk-left', 'left');
holdButton('dk-right', 'right');
holdButton('dk-jump', 'jump');
$('dk-dash').addEventListener('click', () => { engine.input.dash = true; setTimeout(() => { engine.input.dash = false; }, 60); });
$('dk-wave').addEventListener('click', () => engine.actions.push('wave'));
$('dk-guide').addEventListener('click', () => engine.actions.push('guide'));

/* ------------------------------------------------------- stage pointer */
function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
canvas.addEventListener('pointerdown', (e) => {
  const w = toWorld(e);
  engine.handleStageClick(w.x, w.y);
});
canvas.addEventListener('pointermove', (e) => {
  const w = toWorld(e);
  engine.handleCursorMove(w.x, w.y);
});

/* ------------------------------------------------------------- inspector */
const sliders = [
  ['sl-walk', 'ov-walk', 'walkSpeed', (v) => v],
  ['sl-jump', 'ov-jump', 'jumpForce', (v) => v],
  ['sl-dash', 'ov-dash', 'dashSpeed', (v) => v],
  ['sl-scale', 'ov-scale', 'scale', (v) => (+v).toFixed(2)],
];
for (const [sid, oid, prop, fmt] of sliders) {
  const el = $(sid), out = $(oid);
  el.addEventListener('input', () => {
    engine.tunables[prop] = +el.value;
    out.textContent = fmt(el.value);
  });
}
$('ck-debug').addEventListener('change', (e) => engine.setDebug(e.target.checked));

/* readout (throttled to ~10 Hz) */
let lastReadout = 0;
let lastCool = null;
function onEngineState(r) {
  if (r.coolMode !== lastCool) {
    lastCool = r.coolMode;
    const pressed = r.coolMode ? 'true' : 'false';
    $('btn-cool').setAttribute('aria-pressed', pressed);
    $('dk-cool').setAttribute('aria-pressed', pressed);
  }
  const now = performance.now();
  if (now - lastReadout < 100) return;
  lastReadout = now;
  $('ro-state').textContent = r.state;
  $('ro-facing').textContent = r.facing === 'right' ? '→ right' : '← left';
  $('ro-vel').textContent = `${r.vx}, ${r.vy}`;
  const coolEl = $('ro-cool');
  coolEl.textContent = r.coolMode ? 'ON' : 'OFF';
  coolEl.classList.toggle('on', r.coolMode);
  $('ro-fps').textContent = String(r.fps);
  $('ro-frame').textContent = r.frame;
  $('ro-cd').textContent = r.dashCd > 0 ? `${r.dashCd.toFixed(2)}s` : 'ready';
  $('ro-ground').textContent = r.grounded ? 'grounded' : 'airborne';
}

/* atlas strip */
const stripCells = {};
function buildAtlasStrip() {
  const strip = $('atlas-strip');
  strip.innerHTML = '';
  for (const f of engine.manifest.frames) {
    const fig = document.createElement('figure');
    fig.className = 'atlas-cell';
    const c = document.createElement('canvas');
    c.width = 128; c.height = 160;
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(engine.atlas, f.index * engine.cellW, 0, engine.cellW, engine.cellH,
      8, 0, 112, 140);
    const cap = document.createElement('figcaption');
    cap.textContent = f.name;
    fig.append(c, cap);
    strip.append(fig);
    stripCells[f.name] = fig;
  }
  highlightAtlas(engine.frameName);
}
function highlightAtlas(name) {
  for (const k in stripCells) stripCells[k].classList.toggle('active', k === name);
}

/* ------------------------------------------------------------- resize */
function fitStage() {
  const wrap = canvas.parentElement;
  engine.resize(wrap.clientWidth, wrap.clientHeight);
}
let _fitRaf = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(_fitRaf);
  _fitRaf = requestAnimationFrame(fitStage);
}).observe(canvas.parentElement);
addEventListener('orientationchange', () => setTimeout(fitStage, 120));

/* --------------------------------------------------------------- boot */
(async () => {
  applyTheme('dark');
  try {
    await engine.init();
    buildAtlasStrip();
    fitStage();
    engine.say({ ar: 'أهلاً! تحرّك بي أو انقر الأرض لأتبعك', en: 'Hey! move me, or click the floor to call me' }, 3.2);
    const loading = $('stage-loading');
    loading.hidden = true;
  } catch (err) {
    const loading = $('stage-loading');
    loading.innerHTML = `<small>failed to load sprites — run: python -m http.server</small>`;
    loading.hidden = false;
    console.error(err);
  }
})();
