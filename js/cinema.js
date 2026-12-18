/* HOLLOWDEEP — how the final boss's cutscenes look: letterbox bars, the camera turning to the boss,
   a crack in the floor he rises out of, his lines, the name card, phase-change shock waves and his death.
   The host decides when a cutscene runs (js/finalboss.js); this file only draws it, so it works the same for every player. */
'use strict';
(function () {
  const P = HD.Renderer.prototype, TAU = Math.PI * 2, FONT = HD.FONT;
  const smooth = f => { f = HD.clamp(f, 0, 1); return f * f * (3 - 2 * f); };

  /* keep a smooth local clock: snapshots only carry the time to a tenth of a second */
  P.cineStep = function (dt, w) {
    const c = w.cine;
    if (c) {
      if (c.k !== this.cineK) { this.cineK = c.k; this.cineT = c.t; this.cineDone = {}; this.cineOut = 0; }
      else { this.cineT += dt; if (Math.abs(this.cineT - c.t) > 0.35) this.cineT = c.t; }
      this.cineX = c.x; this.cineY = c.y;
    } else if (this.cineK) { this.cineLast = this.cineK; this.cineK = 0; this.cineOut = 0.7; }
    if (this.cineOut > 0) this.cineOut = Math.max(0, this.cineOut - dt);
    if (!this.cineK) return;
    const t = this.cineT, x = this.cineX, y = this.cineY, once = k => { if (this.cineDone[k]) return false; this.cineDone[k] = 1; return true; };
    const R = Math.random;
    if (this.cineK === 1) {
      if (t > 0.1 && once('rumble')) this.shake = Math.max(this.shake, 3);
      if (t > 0.6 && t < 3.0) { // void pours up out of the crack
        for (let i = 0; i < 3; i++) this.parts.push({ x: x + (R() * 2 - 1) * 30 * smooth((t - 0.6) / 1.4), y: y + (R() * 2 - 1) * 8, z: 0, vx: (R() - 0.5) * 8, vy: 0, vz: 40 + R() * 90, life: 0.8, max: 0.8, col: R() < 0.6 ? '#7b2cbf' : R() < 0.5 ? '#240046' : '#e0aaff', sz: R() < 0.3 ? 2 : 1 });
        this.shake = Math.max(this.shake, 1.5);
      }
      if (t > 2.9 && once('arrive')) { this.burst(x, y - 20, '#c77dff', 40, 130); this.fxs.push({ k: 'ring', x, y: y - 6, r0: 6, r1: 90, life: 0.7, max: 0.7, col: 'rgba(199,125,255,0.9)' }); this.fxs.push({ k: 'light', x, y: y - 20, r: 140, life: 0.8, max: 0.8 }); this.shake = Math.max(this.shake, 8); }
      if (t > 7.5 && once('roar')) { this.burst(x, y - 24, '#e0aaff', 50, 170); this.fxs.push({ k: 'ring', x, y: y - 10, r0: 10, r1: 160, life: 0.9, max: 0.9, col: 'rgba(224,170,255,0.95)' }); this.shake = Math.max(this.shake, 12); }
    } else if (this.cineK === 2 || this.cineK === 3) {
      if (t > 0.15 && once('wave')) { this.burst(x, y - 20, this.cineK === 3 ? '#ff4d9d' : '#c77dff', 50, 160); this.fxs.push({ k: 'ring', x, y: y - 8, r0: 8, r1: 200, life: 1.0, max: 1.0, col: this.cineK === 3 ? 'rgba(255,77,157,0.9)' : 'rgba(199,125,255,0.9)' }); this.fxs.push({ k: 'light', x, y: y - 20, r: 160, life: 1, max: 1 }); this.shake = Math.max(this.shake, 10); }
      if (R() < 0.6) this.parts.push({ x: x + (R() * 2 - 1) * 60, y: y + (R() * 2 - 1) * 30, z: 30 + R() * 30, vx: 0, vy: 0, vz: -60, life: 0.5, max: 0.5, col: '#e0aaff', sz: 1 });
    } else if (this.cineK === 4) {
      const f = HD.clamp((t - 1.4) / 2.4, 0, 1);   // how much of him has crumbled, top down
      if (t < 3.9) { this.shake = Math.max(this.shake, 1 + 3 * f); for (let i = 0; i < 2 + 6 * f; i++) this.parts.push({ x: x + (R() * 2 - 1) * 18, y, z: 56 * (1 - f) * (0.7 + 0.3 * R()), vx: (R() - 0.5) * 40, vy: (R() - 0.5) * 10, vz: 30 + R() * 60, life: 0.9, max: 0.9, col: R() < 0.5 ? '#c77dff' : R() < 0.5 ? '#ffffff' : '#3c096c', sz: R() < 0.3 ? 2 : 1 }); }
      if (t > 3.7 && once('pop')) { this.burst(x, y - 24, '#ffffff', 80, 220); this.burst(x, y - 24, '#c77dff', 60, 160); this.fxs.push({ k: 'ring', x, y: y - 12, r0: 10, r1: 240, life: 1.1, max: 1.1, col: 'rgba(255,255,255,0.95)' }); this.fxs.push({ k: 'light', x, y: y - 20, r: 260, life: 1.4, max: 1.4 }); this.shake = Math.max(this.shake, 14); }
    }
  };
  /* how strongly the camera looks at the boss instead of the players */
  P.cineWeight = function () {
    if (this.cineK) {
      const t = this.cineT, k = this.cineK, dur = HD.CINE_LEN[k];
      const tin = smooth(t / (k === 1 ? 1.3 : 0.5)), tout = smooth((dur - t) / 0.8);
      return Math.min(tin, tout) * (k === 1 || k === 4 ? 0.9 : 0.6);
    }
    return 0;
  };
  P.cineFocus = function (fp) {
    const k = this.cineWeight(); if (!k) return fp;
    return [HD.lerp(fp[0], this.cineX, k), HD.lerp(fp[1], this.cineY - 22, k)];
  };
  /* while he rises during the intro he fades in; before that he is not there at all */
  P.enemyAlpha = function (e) {
    if (e.type !== 'voidKing' || this.cineK !== 1) return 1;
    return smooth((this.cineT - 1.1) / 1.8);
  };
  /* the crack in the floor */
  P.cineGround = function (b, w) {
    const k = this.cineK; if (k !== 1 && k !== 4) return;
    const t = this.cineT, x = this.cineX, y = this.cineY;
    const open = k === 1 ? smooth((t - 0.4) / 1.6) * (1 - smooth((t - 8.4) / 1)) : smooth((t - 2.6) / 1) * (1 - smooth((t - 4) / 0.6));
    if (open <= 0) return;
    const rx = 34 * open, ry = 11 * open;
    b.save();
    b.fillStyle = 'rgba(123,44,191,0.25)'; b.beginPath(); b.ellipse(x, y, rx + 8, ry + 4, 0, 0, TAU); b.fill();
    b.fillStyle = '#05020a'; b.beginPath();
    for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, j = 0.75 + 0.25 * Math.sin(i * 2.7 + 1.3); const px = x + Math.cos(a) * rx * j, py = y + Math.sin(a) * ry * j; if (i) b.lineTo(px, py); else b.moveTo(px, py); }
    b.closePath(); b.fill();
    b.strokeStyle = `rgba(199,125,255,${0.6 + 0.3 * Math.sin(this.time * 9)})`; b.lineWidth = 1; b.stroke();
    // little cracks running out across the floor
    b.strokeStyle = 'rgba(157,78,221,0.7)';
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4, l = (14 + (i * 13) % 18) * open; b.beginPath(); b.moveTo(x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8); b.lineTo(x + Math.cos(a + 0.15) * (rx + l * 0.6), y + Math.sin(a + 0.15) * (ry + l * 0.25)); b.lineTo(x + Math.cos(a) * (rx + l), y + Math.sin(a) * (ry + l * 0.4)); b.stroke(); }
    b.restore();
  };
  /* his death: he shakes, then crumbles to motes from the crown down */
  P.cineSort = function (L, b, w) {
    if (this.cineK !== 4) return;
    const t = this.cineT, x = Math.round(this.cineX), y = Math.round(this.cineY);
    if (t > 3.9) return;
    L.push({ y, f: () => {
      const img = HD.sprite('voidKing'), wd = img.width, ht = img.height, f = HD.clamp((t - 1.4) / 2.4, 0, 1);
      const cut = Math.floor(ht * f), jx = Math.round((Math.random() * 2 - 1) * (t < 1.4 ? t : 2.5));
      const dx = x - (wd >> 1) + jx, dy = y - ht + 3;
      if (cut < ht) b.drawImage(img, 0, cut, wd, ht - cut, dx, dy + cut, wd, ht - cut);
      const wi = HD.sprite('voidKing', { white: '#f3e8ff' });
      b.globalAlpha = HD.clamp(0.25 + 0.5 * Math.abs(Math.sin(t * (6 + 10 * f))), 0, 1) * (t > 0.4 ? 1 : t / 0.4);
      if (cut < ht) b.drawImage(wi, 0, cut, wd, ht - cut, dx, dy + cut, wd, ht - cut);
      b.globalAlpha = 1;
      if (cut > 0 && cut < ht) { b.fillStyle = '#ffffff'; b.fillRect(dx + 4, dy + cut, wd - 8, 1); }
    } });
  };
  P.cineLights = function (hole, w) {
    const k = this.cineK; if (!k) return;
    const t = this.cineT, x = this.cineX, y = this.cineY;
    if (k === 1) hole(x, y - 10, 30 + 90 * smooth((t - 0.5) / 2), 0.8);
    else hole(x, y - 20, k === 4 ? 120 : 100, 0.85);
  };
  /* darken the world around the scene a little, and flash white when he dies */
  P.cinePix = function (b, w, bw, bh) {
    const k = this.cineK, out = this.cineOut / 0.7;
    if (!k && !out) return;
    const t = this.cineT, dur = k ? HD.CINE_LEN[k] : 1;
    const a = k ? 0.32 * Math.min(smooth(t / 0.6), smooth((dur - t) / 0.6)) : 0;
    if (a > 0) {
      const g = b.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * 0.2, bw / 2, bh / 2, Math.max(bw, bh) * 0.7);
      g.addColorStop(0, `rgba(10,2,24,${a * 0.4})`); g.addColorStop(1, `rgba(10,2,24,${Math.min(0.85, a * 2.2)})`);
      b.fillStyle = g; b.fillRect(0, 0, bw, bh);
    }
    if (k === 4 && t > 3.6) { b.fillStyle = `rgba(255,255,255,${0.85 * (1 - smooth((t - 3.6) / 1))})`; b.fillRect(0, 0, bw, bh); }
    if ((k === 2 || k === 3) && t < 0.4) { b.fillStyle = `rgba(224,170,255,${0.35 * (1 - t / 0.4)})`; b.fillRect(0, 0, bw, bh); }
  };

  /* letterbox, lines, name card and the skip hint, drawn sharp at screen resolution */
  P.cineOverlay = function (ctx, w, u) {
    const k = this.cineK, cw = this.cv.width, ch = this.cv.height;
    let bars = 0;
    if (k) { const t = this.cineT, dur = HD.CINE_LEN[k]; bars = Math.min(smooth(t / 0.5), smooth((dur - t) / 0.5)); }
    else if (this.cineOut) bars = 0;
    if (!k) return;
    const t = this.cineT, bh = Math.round(ch * 0.12 * bars);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, bh); ctx.fillRect(0, ch - bh, cw, bh);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const small = ch / u < 520 || cw / u < 640;
    // his lines, typed out letter by letter
    for (const [t0, t1, line] of (HD.CINE_LINES[k] || [])) {
      if (t < t0 || t > t1) continue;
      const a = Math.min(1, (t - t0) / 0.2, (t1 - t) / 0.25), shown = line.slice(0, Math.max(1, Math.floor((t - t0) * 26)));
      const size = Math.round(Math.min((small ? 17 : 24) * u, cw / (line.length * 1.05 + 4)));
      const yy = this.touchHint ? ch * 0.64 : ch - bh - (small ? 34 : 54) * u;   // on phones the sticks sit at the bottom, so his lines go above them
      ctx.globalAlpha = a;
      ctx.font = `${Math.round(size * 0.62)}px ${FONT}`; ctx.fillStyle = '#c77dff'; ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText('녹스', cw / 2, yy - size * 1.05); ctx.fillText('녹스', cw / 2, yy - size * 1.05);
      ctx.font = `${size}px ${FONT}`; ctx.lineWidth = 5 * u; ctx.strokeText(shown, cw / 2, yy); ctx.fillStyle = '#f3e8ff'; ctx.fillText(shown, cw / 2, yy);
      ctx.globalAlpha = 1;
    }
    // the name card at the end of the intro
    if (k === 1 && t > 7.4) {
      const f = smooth((t - 7.4) / 0.35), a = Math.min(f, smooth((HD.CINE_LEN[1] - t) / 0.4));
      const cy = ch * (small ? 0.4 : 0.38), big = Math.round(Math.min((small ? 40 : 64) * u, cw / 7));
      ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, cy - big * 1.4, 0, cy + big * 1.4); g.addColorStop(0, 'rgba(20,4,40,0)'); g.addColorStop(0.5, 'rgba(20,4,40,0.75)'); g.addColorStop(1, 'rgba(20,4,40,0)');
      ctx.fillStyle = g; ctx.fillRect(0, cy - big * 1.4, cw, big * 2.8);
      const lw = cw * 0.42 * f; ctx.fillStyle = '#9d4edd'; ctx.fillRect(cw / 2 - lw, cy + big * 0.62, lw * 2, Math.max(1, u * 1.5));
      ctx.font = `${Math.round(big * 0.3)}px ${FONT}`; ctx.fillStyle = '#c9b8e8'; ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText('최종 보스', cw / 2, cy - big * 0.85); ctx.fillText('최종 보스', cw / 2, cy - big * 0.85);
      const sc = 1 + 0.25 * (1 - f);
      ctx.font = `${Math.round(big * sc)}px ${FONT}`; ctx.lineWidth = 7 * u; ctx.strokeText(HD.ENEMIES.voidKing.name, cw / 2, cy); ctx.fillStyle = '#f3e8ff'; ctx.fillText(HD.ENEMIES.voidKing.name, cw / 2, cy);
      ctx.font = `${Math.round(big * 0.36)}px ${FONT}`; ctx.lineWidth = 4 * u; ctx.strokeText(HD.ENEMIES.voidKing.title, cw / 2, cy + big * 1.0); ctx.fillStyle = '#e0aaff'; ctx.fillText(HD.ENEMIES.voidKing.title, cw / 2, cy + big * 1.0);
      ctx.globalAlpha = 1;
    }
    // the phase name during a phase change
    if ((k === 2 || k === 3) && t > 0.2) {
      const a = Math.min(smooth((t - 0.2) / 0.3), smooth((HD.CINE_LEN[k] - t) / 0.4)), cy = this.touchHint ? Math.max(bh + 34 * u, ch * 0.22) : bh + (small ? 34 : 52) * u, size = Math.round((small ? 22 : 32) * u);
      ctx.globalAlpha = a; ctx.font = `${size}px ${FONT}`; ctx.lineWidth = 5 * u; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      const lab = HD.PHASE_NAME[k]; ctx.strokeText(lab, cw / 2, cy); ctx.fillStyle = k === 3 ? '#ff8fc7' : '#e0aaff'; ctx.fillText(lab, cw / 2, cy);
      ctx.globalAlpha = 1;
    }
    // how to skip the intro
    if (k === 1 && t > 1.5 && t < HD.CINE_LEN[1] - 1.6) {
      const many = w.players.size > 1, alive = [...w.players.values()].filter(p => !p.downed).length, ready = (w.cine && w.cine.ready) || 0;
      const hint = (this.touchHint ? '대시 버튼' : '대시(스페이스)') + '를 누르면 넘겨요' + (many ? ` (모두 눌러야 해요 · ${ready}/${alive})` : '');
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(this.time * 3); ctx.font = `${Math.round((small ? 10 : 12) * u)}px ${FONT}`; ctx.fillStyle = '#c9b8e8';
      ctx.fillText(hint, cw / 2, this.touchHint ? ch * 0.64 + 30 * u : ch - Math.max(bh / 2, 12 * u)); ctx.globalAlpha = 1;
    }
  };
})();
