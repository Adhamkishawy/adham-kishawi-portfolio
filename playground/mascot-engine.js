/**
 * mascot-engine.js — PortfolioMascot
 * ---------------------------------------------------------------------------
 * Self-contained, embeddable 2D mascot engine (Hollow-Knight-inspired feel).
 * Zero dependencies. Expects a manifest + horizontal atlas produced by
 * scripts/process_sprites.py (256x320 cells, baselineY = 304).
 *
 *   import { PortfolioMascot } from './mascot-engine.js';
 *   const mascot = new PortfolioMascot(canvas, { ... });
 *   await mascot.init();
 *
 * Features
 *  - fixed 1/60s timestep physics w/ accumulator (frame-rate independent)
 *  - walk: crisp accel / friction, instant flip, stride bob + tilt + dust
 *  - jump: variable height, coyote time (110ms), jump buffer (110ms),
 *          takeoff stretch + 110ms landing squash + dust bursts
 *  - dash: 155ms zero-gravity burst, 5 fading afterimages, wind lines,
 *          0.55s cooldown
 *  - coolMode (G): native coolIdle / coolGuide poses + procedural silver
 *          double-bridge squared navigator sunglasses on the 5 action poses,
 *          mirrored correctly when facing left
 *  - emotes: wave (E) / guide (Q) with Arabic speech bubbles
 *  - mouse: click character -> hop + wave, click floor/platforms -> autonomous
 *          walk/jump toward the point, idle cursor glance
 * ---------------------------------------------------------------------------
 */
export class PortfolioMascot {

  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.manifestUrl = opts.manifestUrl || '../sprites/sprites-manifest.json';
    this.atlasUrl = opts.atlasUrl || '../sprites/clean/mascot-atlas.png';
    this.onFrame = opts.onFrame || null;     // (frameName) => void  (inspector strip)
    this.onState = opts.onState || null;     // (report) => void
    this.theme = opts.theme || null;

    // ---- world layout (x = fraction of width, dy = px above the floor) ----
    // jump apex at defaults ~= 114px, so each step is <= ~104px high and the
    // second card is reachable from the first (jump-through one-way tops).
    this.layout = opts.platforms || [
      { id: 'about',    fx: 0.13, dy: 100, fw: 0.24, ar: 'عنّي',    en: 'About Me' },
      { id: 'projects', fx: 0.41, dy: 196, fw: 0.26, ar: 'مشاريعي', en: 'Featured Projects' },
    ];

    // ---- tunables (inspector sliders bind here) ---------------------------
    this.tunables = Object.assign({
      walkSpeed: 285, accel: 2800, friction: 2400, airControl: 0.68,
      gravity: 2150, jumpForce: 745, jumpCut: 230,
      dashSpeed: 645, dashTime: 0.155, dashCooldown: 0.55,
      scale: 0.72,
    }, opts.tunables || {});

    // ---- input --------------------------------------------------------------
    this.input = { left: false, right: false, jump: false, dash: false };
    this._prev = { jump: false, dash: false };
    this.actions = [];            // one-shot queue: 'wave' | 'guide' | 'glasses' | 'poke'
    this.cursor = null;           // {x, y} in world coords

    // ---- character ----------------------------------------------------------
    this.char = {
      x: 120, y: 0, vx: 0, vy: 0, facing: 1,
      grounded: true, groundId: 'floor',
      state: 'idle', stateT: 0,
      coyote: 0, jumpBuf: 0, jumpHeld: false,
      dashT: 0, dashCd: 0, dashStep: 0,
      cool: false, coolAnimT: -1,
      emote: null, emoteT: 0,
      squashX: 1, squashY: 1,
      walkPhase: 0, stepT: 0,
      target: null,               // autonomous move target {x, groundY, platform}
    };

    this.afterimages = [];        // {x, y, frame, facing, t}
    this.particles = [];          // dust / sparkle
    this.speedLines = [];         // {x, y, len, t, facing}
    this.bubble = null;           // {ar, en, t, ttl}
    this.platformBubbleCd = {};   // id -> remaining cooldown

    // ---- timing --------------------------------------------------------------
    this._acc = 0;
    this._last = null;
    this._raf = null;
    this.fps = 60;
    this.frameName = 'idle';
    this.debug = false;

    // resolved on init/resize
    this.W = 0; this.H = 0; this.dpr = 1;
    this.floorY = 0;
    this.platforms = [];
    this.frames = {};             // name -> index
    this.eyeAnchors = {};         // name -> {x,y,width,tiltDeg}
  }

  /* ------------------------------------------------------------------ init */
  async init() {
    const [manifest, atlas] = await Promise.all([
      fetch(this.manifestUrl).then(r => {
        if (!r.ok) throw new Error(`manifest ${r.status}`);
        return r.json();
      }),
      new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error('atlas failed to load'));
        img.src = this.atlasUrl;
      }),
    ]);
    this.manifest = manifest;
    this.atlas = atlas;
    this.cellW = manifest.cellWidth || 256;
    this.cellH = manifest.cellHeight || 320;
    this.baselineY = manifest.baselineY || 304;
    for (const f of manifest.frames) {
      this.frames[f.name] = f.index;
      if (f.eyeAnchor) this.eyeAnchors[f.name] = f.eyeAnchor;
    }
    this.resize(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540);
    this.char.x = Math.min(140, this.W * 0.14);
    this.char.y = this.floorY;
    this._last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      let dt = (now - this._last) / 1000;
      this._last = now;
      if (dt > 0.25) dt = 0.25;                 // tab-switch guard
      this.fps += ((1 / Math.max(dt, 1e-4)) - this.fps) * 0.06;
      this._acc += dt;
      const step = 1 / 60;
      let n = 0;
      while (this._acc >= step && n < 6) { this.update(step); this._acc -= step; n++; }
      this.render();
    };
    this._raf = requestAnimationFrame(loop);
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  /* ----------------------------------------------------------------- resize */
  resize(cssW, cssH) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = Math.max(320, Math.round(cssW));
    this.H = Math.max(240, Math.round(cssH));
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.floorY = this.H - 58;
    this.platforms = this.layout.map(p => ({
      ...p,
      x: Math.round(p.fx * this.W),
      y: Math.max(76, this.floorY - p.dy),
      w: Math.round(p.fw * this.W),
      h: 56,
    }));
    // keep character inside the stage
    this.char.x = Math.min(Math.max(this.char.x, 40), this.W - 40);
    if (this.char.grounded) this.char.y = this.groundUnder(this.char.x, this.char.y) ?? this.floorY;
  }

  setTheme(theme) { this.theme = theme; }
  setDebug(on) { this.debug = !!on; }

  /* ------------------------------------------------------------- collisions */
  groundUnder(x, y) {
    // highest surface at or below y+1 at horizontal x (floor + one-way tops)
    let best = this.floorY;
    for (const p of this.platforms) {
      if (x >= p.x - 6 && x <= p.x + p.w + 6 && p.y + 1 >= y - 1 && p.y < best) {
        best = p.y;
      }
    }
    return best === this.floorY ? this.floorY : best;
  }

  platformAt(x, y) {
    for (const p of this.platforms) {
      if (Math.abs(y - p.y) < 2 && x >= p.x - 6 && x <= p.x + p.w + 6) return p;
    }
    return null;
  }

  /* ----------------------------------------------------------------- update */
  update(dt) {
    const c = this.char, T = this.tunables, inp = this.input;

    // ----- one-shot actions -------------------------------------------------
    let act = null;
    while (this.actions.length) {
      const a = this.actions.shift();
      if (a === 'glasses') act = 'glasses';
      else if (a === 'wave' && !c.emote && (c.grounded || c.state === 'idle')) act = 'wave';
      else if (a === 'guide' && !c.emote && (c.grounded || c.state === 'idle')) act = 'guide';
      else if (a === 'poke') act = 'poke';
    }

    // ----- timers -------------------------------------------------------------
    c.stateT += dt;
    c.coyote = Math.max(0, c.coyote - dt);
    c.jumpBuf = Math.max(0, c.jumpBuf - dt);
    c.dashCd = Math.max(0, c.dashCd - dt);
    if (c.coolAnimT >= 0) {
      c.coolAnimT += dt;
      if (c.coolAnimT >= 0.09 && !c._glinted) {
        c._glinted = true;
        c.cool = c._pendingCool;      // glasses land on the eyes at the glint beat
        this._spawnGlint();
      }
      if (c.coolAnimT >= 0.30) c.coolAnimT = -1;
    }
    for (const k in this.platformBubbleCd) this.platformBubbleCd[k] = Math.max(0, this.platformBubbleCd[k] - dt);

    // squash/stretch spring back
    c.squashX += (1 - c.squashX) * Math.min(1, dt * 14);
    c.squashY += (1 - c.squashY) * Math.min(1, dt * 14);

    // ----- emotes (queued so rapid E/Q never drops an action) ------------------
    if (c.emote) {
      c.emoteT -= dt;
      c.vx *= 0.82;
      if (c.emoteT <= 0) {
        c.emote = null;
        if (c.queuedEmote) { act = c.queuedEmote; c.queuedEmote = null; }
      }
    }
    const wantEmote = (a) => {
      if (c.emote) { c.queuedEmote = a; return false; }
      return true;
    };
    if (act === 'wave' || act === 'poke') {
      if (wantEmote(act) || act === 'poke') {
        c.emote = 'wave'; c.emoteT = 1.7; c.state = 'idle';
        this.say(act === 'poke'
          ? { ar: 'هيهيهي! جرّب القفزة والاندفاع — Shift!', en: 'Ha! Try jump + dash (Shift)!' }
          : { ar: 'أهلاً بك! أنا عرضي المتجول — استكشف معي', en: 'Welcome! I am the living portfolio — explore with me' });
        if (act === 'poke') { c.vy = -Math.max(300, T.jumpForce * 0.52); c.grounded = false; }
      }
    } else if (act === 'guide') {
      if (wantEmote('guide')) {
        c.emote = 'guide'; c.emoteT = 2.3; c.state = 'idle';
        this.say({ ar: 'تعال، سأجول بك — اصعد إلى المنصّات بالأعلى!', en: 'Come, let me tour you — hop onto the platforms!' });
      }
    } else if (act === 'glasses' && c.coolAnimT < 0 && !c.emote) {
      c.coolAnimT = 0; c._glinted = false;
      c.squashX = 1.14; c.squashY = 0.84;           // anticipation pop
      c._pendingCool = !c.cool;                     // applied at the glint beat
    }

    // ----- autonomous target with waypoint stepping ---------------------------
    const manual = inp.left || inp.right;
    if (manual) c.target = null;
    if (c.target) {
      c.target.age += dt;
      const goalY = c.target.groundY;
      const cur = this.grounded ? c.y : this.groundUnder(c.x, c.y + 2);
      // pick an intermediate hop only when grounded below direct jump range
      let tx = c.target.x, stepY = goalY;
      if (c.grounded && goalY < cur - 118) {
        const cands = this.platforms
          .filter(p => p.y < cur - 50 && cur - p.y <= 125 && Math.abs((p.x + p.w / 2) - c.x) < 640)
          .sort((a, b) => b.y - a.y);            // nearest step first
        if (cands.length && Math.abs(cands[0].y - goalY) > 8) {
          tx = cands[0].x + cands[0].w / 2;
          stepY = cands[0].y;
        }
      }
      const dx = tx - c.x;
      const arrived = Math.abs(dx) <= 10 && c.grounded && Math.abs(c.y - goalY) < 12;
      const arrivedFloor = !c.target.platform && Math.abs(dx) <= 10;
      if (arrived || arrivedFloor || c.target.age > 12) {
        c.target = null;
      } else {
        inp._aiLeft = dx < -8;
        inp._aiRight = dx > 8;
        if (c.grounded && stepY < cur - 40) {
          // jump within drift range, or from a platform edge facing the goal
          const nearEdge = this.platforms.some(p => Math.abs(c.y - p.y) < 3 &&
            ((dx > 0 && c.x > p.x + p.w - 34) || (dx < 0 && c.x < p.x + 34)));
          if (Math.abs(dx) < 230 || (nearEdge && Math.abs(dx) < 520)) {
            c.jumpBuf = 0.111;                    // hop up toward the step / goal
            c.aiHold = 0.30;                      // hold for a full-height arc
          }
        }
      }
    } else { inp._aiLeft = inp._aiRight = false; }
    const left = inp.left || inp._aiLeft;
    const right = inp.right || inp._aiRight;

    // ----- horizontal movement --------------------------------------------------
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (dir !== 0 && c.dashT <= 0 && !c.emote) {
      c.facing = dir;                                  // instant flip
      const a = T.accel * (c.grounded ? 1 : T.airControl);
      c.vx += dir * a * dt;
      c.vx = Math.max(-T.walkSpeed, Math.min(T.walkSpeed, c.vx));
    } else if (c.dashT <= 0) {
      const f = (c.grounded ? T.friction : T.friction * 0.35) * dt;
      if (Math.abs(c.vx) <= f) c.vx = 0; else c.vx -= Math.sign(c.vx) * f;
    }

    // ----- dash -------------------------------------------------------------------
    if (inp.dash && !this._prev.dash && c.dashCd <= 0 && c.coolAnimT < 0 && !c.emote) {
      c.dashT = T.dashTime;
      c.dashCd = T.dashCooldown;
      c.dashStep = 0;
      c.vy = 0;
      c.vx = c.facing * T.dashSpeed;
      c.state = 'dash'; c.stateT = 0;
      this._burstDust(5, 0.6);
    }
    this._prev.dash = inp.dash;

    if (c.dashT > 0) {
      c.dashT -= dt;
      c.vx = c.facing * T.dashSpeed;
      c.vy = 0;                                        // zero-gravity burst
      c.dashStep -= dt;
      if (c.dashStep <= 0) {
        c.dashStep = 0.026;
        if (this.afterimages.length < 8) {
          this.afterimages.push({ x: c.x, y: c.y, frame: 'dash', facing: c.facing, t: 0 });
        }
        this.speedLines.push({
          x: c.x - c.facing * (30 + Math.random() * 40),
          y: c.y - 60 - Math.random() * 130,
          len: 26 + Math.random() * 44, t: 0, facing: c.facing,
        });
      }
      if (c.dashT <= 0) { c.vx = c.facing * T.walkSpeed * 0.6; }
    }

    // ----- jump (buffer + coyote + variable height) -----------------------------
    if (inp.jump && !this._prev.jump) c.jumpBuf = 0.111;
    this._prev.jump = inp.jump;
    c.aiHold = Math.max(0, (c.aiHold || 0) - dt);
    c.jumpHeld = inp.jump || c.aiHold > 0;          // AI hops hold full height
    if (c.jumpBuf > 0 && (c.grounded || c.coyote > 0) && c.dashT <= 0 && !c.emote) {
      c.jumpBuf = 0; c.coyote = 0;
      c.grounded = false;
      c.vy = -T.jumpForce;
      c.squashX = 0.88; c.squashY = 1.14;              // takeoff stretch
      this._burstDust(4, 1);
    }
    if (!c.jumpHeld && c.vy < -T.jumpCut && c.dashT <= 0) c.vy = -T.jumpCut;

    // ----- gravity + integration ----------------------------------------------
    if (c.dashT <= 0) c.vy += T.gravity * dt;
    c.vy = Math.min(c.vy, 1500);
    const prevY = c.y;
    if (!c.emote || !c.grounded) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    } else {
      c.x += c.vx * dt;
    }
    c.x = Math.min(Math.max(c.x, 26), this.W - 26);
    if (c.target) c.target.platform = this.platformAt(c.target.x, c.target.groundY);

    // ----- ground / one-way platform collisions ---------------------------------
    let landed = null;
    if (c.vy >= 0) {
      if (c.y >= this.floorY) { landed = { y: this.floorY, id: 'floor' }; }
      else {
        for (const p of this.platforms) {
          if (prevY <= p.y + 1 && c.y >= p.y && c.x >= p.x - 6 && c.x <= p.x + p.w + 6) {
            landed = { y: p.y, id: p.id }; break;
          }
        }
      }
    }
    if (landed) {
      const wasAir = !c.grounded;
      c.y = landed.y; c.vy = 0;
      c.grounded = true; c.groundY = landed.y; c.groundId = landed.id;
      if (wasAir) {
        c.squashX = 1.16; c.squashY = 0.80;            // landing squash (~110ms feel)
        this._burstDust(7, 1);
        if (landed.id !== 'floor' && (this.platformBubbleCd[landed.id] ?? 1) <= 0) {
          this.platformBubbleCd[landed.id] = 7;
          const p = this.platforms.find(q => q.id === landed.id);
          if (p) {
            this.say(landed.id === 'about'
              ? { ar: 'هذه بطاقتي التعريفية — تفضّل!', en: 'This is my About card — welcome!' }
              : { ar: 'وهنا أبرز مشاريعي المختارة', en: 'And here are my featured projects' }, 2.6);
          }
        }
      }
    } else if (c.grounded) {
      // walked off an edge -> coyote window opens
      c.grounded = false; c.coyote = 0.110;
    }

    // ----- state selection --------------------------------------------------------
    if (c.dashT > 0) c.state = 'dash';
    else if (!c.grounded) c.state = c.vy < 0 ? 'jumpRise' : 'jumpFall';
    else if (c.coolAnimT >= 0) c.state = 'crouch';   // shades-toggle anticipation pop
    else if (c.emote === 'wave') c.state = 'wave';
    else if (c.emote === 'guide') c.state = 'guide';
    else if (Math.abs(c.vx) > 12) c.state = 'walk';
    else c.state = 'idle';

    // walk juice: stride bob + tilt + footstep dust
    if (c.state === 'walk') {
      c.walkPhase += dt * 2 * Math.PI * 2.35;
      c.stepT -= dt;
      if (c.stepT <= 0) {
        c.stepT = 0.21;
        this.particles.push(this._dust(c.x - c.facing * 14, c.y, 0.55, -c.facing * 26));
      }
    } else {
      c.walkPhase += (0 - (c.walkPhase % (2 * Math.PI))) * 0;  // keep phase, bob decays via use
    }

    // idle cursor glance
    if (c.state === 'idle' && !c.target && !inp.left && !inp.right && this.cursor) {
      c.facing = this.cursor.x >= c.x - 4 ? 1 : -1;
    }

    // ----- decay FX -----------------------------------------------------------------
    for (const a of this.afterimages) a.t += dt;
    this.afterimages = this.afterimages.filter(a => a.t < 0.34);
    for (const s of this.speedLines) s.t += dt;
    this.speedLines = this.speedLines.filter(s => s.t < 0.30);
    for (const p of this.particles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    }
    this.particles = this.particles.filter(p => p.t < p.ttl);
    if (this.bubble) {
      this.bubble.t += dt;
      if (this.bubble.t > this.bubble.ttl) this.bubble = null;
    }

    // ----- report current frame -------------------------------------------------------
    const name = this.currentFrame();
    if (name !== this.frameName) {
      this.frameName = name;
      if (this.onFrame) this.onFrame(name);
    }
    if (this.onState) this.onState(this.report());
  }

  currentFrame() {
    const c = this.char;
    switch (c.state) {
      case 'dash': return 'dash';
      case 'jumpRise': return 'jumpRise';
      case 'jumpFall': return 'jumpFall';
      case 'crouch': return 'crouch';
      case 'walk': return 'walkStride';
      case 'wave': return 'wave';
      case 'guide': return 'coolGuide';
      case 'idle': return c.cool ? 'coolIdle' : 'idle';
      default: return 'idle';
    }
  }

  report() {
    const c = this.char;
    return {
      state: c.state, facing: c.facing === 1 ? 'right' : 'left',
      vx: Math.round(c.vx), vy: Math.round(c.vy),
      coolMode: c.cool, fps: Math.round(this.fps),
      frame: this.frameName, grounded: c.grounded,
      dashCd: +c.dashCd.toFixed(2),
    };
  }

  say(text, ttl = 2.4) { this.bubble = { ...text, t: 0, ttl }; }

  /* ------------------------------------------------------------------- FX */
  _dust(x, y, ttl, vx = 0) {
    return {
      x, y, vx: vx + (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 55,
      g: 60, t: 0, ttl, r: 2.2 + Math.random() * 2.6, kind: 'dust',
    };
  }
  _burstDust(n, power) {
    const c = this.char;
    for (let i = 0; i < n; i++) {
      const d = this._dust(c.x + (Math.random() - 0.5) * 26, c.y - 2, 0.45 + Math.random() * 0.25);
      d.vx *= 1.6 * power; d.vy *= 1.1 * power;
      this.particles.push(d);
    }
  }
  _spawnGlint() {
    const a = this.eyeWorld(this.currentFrame());
    if (!a) return;
    for (let i = 0; i < 7; i++) {
      this.particles.push({
        x: a.x + (Math.random() - 0.5) * 26, y: a.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 40, vy: -18 - Math.random() * 46, g: 26,
        t: 0, ttl: 0.5 + Math.random() * 0.25, r: 1.4 + Math.random() * 1.8, kind: 'spark',
      });
    }
  }
  eyeWorld(frameName) {
    const a = this.eyeAnchors[frameName];
    if (!a) return null;
    const c = this.char, s = this.tunables.scale;
    return { x: c.x + c.facing * (a.x - 128) * s, y: c.y + (a.y - 304) * s };
  }

  /* ---------------------------------------------------------------- render */
  render() {
    const ctx = this.ctx, W = this.W, H = this.H, th = this.theme || {};
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // backdrop
    if (th.bgStops) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, th.bgStops[0]); g.addColorStop(1, th.bgStops[1]);
      ctx.fillStyle = g;
    } else ctx.fillStyle = '#10131A';
    ctx.fillRect(0, 0, W, H);

    this._drawGridDots(ctx, th);
    this._drawFloor(ctx, th);
    for (const p of this.platforms) this._drawPlatform(ctx, p, th);

    // FX behind character
    this._drawSpeedLines(ctx, th);
    this._drawAfterimages(ctx);

    this._drawCharacter(ctx);

    // FX in front
    this._drawParticles(ctx, th);
    this._drawBubble(ctx, th);

    if (this.debug) this._drawDebug(ctx);
  }

  _drawGridDots(ctx, th) {
    ctx.save();
    ctx.fillStyle = th.gridDot || 'rgba(255,255,255,0.05)';
    for (let y = 24; y < this.floorY; y += 34) {
      for (let x = 17; x < this.W; x += 34) {
        ctx.fillRect(x, y, 1.6, 1.6);
      }
    }
    ctx.restore();
  }

  _drawFloor(ctx, th) {
    const y = this.floorY;
    ctx.save();
    if (th.floorShadow) {
      const sh = ctx.createLinearGradient(0, y, 0, y + 26);
      sh.addColorStop(0, th.floorShadow); sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh; ctx.fillRect(0, y, this.W, 26);
    }
    ctx.fillStyle = th.floorFill || '#1A1F2A';
    ctx.fillRect(0, y, this.W, this.H - y);
    ctx.strokeStyle = th.floorEdge || '#2C3342';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y + 1); ctx.lineTo(this.W, y + 1); ctx.stroke();
    // subtle ticks
    ctx.strokeStyle = th.floorTick || 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 20; x < this.W; x += 88) {
      ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + 30, y + 10); ctx.stroke();
    }
    ctx.fillStyle = th.floorLabel || 'rgba(255,255,255,0.28)';
    ctx.font = '600 10px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MAIN FLOOR · القاعة الرئيسية', this.W - 16, y + 34);
    ctx.restore();
  }

  _drawPlatform(ctx, p, th) {
    const r = 10;
    ctx.save();
    // soft shadow
    if (th.cardShadow) {
      ctx.fillStyle = th.cardShadow;
      this._roundRect(ctx, p.x + 3, p.y + 5, p.w, p.h, r); ctx.fill();
    }
    // card body
    ctx.fillStyle = th.cardFill || '#1B2030';
    this._roundRect(ctx, p.x, p.y, p.w, p.h, r); ctx.fill();
    ctx.strokeStyle = th.cardStroke || '#2E3648';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, p.x, p.y, p.w, p.h, r); ctx.stroke();
    // walkable top band
    ctx.fillStyle = th.cardTop || 'rgba(255,255,255,0.07)';
    this._roundTopPath(ctx, p.x, p.y, p.w, 12, r); ctx.fill();
    ctx.strokeStyle = th.cardTopLine || 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + 6, p.y + 1); ctx.lineTo(p.x + p.w - 6, p.y + 1); ctx.stroke();

    // icon
    const ix = p.x + 16, iy = p.y + 14;
    ctx.strokeStyle = th.cardIcon || '#E29A4E';
    ctx.lineWidth = 1.7; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    if (p.id === 'about') {          // person glyph
      ctx.arc(ix + 8, iy + 5, 3.4, 0, Math.PI * 2);
      ctx.moveTo(ix + 1.5, iy + 17);
      ctx.quadraticCurveTo(ix + 8, iy + 9, ix + 14.5, iy + 17);
    } else {                          // folder glyph
      ctx.moveTo(ix + 1, iy + 4); ctx.lineTo(ix + 7, iy + 4);
      ctx.lineTo(ix + 9.5, iy + 6.5); ctx.lineTo(ix + 15, iy + 6.5);
      ctx.lineTo(ix + 15, iy + 15.5); ctx.lineTo(ix + 1, iy + 15.5); ctx.closePath();
    }
    ctx.stroke();

    // labels
    ctx.textAlign = 'right';
    ctx.fillStyle = th.cardLabel || '#F2EFE8';
    ctx.font = '700 15px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(p.ar, p.x + p.w - 14, p.y + 26);
    ctx.fillStyle = th.cardSub || 'rgba(242,239,232,0.55)';
    ctx.font = '600 9.5px "Segoe UI", Tahoma, sans-serif';
    const en = p.en.toUpperCase();
    ctx.fillText(en, p.x + p.w - 14, p.y + 41);
    // latin label letter-spacing hack
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  _roundTopPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  }

  _drawSpeedLines(ctx, th) {
    ctx.save();
    ctx.strokeStyle = th.speedLine || 'rgba(255,255,255,0.22)';
    ctx.lineCap = 'round';
    for (const s of this.speedLines) {
      ctx.globalAlpha = 0.5 * (1 - s.t / 0.30);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.facing * s.len, s.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAfterimages(ctx) {
    const s = this.tunables.scale;
    for (const a of this.afterimages) {
      const alpha = 0.34 * (1 - a.t / 0.34);
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing * s, s);
      this._blit(ctx, 'dash');
      ctx.restore();
    }
  }

  _blit(ctx, frameName) {
    const i = this.frames[frameName] ?? 0;
    ctx.drawImage(this.atlas, i * this.cellW, 0, this.cellW, this.cellH,
      -128, -this.baselineY, 256, 320);
  }

  _drawCharacter(ctx) {
    const c = this.char, s = this.tunables.scale;
    const name = this.currentFrame();

    // stride bob + forward tilt while walking
    let bobY = 0, tilt = 0;
    if (c.state === 'walk') {
      bobY = Math.abs(Math.sin(c.walkPhase)) * -3.2;
      tilt = c.facing * 0.035 + Math.sin(c.walkPhase * 2) * 0.012;
    }
    if (c.state === 'dash') tilt = c.facing * 0.10;

    ctx.save();
    ctx.translate(c.x, c.y + bobY * s);
    ctx.rotate(tilt);
    ctx.scale(c.facing * s * c.squashX, s * c.squashY);
    this._blit(ctx, name);

    // procedural sunglasses for action poses in cool mode
    if (c.cool && this.eyeAnchors[name]) {
      const a = this.eyeAnchors[name];
      this._drawNavigatorSunglasses(ctx, (a.x - 128), (a.y - this.baselineY), a.width, a.tiltDeg || 0);
      // transition glint flare
      if (c.coolAnimT >= 0.09 && c.coolAnimT < 0.22) {
        const k = 1 - Math.abs((c.coolAnimT - 0.15) / 0.07);
        ctx.save();
        ctx.globalAlpha = Math.max(0, k) * 0.9;
        this._drawGlintFlare(ctx, (a.x - 128), (a.y - this.baselineY), a.width * (1.1 + k * 0.5));
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** silver double-bridge squared navigator sunglasses (local cell coords) */
  _drawNavigatorSunglasses(ctx, cx, cy, width, tiltDeg) {
    const u = width / 100;
    const lensW = 40 * u, lensH = 26 * u, gap = 12 * u, r = 5.5 * u;
    const th = Math.max(1.4, 2.6 * u);
    const silver = '#C6CDD6', silverDark = '#969EAB';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((tiltDeg * Math.PI) / 180);

    // temple arms
    ctx.strokeStyle = silverDark;
    ctx.lineWidth = Math.max(1.3, th * 0.8);
    ctx.lineCap = 'round';
    const armX = gap / 2 + lensW / 2;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * (armX - 1), -lensH * 0.18);
      ctx.lineTo(sx * (armX + 11 * u), -lensH * 0.18 + lensH * 0.10);
      ctx.stroke();
    }

    // lenses: dark charcoal w/ vertical sheen + silver rims
    for (const sx of [-1, 1]) {
      const lx = sx * (gap / 2 + lensW / 2);
      ctx.beginPath();
      this._roundRect(ctx, lx - lensW / 2, -lensH / 2, lensW, lensH, r);
      const lg = ctx.createLinearGradient(lx, -lensH / 2, lx, lensH / 2);
      lg.addColorStop(0, 'rgba(26,30,36,0.94)');
      lg.addColorStop(0.55, 'rgba(38,44,54,0.90)');
      lg.addColorStop(1, 'rgba(20,24,30,0.96)');
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = silver;
      ctx.lineWidth = th;
      ctx.stroke();
      // diagonal reflection
      ctx.save();
      ctx.beginPath();
      this._roundRect(ctx, lx - lensW / 2, -lensH / 2, lensW, lensH, r);
      ctx.clip();
      ctx.strokeStyle = 'rgba(235,244,255,0.30)';
      ctx.lineWidth = Math.max(1.6, lensW * 0.09);
      ctx.beginPath();
      ctx.moveTo(lx - lensW * 0.24, -lensH * 0.42);
      ctx.lineTo(lx + lensW * 0.10, lensH * 0.46);
      ctx.stroke();
      ctx.restore();
    }

    // double bridge
    ctx.strokeStyle = silver;
    ctx.lineWidth = th;
    ctx.beginPath(); ctx.moveTo(-gap / 2 - 1, -lensH * 0.30); ctx.lineTo(gap / 2 + 1, -lensH * 0.30); ctx.stroke();
    ctx.lineWidth = Math.max(1.1, th * 0.7);
    ctx.beginPath(); ctx.moveTo(-gap / 2 - 1, -lensH * 0.02); ctx.lineTo(gap / 2 + 1, -lensH * 0.02); ctx.stroke();
    ctx.restore();
  }

  _drawGlintFlare(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.2, size * 0.045);
    const L = size * 0.62;
    ctx.beginPath();
    ctx.moveTo(-L, 0); ctx.lineTo(L, 0);
    ctx.moveTo(0, -L * 0.7); ctx.lineTo(0, L * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(0, 0, Math.max(1.2, size * 0.06), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawParticles(ctx, th) {
    ctx.save();
    for (const p of this.particles) {
      const k = 1 - p.t / p.ttl;
      if (p.kind === 'spark') {
        ctx.globalAlpha = k;
        ctx.strokeStyle = th.spark || '#FFE9B8';
        ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        const l = 2 + p.r * 2;
        ctx.beginPath();
        ctx.moveTo(p.x - l, p.y); ctx.lineTo(p.x + l, p.y);
        ctx.moveTo(p.x, p.y - l); ctx.lineTo(p.x, p.y + l);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.5 * k;
        ctx.fillStyle = th.dust || 'rgba(200,195,185,0.8)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * k), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawBubble(ctx, th) {
    const b = this.bubble;
    if (!b) return;
    const c = this.char, s = this.tunables.scale;
    const appear = Math.min(1, b.t / 0.14);
    const fade = Math.min(1, (b.ttl - b.t) / 0.22);
    const alpha = Math.min(appear, fade);
    const pop = 0.92 + 0.08 * appear;

    ctx.save();
    ctx.globalAlpha = alpha;
    const enUpper = b.en.toUpperCase();
    const maxBubbleW = Math.min(this.W - 20, 380);
    ctx.font = '600 14px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'right'; ctx.direction = 'rtl';
    const wAr = ctx.measureText(b.ar).width + 28;
    ctx.font = '600 10.5px "Segoe UI", Tahoma, sans-serif';
    ctx.direction = 'ltr';
    const wEn = ctx.measureText(enUpper).width + 28;
    const w = Math.min(maxBubbleW, Math.max(wAr, wEn));
    const h = 58;
    let bx = c.x - w / 2;
    bx = Math.min(Math.max(bx, 8), this.W - w - 8);
    const by = Math.max(12, c.y - 320 * s - 20);

    ctx.translate(bx + w / 2, by + h / 2);
    ctx.scale(pop, pop);
    ctx.translate(-(bx + w / 2), -(by + h / 2));

    ctx.fillStyle = th.bubbleFill || '#F8F5EE';
    ctx.strokeStyle = th.bubbleStroke || '#2A2F3A';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, bx, by, w, h, 9);
    ctx.fill(); ctx.stroke();
    // tail
    ctx.beginPath();
    const tx = Math.min(Math.max(c.x, bx + 18), bx + w - 18);
    ctx.moveTo(tx - 7, by + h - 1);
    ctx.lineTo(tx, by + h + 9);
    ctx.lineTo(tx + 7, by + h - 1);
    ctx.closePath();
    ctx.fillStyle = th.bubbleFill || '#F8F5EE';
    ctx.fill();
    ctx.strokeStyle = th.bubbleStroke || '#2A2F3A';
    ctx.beginPath();
    ctx.moveTo(tx - 7, by + h - 0.5); ctx.lineTo(tx, by + h + 9); ctx.lineTo(tx + 7, by + h - 0.5);
    ctx.stroke();

    ctx.textAlign = 'right'; ctx.direction = 'rtl';
    ctx.fillStyle = th.bubbleText || '#14171F';
    ctx.font = '600 14px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(b.ar, bx + w - 14, by + 23, w - 28);
    ctx.direction = 'ltr';
    ctx.fillStyle = th.bubbleSub || 'rgba(20,23,31,0.55)';
    ctx.font = '600 10.5px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(enUpper, bx + 14, by + 43, w - 28);
    ctx.restore();
  }

  _drawDebug(ctx) {
    const c = this.char, s = this.tunables.scale;
    ctx.save();
    // hitbox + baseline
    ctx.strokeStyle = 'rgba(255,0,220,0.85)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(c.x - 34 * s, c.y - 300 * s, 68 * s, 300 * s);
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(c.x - 60, c.y); ctx.lineTo(c.x + 60, c.y); ctx.stroke();
    // eye anchor crosshair
    const a = this.eyeWorld(this.currentFrame());
    if (a) {
      ctx.strokeStyle = '#00E5FF';
      ctx.beginPath();
      ctx.moveTo(a.x - 8, a.y); ctx.lineTo(a.x + 8, a.y);
      ctx.moveTo(a.x, a.y - 8); ctx.lineTo(a.x, a.y + 8);
      ctx.stroke();
      ctx.strokeRect(a.x - this.eyeAnchors[this.currentFrame()].width / 2,
        a.y - 6, this.eyeAnchors[this.currentFrame()].width, 12);
    }
    // velocity vector
    ctx.strokeStyle = 'rgba(80,255,140,0.9)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 150 * s);
    ctx.lineTo(c.x + c.vx * 0.12, c.y - 150 * s + c.vy * 0.05);
    ctx.stroke();
    // platform collision tops
    ctx.strokeStyle = 'rgba(255,210,60,0.7)';
    for (const p of this.platforms) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y); ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------ interactions */
  handleStageClick(wx, wy) {
    const c = this.char, s = this.tunables.scale;
    // direct character hit -> cheerful hop + wave
    if (Math.abs(wx - c.x) < 70 * s + 12 && wy > c.y - 320 * s && wy < c.y + 8) {
      this.actions.push('poke');
      return;
    }
    // floor / platform target -> autonomous walk (and jump if needed)
    let groundY = this.floorY, platform = null;
    for (const p of this.platforms) {
      if (wx >= p.x - 10 && wx <= p.x + p.w + 10 && wy >= p.y - 26 && wy <= p.y + p.h + 22) {
        groundY = p.y; platform = p; break;
      }
    }
    c.target = { x: Math.min(Math.max(wx, 30), this.W - 30), groundY, platform, age: 0 };
    c.facing = c.target.x >= c.x ? 1 : -1;
  }

  handleCursorMove(wx, wy) { this.cursor = { x: wx, y: wy }; }
}
