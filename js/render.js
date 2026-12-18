/* HOLLOWDEEP — 3/4 view renderer: pixel buffer, y-sorted walls and actors, lighting, fog, effects */
'use strict';
(function () {
  const T = HD.T, WH = HD.WALL_H, TAU = Math.PI * 2;
  const FONT = '"Do Hyeon", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const ENEMY_BLOOD = { slime: '#6ee07a', slimeS: '#6ee07a', bat: '#7a4f9a', skel: '#ece4cf', brute: '#86b84f', cult: '#b07bff', boneLord: '#ece4cf', abyssEye: '#ff5a7a', slimeKing: '#6ee07a', warlord: '#86b84f', wraithQueen: '#b9a3ff', emberGolem: '#ff7a2f',
    sporeLord: '#d8f57a', stoneTurtle: '#a8a29e', batQueen: '#7a4f9a', spiderQueen: '#a6ff4d', frostWitch: '#a5f3ff', clockKnight: '#ffd166', swampHydra: '#9ef01a',
    shadowAssassin: '#5c5f7a', stormSpirit: '#9be7ff', bloodKnight: '#ff3b5c', crystalGiant: '#e2b6ff', lichKing: '#7cf5c8', abyssDragon: '#ff9f1c', chronomancer: '#ffe9a8', voidKing: '#c77dff' };
  const BOSS_GLOW = { stormSpirit: 80, abyssDragon: 70, crystalGiant: 60, frostWitch: 56, lichKing: 56, chronomancer: 56, sporeLord: 48, voidKing: 72 };
  const BIG_SHADOW = { stoneTurtle: 38, batQueen: 34, spiderQueen: 40, swampHydra: 40, crystalGiant: 38, abyssDragon: 44, shadowAssassin: 22, frostWitch: 24, lichKing: 26, chronomancer: 26, voidKing: 32 };
  const PICK_SPARK = ['#5ce1e6', '#8ce99a', '#ff8fd8', '#ffd43b', '#8ce99a', '#ffd43b', '#e2b6ff', '#ffd43b', '#8ce99a', '#ffe8a3', '#ffd43b'];

  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      [this.buf, this.b] = mk(320, 180);
      [this.dark, this.d] = mk(320, 180);
      this.cam = { x: 0, y: 0, tx: 0, ty: 0, init: false };
      this.shake = 0; this.zoom = 3; this.dpr = 1;
      this.parts = []; this.texts = []; this.fxs = []; this.trails = []; this.zones = [];
      this.banner = null; this.focus = []; this.world = null; this.time = 0;
      this.hurtVig = 0; this.levelFlash = 0; this.rageFlash = 0; this.lowHp = 1; this.raged = 0; this.slashes = new Map(); this.hurtT = new Map(); this.trailT = new Map();
      this.mapId = null; this.fogDirty = true; this.miniT = 0; this.demoT = 0;
      this.reduced = false; this.showMini = true;
      this.resize();
      addEventListener('resize', () => this.resize());
    }

    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(320, innerWidth), H = Math.max(240, innerHeight);
      this.dpr = dpr;
      this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
      this.zoom = Math.max(2, Math.floor(Math.min(this.cv.width / 380, this.cv.height / 215)));
      const bw = Math.ceil(this.cv.width / this.zoom), bh = Math.ceil(this.cv.height / this.zoom);
      this.buf.width = bw; this.buf.height = bh; this.dark.width = bw; this.dark.height = bh;
      this.b.imageSmoothingEnabled = false;
      this.ctx.imageSmoothingEnabled = false;
    }

    /* ----- world/floor setup ----- */
    setWorld(world) { this.world = world; this.mapId = null; }
    buildFloor() {
      const w = this.world, m = w.map; if (!m) return;
      this.mapId = m;
      this.biome = HD.biomeFor(m.floor);
      this.tiles = HD.buildTiles(this.biome, (w.seed ^ m.floor) >>> 0);
      const [fc, fx] = mk(m.W * T, m.H * T); this.floorC = fc; this.fx = fx;
      fx.fillStyle = this.biome.void; fx.fillRect(0, 0, fc.width, fc.height);
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const i = y * m.W + x; if (m.tiles[i] !== HD.TILE.FLOOR) continue;
        fx.drawImage(this.tiles.floor[m.deco[i] % 6], x * T, y * T);
      }
      // soft shadows cast by walls onto the floor
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const i = y * m.W + x; if (m.tiles[i] !== HD.TILE.FLOOR) continue;
        if (m.tiles[i - m.W] === HD.TILE.WALL) { const g = fx.createLinearGradient(0, y * T, 0, y * T + 7); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); fx.fillStyle = g; fx.fillRect(x * T, y * T, T, 7); }
        if (m.tiles[i - 1] === HD.TILE.WALL) { fx.fillStyle = 'rgba(0,0,0,0.22)'; fx.fillRect(x * T, y * T, 3, T); }
        if (m.tiles[i + 1] === HD.TILE.WALL) { fx.fillStyle = 'rgba(0,0,0,0.16)'; fx.fillRect(x * T + T - 2, y * T, 2, T); }
      }
      // room dressing: start rune, shrine and treasure carpets
      for (const r of m.rooms) {
        const cx = (r.cx + 0.5) * T, cy = (r.cy + 0.5) * T;
        if (r.type === 'start') { fx.strokeStyle = 'rgba(140,200,255,0.18)'; fx.lineWidth = 1; for (const rr of [18, 26]) { fx.beginPath(); fx.arc(cx, cy, rr, 0, TAU); fx.stroke(); } for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; fx.fillStyle = 'rgba(140,200,255,0.22)'; fx.fillRect(cx + Math.cos(a) * 22 - 1, cy + Math.sin(a) * 22 - 1, 2, 2); } }
        if (r.type === 'treasure' || r.type === 'shrine') { const col = r.type === 'treasure' ? 'rgba(150,40,50,0.35)' : 'rgba(40,110,150,0.3)'; fx.fillStyle = col; fx.fillRect(cx - 24, cy - 16, 48, 32); fx.fillStyle = 'rgba(247,207,74,0.25)'; fx.fillRect(cx - 24, cy - 16, 48, 1); fx.fillRect(cx - 24, cy + 15, 48, 1); fx.fillRect(cx - 24, cy - 16, 1, 32); fx.fillRect(cx + 23, cy - 16, 1, 32); }
        if (r.type === 'boss') { fx.strokeStyle = 'rgba(200,40,60,0.18)'; fx.lineWidth = 2; fx.beginPath(); fx.arc(cx, cy, 60, 0, TAU); fx.stroke(); fx.beginPath(); fx.arc(cx, cy, 40, 0, TAU); fx.stroke(); }
      }
      // fog of war canvas: one pixel per tile
      [this.fogC, this.fogX] = mk(m.W, m.H); this.fogImg = this.fogX.createImageData(m.W, m.H);
      this.fogDirty = true;
      [this.miniC, this.miniX] = mk(m.W * 2, m.H * 2);
      this.parts = []; this.zones = []; this.trails = []; this.fxs = []; this.texts = [];
      this.cam.init = false;
    }
    splat(x, y, col, n) {
      if (!this.fx) return;
      const m = this.world.map;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, d = Math.random() * (6 + n);
        const px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d * 0.6);
        const tx = Math.floor(px / T), ty = Math.floor(py / T);
        if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H || m.tiles[ty * m.W + tx] !== HD.TILE.FLOOR) continue;
        this.fx.globalAlpha = 0.35 + Math.random() * 0.25; this.fx.fillStyle = col;
        this.fx.fillRect(px, py, 1 + (Math.random() * 2 | 0), 1);
      }
      this.fx.globalAlpha = 1;
    }

    /* ----- effects from simulation events ----- */
    onFx(e) {
      const w = this.world; const t = e[0];
      switch (t) {
        case 'floor': this.mapId = null; break;
        case 'd': { const crit = e[4], onPlayer = e[5]; this.texts.push({ x: e[1] + (Math.random() * 8 - 4), y: e[2], s: String(e[3]), col: onPlayer ? '#ff5a6e' : crit ? '#ffd43b' : '#ffffff', size: crit ? 1.45 : onPlayer ? 1.15 : 1, life: 0.75, max: 0.75, vy: -38, crit }); break; }
        case 'tx': this.texts.push({ x: e[1], y: e[2], s: e[3], col: e[4] || '#fff', size: 1.1, life: 1.4, max: 1.4, vy: -18 }); break;
        case 'k': {
          const type = HD.ENEMY_KEYS[e[3]], col = ENEMY_BLOOD[type] || '#fff', big = HD.ENEMIES[type].boss;
          this.burst(e[1], e[2] - 5, col, big ? 60 : 14 + (e[4] ? 10 : 0), big ? 120 : 70);
          this.burst(e[1], e[2] - 5, '#ffffff', 4, 40);
          this.splat(e[1], e[2], col, big ? 60 : 12);
          this.fxs.push({ k: 'ring', x: e[1], y: e[2] - 4, r0: 2, r1: big ? 70 : 16, life: 0.25, max: 0.25, col: 'rgba(255,255,255,0.9)' });
          if (big) { this.shake = Math.max(this.shake, 12); this.fxs.push({ k: 'light', x: e[1], y: e[2], r: 160, life: 1.2, max: 1.2 }); }
          break;
        }
        case 'sl': { this.slashes.set(e[1], { t: 0, aim: e[2] / 100, arc: e[3] / 100, r: e[4] }); const p = w.players.get(e[1]); if (p) this.fxs.push({ k: 'slash', pid: e[1], x: p.x, y: p.y - 6, aim: e[2] / 100, arc: e[3] / 100, r: e[4], life: 0.16, max: 0.16 }); break; }
        case 'nv': this.fxs.push({ k: 'nova', x: e[1], y: e[2], r: e[3], life: 0.45, max: 0.45 }); this.burst(e[1], e[2], '#a5f3ff', 30, 140); this.fxs.push({ k: 'light', x: e[1], y: e[2], r: 90, life: 0.4, max: 0.4 }); break;
        case 'sp': this.fxs.push({ k: 'summon', x: e[1], y: e[2], life: 0.7, max: 0.7 }); break;
        case 'tp': this.burst(e[1], e[2] - 6, '#c08bff', 16, 60); break;
        case 'bm': this.fxs.push({ k: 'boom', x: e[1], y: e[2], r: e[3], life: 0.35, max: 0.35 }); this.burst(e[1], e[2], '#ffb057', 10 + e[3], 30 + e[3] * 3); this.burst(e[1], e[2], '#ffe9a8', 6, 40); this.fxs.push({ k: 'light', x: e[1], y: e[2], r: e[3] * 3 + 30, life: 0.35, max: 0.35 }); this.splat(e[1], e[2], '#1a1418', 10); break;
        case 'lt': this.fxs.push({ k: 'bolt', x1: e[1], y1: e[2], x2: e[3], y2: e[4], life: 0.18, max: 0.18, seed: Math.random() * 1000 }); this.fxs.push({ k: 'light', x: e[3], y: e[4], r: 50, life: 0.2, max: 0.2 }); break;
        case 'zw': this.zones.push({ x: e[1], y: e[2], r: e[3], life: e[4] / 100, max: e[4] / 100, team: e[5] }); break;
        case 'sh': if (e[2] < 0 || this.focus.indexOf(e[2]) >= 0) this.shake = Math.max(this.shake, e[1]); break;
        case 'ph': this.hurtT.set(e[1], 0.15); if (this.focus.indexOf(e[1]) >= 0) this.hurtVig = e[2] ? 1 : 0.5; break;
        case 'rg': this.rageFlash = 0.7; this.shake = Math.max(this.shake, 9); break;
        case 'bn': this.banner = { a: e[1], b: e[2], life: 2.6, max: 2.6 }; break;
        case 'lv': this.levelFlash = 0.6; for (const p of w.players.values()) { this.fxs.push({ k: 'ring', x: p.x, y: p.y - 6, r0: 4, r1: 34, life: 0.5, max: 0.5, col: 'rgba(255,224,102,0.95)' }); this.burst(p.x, p.y - 6, '#ffe066', 16, 70); } break;
        case 'dn': { const p = w.players.get(e[1]); if (p) this.burst(p.x, p.y - 6, '#9aa3b6', 20, 60); break; }
        case 'rv': { const p = w.players.get(e[1]); if (p) { this.burst(p.x, p.y - 6, '#8ce99a', 24, 80); this.fxs.push({ k: 'ring', x: p.x, y: p.y - 4, r0: 4, r1: 30, life: 0.5, max: 0.5, col: 'rgba(140,233,154,0.9)' }); } break; }
        case 'pk': this.burst(e[1], e[2] - 4, PICK_SPARK[e[3]] || '#fff', e[3] >= 4 ? 18 : 5, e[3] >= 4 ? 70 : 35); if (e[3] === 6 || e[3] === 9) this.fxs.push({ k: 'light', x: e[1], y: e[2], r: 70, life: 0.6, max: 0.6 }); break;
        case 'st': this.fxs.push({ k: 'light', x: (e[1] + 0.5) * T, y: (e[2] + 0.5) * T, r: 120, life: 1.2, max: 1.2 }); this.burst((e[1] + 0.5) * T, (e[2] + 0.5) * T, '#9be7ff', 40, 90); break;
        case 'dr': { const r = w.map && w.map.rooms[e[1]]; if (r) for (const i of r.doors) { const x = (i % w.map.W + 0.5) * T, y = (Math.floor(i / w.map.W) + 0.5) * T; this.burst(x, y, e[2] ? '#9aa3b6' : '#6c7487', 4, 30); } if (e[2]) this.shake = Math.max(this.shake, 2); break; }
        case 'sn': if (e[1] === 'dash') this.burst(e[2], e[3], 'rgba(200,200,220,0.8)', 5, 30); else if (e[1] === 'charge') this.burst(e[2], e[3], '#ffe066', 8, 50); break;
        case 'spark': { const col = (HD.PROJ[e[3]] && HD.PROJ[e[3]][2]) || '#f4efe6'; this.burst(e[1], e[2] - 5, col, 5, 45); break; }
        case 'rl': { const p = w.players.get(e[1]); const key = HD.RELIC_KEYS[e[2]]; if (p && key) this.texts.push({ x: p.x, y: p.y - 26, s: HD.RELICS[key].name, col: '#e2b6ff', size: 1.25, life: 2, max: 2, vy: -12 }); break; }
        case 'cl': this.zones = this.zones.filter(z => z.team !== 1); for (let i = 0; i < 10; i++) this.fxs.push({ k: 'light', x: (w.cine ? w.cine.x : 0) + (Math.random() * 2 - 1) * 120, y: (w.cine ? w.cine.y : 0) + (Math.random() * 2 - 1) * 90, r: 40, life: 0.4, max: 0.4 }); break;
        case 'bs': this.shake = Math.max(this.shake, 6); break;
        case 'bf': {
          this.shake = Math.max(this.shake, 3);
          const n = Math.max(2, Math.round(Math.hypot(e[3] - e[1], e[4] - e[2]) / 40));
          for (let i = 0; i <= n; i++) { const t = i / n; this.fxs.push({ k: 'light', x: HD.lerp(e[1], e[3], t), y: HD.lerp(e[2], e[4], t), r: 30 + e[5], life: 0.3, max: 0.3 }); }
          this.burst(e[3], e[4], '#ffd0dc', 8, 60);
          break;
        }
        case 'gi': {
          const p = w.players.get(e[1]); const base = HD.itemBase(e[2]);
          if (p && base) this.texts.push({ x: p.x, y: p.y - 28, s: base.name + (e[4] ? ' +' + e[4] : ''), col: HD.RARITY[e[3] || 0].col, size: 1.25, life: 2, max: 2, vy: -12 });
          break;
        }
      }
    }
    burst(x, y, col, n, spd) {
      if (this.reduced) n = Math.ceil(n / 2);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = spd * (0.3 + Math.random() * 0.7);
        this.parts.push({ x, y, z: 4 + Math.random() * 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: 20 + Math.random() * 60, life: 0.4 + Math.random() * 0.5, max: 0.9, col, sz: Math.random() < 0.3 ? 2 : 1 });
      }
      if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
    }

    /* ----- per-frame update of visual-only state ----- */
    update(dt) {
      this.time += dt;
      const w = this.world; if (!w || !w.map) return;
      if (this.mapId !== w.map) this.buildFloor();
      for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 220 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; } p.life -= dt; }
      this.parts = this.parts.filter(p => p.life > 0);
      for (const t of this.texts) { t.y += t.vy * dt; t.vy *= Math.pow(0.1, dt); t.life -= dt; }
      this.texts = this.texts.filter(t => t.life > 0);
      for (const f of this.fxs) f.life -= dt; this.fxs = this.fxs.filter(f => f.life > 0);
      for (const z of this.zones) z.life -= dt; this.zones = this.zones.filter(z => z.life > -0.05);
      for (const t of this.trails) t.life -= dt; this.trails = this.trails.filter(t => t.life > 0);
      for (const [k, s] of this.slashes) { s.t += dt; if (s.t > 0.2) this.slashes.delete(k); }
      for (const [k, v] of this.hurtT) { if (v - dt <= 0) this.hurtT.delete(k); else this.hurtT.set(k, v - dt); }
      this.hurtVig = Math.max(0, this.hurtVig - dt * 1.6); this.levelFlash = Math.max(0, this.levelFlash - dt); this.rageFlash = Math.max(0, this.rageFlash - dt * 1.2);
      if (this.banner) { this.banner.life -= dt; if (this.banner.life <= 0) this.banner = null; }
      this.shake = Math.max(0, this.shake - dt * 30);
      // dash afterimages
      for (const p of w.players.values()) {
        if (!p.dashing && !p.charging) continue;
        const last = this.trailT.get(p.id) || 0;
        if (this.time - last > 0.03) { this.trailT.set(p.id, this.time); this.trails.push({ x: p.x, y: p.y, cls: p.cls, color: p.color, flip: Math.cos(p.aim) < 0, life: 0.22, max: 0.22 }); }
      }
      // burning enemies smoke
      for (const e of w.enemies.values()) if (e.burn && Math.random() < dt * 12) this.parts.push({ x: e.x + (Math.random() * 8 - 4), y: e.y, z: 8 + Math.random() * 6, vx: 0, vy: 0, vz: 25, life: 0.4, max: 0.4, col: Math.random() < 0.5 ? '#ff922b' : '#ffd43b', sz: 1 });
      this.markSeen();
      if (this.cineStep) this.cineStep(dt, w);   // final boss cutscenes (js/cinema.js)
      // camera
      const fp = this.cineFocus ? this.cineFocus(this.focusPoint()) : this.focusPoint();
      this.cam.tx = fp[0]; this.cam.ty = fp[1];
      if (!this.cam.init) { this.cam.x = this.cam.tx; this.cam.y = this.cam.ty; this.cam.init = true; }
      const k = 1 - Math.pow(0.0005, dt);
      this.cam.x += (this.cam.tx - this.cam.x) * k; this.cam.y += (this.cam.ty - this.cam.y) * k;
    }
    focusPoint() {
      const w = this.world;
      if (w.demo) {
        this.demoT += 1 / 60;
        const rooms = w.map.rooms, i = Math.floor(this.demoT / 6) % rooms.length, j = (i + 1) % rooms.length, f = (this.demoT % 6) / 6;
        const s = f * f * (3 - 2 * f);
        return [HD.lerp(rooms[i].cx, rooms[j].cx, s) * T, HD.lerp(rooms[i].cy, rooms[j].cy, s) * T];
      }
      let sx = 0, sy = 0, n = 0;
      for (const id of this.focus) { const p = w.players.get(id); if (p) { sx += p.x; sy += p.y; n++; } }
      if (!n) for (const p of w.players.values()) { sx += p.x; sy += p.y; n++; }
      if (!n) { const r = w.map.rooms[w.map.start]; return [(r.cx + 0.5) * T, (r.cy + 0.5) * T]; }
      return [sx / n, sy / n - 6];
    }
    markSeen() {
      const w = this.world, m = w.map; let changed = false;
      const pts = [];
      for (const p of w.players.values()) pts.push([p.x, p.y]);
      if (w.demo) pts.push([this.cam.x, this.cam.y]);
      for (const [x, y] of pts) {
        const ptx = Math.floor(x / T), pty = Math.floor(y / T), R = 6;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > R * R) continue;
          const tx = ptx + dx, ty = pty + dy; if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) continue;
          const i = ty * m.W + tx; if (!m.seen[i]) { m.seen[i] = 1; changed = true; }
        }
        const r = HD.roomAt(m, x, y);
        if (r && !r.seenAll) { r.seenAll = true; for (let ty = r.y - 2; ty <= r.y + r.h + 1; ty++) for (let tx = r.x - 2; tx <= r.x + r.w + 1; tx++) { if (tx >= 0 && ty >= 0 && tx < m.W && ty < m.H) m.seen[ty * m.W + tx] = 1; } changed = true; }
      }
      if (changed) this.fogDirty = true;
    }

    /* ----- drawing ----- */
    draw() {
      const ctx = this.ctx, w = this.world;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!w || !w.map || !this.floorC) { ctx.fillStyle = '#07060b'; ctx.fillRect(0, 0, this.cv.width, this.cv.height); return; }
      const b = this.b, bw = this.buf.width, bh = this.buf.height, m = w.map;
      const sh = this.reduced ? 0 : this.shake;
      const cl = Math.round(this.cam.x - bw / 2 + (Math.random() * 2 - 1) * sh * 0.5), ct = Math.round(this.cam.y - bh / 2 + (Math.random() * 2 - 1) * sh * 0.5);
      this.cl = cl; this.ct = ct;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.fillStyle = '#030206'; b.fillRect(0, 0, bw, bh);
      b.drawImage(this.floorC, -cl, -ct);
      b.setTransform(1, 0, 0, 1, -cl, -ct);

      const tx0 = Math.max(0, Math.floor(cl / T) - 1), tx1 = Math.min(m.W - 1, Math.ceil((cl + bw) / T) + 1);
      const ty0 = Math.max(0, Math.floor(ct / T) - 1), ty1 = Math.min(m.H - 1, Math.ceil((ct + bh + WH) / T) + 1);
      const inView = (x, y, pad) => x > cl - pad && x < cl + bw + pad && y > ct - pad && y < ct + bh + pad + 20;

      /* ground layer: stairs, telegraphs, shadows */
      if (w.stairsOpen) this.drawStairs(b, m, w);
      for (const h of w.hazards.values()) if (inView(h.x, h.y, h.r + 10)) this.drawHazard(b, h);
      for (const z of this.zones) this.drawZone(b, z);
      for (const bm of w.beams) if (!bm.fire) this.drawBeam(b, bm);
      if (this.cineGround) this.cineGround(b, w);
      for (const f of this.fxs) if (f.k === 'summon') this.drawSummon(b, f);
      const shadow = (x, y, sw) => { const s = HD.sprite('shadow', { w: sw, h: Math.max(3, Math.round(sw * 0.4)) }); b.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2)); };
      for (const p of w.players.values()) if (inView(p.x, p.y, 20)) shadow(p.x, p.y, 11);
      for (const e of w.enemies.values()) if (inView(e.x, e.y, 60)) shadow(e.x, e.y, HD.ENEMIES[e.type].boss ? (BIG_SHADOW[e.type] || 30) * (e.hop > 12 ? 0.75 : 1) : e.type === 'slimeS' ? 7 : e.type === 'brute' ? 14 : 11);
      for (const q of w.picks.values()) if (inView(q.x, q.y, 20)) shadow(q.x, q.y + 1, q.k === 'chest' || q.k === 'chestOpen' || q.k === 'fount' || q.k === 'shop' ? 14 : 6);
      for (const p of w.projs.values()) if (inView(p.x, p.y, 10)) shadow(p.x, p.y, 4);
      for (const p of w.players.values()) if (p.downed) this.drawReviveRing(b, p);

      /* sorted layer */
      const L = [];
      for (let ty = ty0; ty <= ty1; ty++) L.push({ y: (ty + 1) * T - 0.5, f: () => this.drawWallRow(b, m, ty, tx0, tx1) });
      for (const p of w.players.values()) if (inView(p.x, p.y, 30)) L.push({ y: p.y, f: () => this.drawPlayer(b, p) });
      for (const t of this.trails) L.push({ y: t.y - 0.1, f: () => this.drawTrail(b, t) });
      for (const e of w.enemies.values()) if (inView(e.x, e.y, 60)) L.push({ y: e.y, f: () => this.drawEnemy(b, e) });
      for (const q of w.picks.values()) if (inView(q.x, q.y, 20)) L.push({ y: q.y, f: () => this.drawPick(b, q) });
      for (const p of w.projs.values()) if (inView(p.x, p.y, 20)) L.push({ y: p.y + 2, f: () => this.drawProj(b, p) });
      for (const p of w.players.values()) if (p.orbit && !p.downed && inView(p.x, p.y, 40)) {
        const n = p.orbit;
        for (let i = 0; i < n; i++) { const a = p.orbAng + i * TAU / n, ox = p.x + Math.cos(a) * 24, oy = p.y - 6 + Math.sin(a) * 24; L.push({ y: oy + 6, f: () => this.drawOrb(b, ox, oy) }); }
      }
      if (this.cineSort) this.cineSort(L, b, w);
      L.sort((a, c) => a.y - c.y);
      for (const it of L) it.f();
      for (const bm of w.beams) if (bm.fire) this.drawBeam(b, bm);

      /* particles and air effects (drawn over everything, they are small) */
      for (const p of this.parts) { b.globalAlpha = Math.min(1, p.life / p.max * 1.6); b.fillStyle = p.col; b.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.sz, p.sz); }
      b.globalAlpha = 1;
      for (const f of this.fxs) this.drawFx(b, f, w);

      /* fog of war */
      if (this.fogDirty) this.rebuildFog(m);
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.imageSmoothingEnabled = true;
      b.drawImage(this.fogC, -cl, -ct - WH * 0.5, m.W * T, m.H * T);
      b.imageSmoothingEnabled = false;

      /* lighting */
      this.drawLighting(w, m, cl, ct, bw, bh);

      /* hurt vignette and level flash in pixel space */
      if (this.hurtVig > 0) { const g = b.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * 0.3, bw / 2, bh / 2, Math.max(bw, bh) * 0.7); g.addColorStop(0, 'rgba(200,0,30,0)'); g.addColorStop(1, `rgba(200,0,30,${this.hurtVig * 0.7})`); b.fillStyle = g; b.fillRect(0, 0, bw, bh); }
      // low health: the screen edge pulses red like a heartbeat, faster the lower it gets
      if (this.lowHp < 0.35) {
        const k = 1 - this.lowHp / 0.35, beat = Math.pow(Math.max(0, Math.sin(this.time * (5 + 6 * k))), 6);
        const a = 0.18 + 0.32 * k + 0.25 * beat * (0.5 + k);
        const g = b.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * (0.42 - 0.12 * k), bw / 2, bh / 2, Math.max(bw, bh) * 0.68);
        g.addColorStop(0, 'rgba(160,0,20,0)'); g.addColorStop(1, `rgba(160,0,20,${Math.min(0.85, a)})`); b.fillStyle = g; b.fillRect(0, 0, bw, bh);
      }
      // an enraged boss tints the edges of the screen
      if (this.raged) { const a = 0.08 + 0.05 * this.raged + 0.05 * Math.sin(this.time * 4); const g = b.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * 0.45, bw / 2, bh / 2, Math.max(bw, bh) * 0.75); g.addColorStop(0, 'rgba(255,40,20,0)'); g.addColorStop(1, `rgba(255,40,20,${a})`); b.fillStyle = g; b.fillRect(0, 0, bw, bh); }
      if (this.rageFlash > 0) { b.fillStyle = `rgba(255,30,30,${this.rageFlash * 0.35})`; b.fillRect(0, 0, bw, bh); }
      if (this.levelFlash > 0) { b.fillStyle = `rgba(255,224,102,${this.levelFlash * 0.25})`; b.fillRect(0, 0, bw, bh); }
      if (this.cinePix) this.cinePix(b, w, bw, bh);

      /* upscale to screen */
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.buf, 0, 0, bw * this.zoom, bh * this.zoom);

      /* crisp text layer */
      this.drawOverlay(ctx, w);
    }

    rebuildFog(m) {
      const d = this.fogImg.data;
      for (let i = 0; i < m.W * m.H; i++) { d[i * 4] = 3; d[i * 4 + 1] = 2; d[i * 4 + 2] = 6; d[i * 4 + 3] = m.seen[i] ? 0 : 255; }
      this.fogX.putImageData(this.fogImg, 0, 0); this.fogDirty = false;
      // minimap
      const x = this.miniX; x.clearRect(0, 0, m.W * 2, m.H * 2);
      for (let ty = 0; ty < m.H; ty++) for (let tx = 0; tx < m.W; tx++) {
        const i = ty * m.W + tx; if (!m.seen[i]) continue;
        const t = m.tiles[i]; if (t === HD.TILE.VOID) continue;
        x.fillStyle = t === HD.TILE.WALL ? '#7c809a' : '#2a2c3a'; x.fillRect(tx * 2, ty * 2, 2, 2);
      }
    }

    drawWallRow(b, m, ty, tx0, tx1) {
      const W = m.W, tl = this.tiles, bio = this.biome;
      for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * W + tx; const t = m.tiles[i];
        if (m.block[i]) { const bars = HD.sprite('bars'); b.drawImage(bars, tx * T, ty * T + T - bars.height); continue; }
        if (t !== HD.TILE.WALL) continue;
        const x = tx * T, y = ty * T;
        const below = ty + 1 < m.H ? m.tiles[i + W] : 0;
        if (below !== HD.TILE.WALL) b.drawImage(tl.face[m.deco[i] % 3], x, y + T - WH);
        b.drawImage(tl.top[m.deco[i] % 3], x, y - WH);
        // rim: darker edges where the cap meets something lower, light lip on the front edge
        b.fillStyle = 'rgba(10,8,16,0.55)';
        if (tx > 0 && m.tiles[i - 1] !== HD.TILE.WALL) b.fillRect(x, y - WH, 1, T);
        if (tx < W - 1 && m.tiles[i + 1] !== HD.TILE.WALL) b.fillRect(x + T - 1, y - WH, 1, T);
        if (ty > 0 && m.tiles[i - W] !== HD.TILE.WALL) b.fillRect(x, y - WH, T, 1);
        if (below !== HD.TILE.WALL) { b.fillStyle = 'rgba(255,255,255,0.10)'; b.fillRect(x, y - WH + T - 1, T, 1); }
      }
      // torches mounted on the wall faces of this row
      for (const tc of m.torches) if (tc.ty === ty && tc.tx >= tx0 && tc.tx <= tx1) {
        const f = Math.floor(this.time * 9 + tc.tx * 3) % 3;
        b.drawImage(HD.sprite('torch', { f }), tc.tx * T + 4, ty * T + T - WH - 4);
      }
    }

    drawStairs(b, m, w) {
      const x = m.stairs.tx * T, y = m.stairs.ty * T;
      b.drawImage(HD.sprite('stairs'), x, y);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
      b.strokeStyle = `rgba(155,231,255,${0.35 + pulse * 0.4})`; b.lineWidth = 1;
      b.beginPath(); b.ellipse(x + 8, y + 9, 20, 12, 0, 0, TAU); b.stroke();
      if (w.gather > 0) { b.strokeStyle = '#9be7ff'; b.lineWidth = 2; b.beginPath(); b.ellipse(x + 8, y + 9, 22, 14, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, w.gather / 1.2)); b.stroke(); }
      if (Math.random() < 0.3) this.parts.push({ x: x + 2 + Math.random() * 12, y: y + 8 + Math.random() * 6, z: 0, vx: 0, vy: 0, vz: 30 + Math.random() * 20, life: 0.8, max: 0.8, col: '#9be7ff', sz: 1 });
    }
    drawZone(b, z) {
      const f = 1 - Math.max(0, z.life) / z.max;
      const col = z.team === 1 ? '255,60,100' : '255,150,60';
      b.fillStyle = `rgba(${col},${0.08 + f * 0.12})`; b.beginPath(); b.ellipse(z.x, z.y, z.r, z.r * 0.75, 0, 0, TAU); b.fill();
      b.fillStyle = `rgba(${col},${0.25})`; b.beginPath(); b.ellipse(z.x, z.y, z.r * f, z.r * 0.75 * f, 0, 0, TAU); b.fill();
      b.strokeStyle = `rgba(${col},${0.55 + 0.4 * Math.sin(this.time * 20)})`; b.lineWidth = 1; b.beginPath(); b.ellipse(z.x, z.y, z.r, z.r * 0.75, 0, 0, TAU); b.stroke();
    }
    drawSummon(b, f) {
      const k = 1 - f.life / f.max;
      b.strokeStyle = `rgba(208,107,255,${1 - k})`; b.lineWidth = 1;
      b.beginPath(); b.ellipse(f.x, f.y, 4 + k * 10, (4 + k * 10) * 0.6, 0, 0, TAU); b.stroke();
      b.save(); b.translate(f.x, f.y); b.scale(1, 0.6); b.rotate(this.time * 3);
      for (let i = 0; i < 4; i++) { b.rotate(TAU / 4); b.fillStyle = `rgba(226,182,255,${1 - k})`; b.fillRect(10 - k * 4, -1, 2, 2); }
      b.restore();
    }
    drawReviveRing(b, p) {
      b.strokeStyle = 'rgba(140,233,154,0.35)'; b.lineWidth = 1; b.beginPath(); b.ellipse(p.x, p.y, 26, 18, 0, 0, TAU); b.stroke();
      if (p.revive > 0) { b.strokeStyle = '#8ce99a'; b.lineWidth = 2; b.beginPath(); b.ellipse(p.x, p.y, 26, 18, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p.revive / 2.2)); b.stroke(); }
    }

    drawPlayer(b, p) {
      const x = Math.round(p.x), y = Math.round(p.y);
      if (p.downed) { const s = HD.sprite('tomb'); b.drawImage(s, x - 4, y - 8); return; }
      if (p.inv && !p.dashing && Math.floor(this.time * 20) % 2) b.globalAlpha = 0.45;
      const flip = Math.cos(p.aim) < 0;
      const moving = p.moving || p.dashing;
      const frame = moving ? [1, 0, 2, 0][Math.floor(p.walk) % 4] : 0;
      const bob = moving ? (Math.floor(p.walk) % 2) : Math.round(Math.sin(this.time * 2.4) * 0.6 + 0.4) * 0;
      const behind = Math.sin(p.aim) < -0.35;
      if (behind) this.drawWeapon(b, p, x, y - bob);
      const white = this.hurtT.has(p.id);
      const spr = HD.charSprite(p.cls, p.color, frame, flip, white ? true : false);
      b.drawImage(spr, x - 6, y - spr.height + 1 - bob);
      if (!behind) this.drawWeapon(b, p, x, y - bob);
      if (p.charging) { b.globalAlpha = 0.6; b.drawImage(HD.charSprite(p.cls, p.color, frame, flip, '#ffe066'), x - 6, y - spr.height + 1 - bob); }
      b.globalAlpha = 1;
    }
    drawWeapon(b, p, x, y) {
      const s = this.slashes.get(p.id);
      const wk = (p.wk && HD.WEAPONS[p.wk]) ? p.wk : (HD.CLASS_WEAPON[p.cls] || 'sword');
      const W = HD.WEAPONS[wk], img = HD.sprite('w_' + wk);
      let a = p.aim;
      if (W.fam === 'blade') {
        const swing = s && s.t < 0.14;
        if (swing && wk !== 'spear') a = s.aim - s.arc / 2 + s.arc * Math.min(1, s.t / (wk === 'hammer' ? 0.13 : 0.1));
        if (swing && wk === 'spear') a = s.aim;
        const reach = wk === 'spear' ? (swing ? 4 + 7 * Math.sin(Math.min(1, s.t / 0.12) * Math.PI) : 2) : wk === 'hammer' ? 3 : 4;
        const blade = (ang, ox) => { b.save(); b.translate(x + Math.cos(ang) * reach + ox, y - 7 + Math.sin(ang) * reach * 0.75); b.rotate(ang + Math.PI / 4); b.drawImage(img, -1, -(img.height - 1)); b.restore(); };
        if (wk === 'dagger') { blade(a + 0.55, -2); blade(a - (swing ? 0.2 : 0.55), 2); } else blade(a, 0);
        if (wk === 'hammer' && swing && s.t > 0.09) { b.fillStyle = 'rgba(255,240,200,0.7)'; const hx = x + Math.cos(s.aim) * 16, hy = y - 4 + Math.sin(s.aim) * 10; b.fillRect(Math.round(hx) - 2, Math.round(hy), 4, 1); }
      } else if (wk === 'bow') {
        b.save(); b.translate(x + Math.cos(a) * 6, y - 7 + Math.sin(a) * 4); b.rotate(a + Math.PI); b.drawImage(img, -3, -4); b.restore();
      } else if (wk === 'crossbow' || wk === 'repeater') {
        b.save(); b.translate(x + Math.cos(a) * 5, y - 6 + Math.sin(a) * 3.5); b.rotate(a + Math.PI / 2); b.drawImage(img, -(img.width >> 1), -img.height + 3); b.restore();
      } else if (wk === 'tome') {
        const side = Math.cos(a) < 0 ? -1 : 1, hx = x + side * 8, hy = y - 13 + Math.round(Math.sin(this.time * 3) * 1.5);
        b.fillStyle = `rgba(201,167,255,${0.18 + 0.12 * Math.sin(this.time * 6)})`; b.beginPath(); b.arc(hx, hy, 6, 0, TAU); b.fill();
        b.drawImage(img, hx - (img.width >> 1), hy - (img.height >> 1));
        if (p.casting || Math.random() < 0.05) { b.fillStyle = '#e5d4ff'; b.fillRect(Math.round(hx + Math.cos(this.time * 7) * 5), Math.round(hy - 4 + Math.sin(this.time * 9) * 2), 1, 1); }
      } else {
        const t = p.casting ? a : (Math.cos(p.aim) < 0 ? -2.2 : -0.9);
        const hx = x + Math.cos(a) * 5, hy = y - 6 + Math.sin(a) * 3;
        b.save(); b.translate(hx, hy); b.rotate(t + Math.PI / 4); b.drawImage(img, -1, -(img.height - 1)); b.restore();
        const tipx = hx + Math.cos(t) * 8, tipy = hy + Math.sin(t) * 8;
        b.fillStyle = wk === 'thunder' ? `rgba(255,224,102,${0.55 + 0.35 * Math.sin(this.time * 17)})` : `rgba(155,231,255,${0.5 + 0.3 * Math.sin(this.time * 8)})`;
        b.fillRect(Math.round(tipx) - 1, Math.round(tipy) - 1, 2, 2);
        if (wk === 'thunder' && Math.random() < 0.08) { b.fillStyle = '#fff6c2'; b.fillRect(Math.round(tipx + Math.random() * 6 - 3), Math.round(tipy + Math.random() * 6 - 3), 1, 1); }
      }
    }
    drawTrail(b, t) {
      b.globalAlpha = t.life / t.max * 0.55;
      const pc = HD.PCOLORS[t.color % 4];
      const s = HD.charSprite(t.cls, t.color, 1, t.flip, pc.c);
      b.drawImage(s, Math.round(t.x) - 6, Math.round(t.y) - s.height + 1);
      b.globalAlpha = 1;
    }
    drawOrb(b, x, y) {
      x = Math.round(x); y = Math.round(y);
      b.fillStyle = 'rgba(255,215,107,0.35)'; b.fillRect(x - 3, y - 3, 6, 6);
      b.fillStyle = '#ffd76b'; b.fillRect(x - 2, y - 2, 4, 4); b.fillStyle = '#fff6d0'; b.fillRect(x - 1, y - 2, 2, 2);
    }

    drawEnemy(b, e) {
      const def = HD.ENEMIES[e.type];
      const x = Math.round(e.x), y = Math.round(e.y);
      const flip = Math.cos(e.dir) < 0;
      const age = this.time - e.born; if (age < 0.35) b.globalAlpha = age / 0.35;
      if (this.enemyAlpha) { const ea = this.enemyAlpha(e); if (ea <= 0) { b.globalAlpha = 1; return; } b.globalAlpha *= ea; }
      const white = e.flash ? '#ffffff' : e.tele && Math.floor(this.time * 14) % 2 ? '#ff4d6d' : null;
      if (white && def.boss) { const wa = b.globalAlpha; this.drawEnemyBody(b, e, x, y, flip, null); b.globalAlpha = wa * 0.55; this.drawEnemyBody(b, e, x, y, flip, white); b.globalAlpha = wa; }
      else this.drawEnemyBody(b, e, x, y, flip, white);
      b.globalAlpha = 1;
      this.drawEnemyMarks(b, e, def, x, y);
    }
    drawEnemyBody(b, e, x, y, flip, white) {
      let img;
      if (e.type === 'slime' || e.type === 'slimeS') {
        const squash = e.hop > 1 ? 'slime' : (Math.floor(e.walk) % 2 ? 'slime2' : 'slime');
        img = white ? HD.sprite(squash, { white }) : HD.sprite(squash);
        const sc = e.type === 'slimeS' ? 0.65 : e.elite ? 1.3 : 1;
        const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
        b.drawImage(img, x - (w >> 1), y - h + 1 - Math.round(e.hop), w, h);
      } else if (e.type === 'bat') {
        const fr = Math.floor(this.time * 10 + e.id) % 2 ? 'bat1' : 'bat2';
        img = white ? HD.sprite(fr, { white }) : HD.sprite(fr);
        b.drawImage(img, x - 7, y - 16 - Math.round(Math.sin(this.time * 6 + e.id) * 2));
      } else if (e.type === 'boneLord') {
        img = HD.sprite('boneLord', white ? { white, flip } : flip ? { flip } : undefined);
        b.drawImage(img, x - 17, y - 36 + Math.round(Math.sin(this.time * 3) * 0.8));
      } else if (e.type === 'abyssEye') {
        this.drawEye(b, e, x, y, white);
      } else if (e.type === 'slimeKing' || e.type === 'warlord' || e.type === 'wraithQueen' || e.type === 'emberGolem') {
        const canFlip = e.type !== 'slimeKing';
        img = HD.sprite(e.type, white ? (canFlip && flip ? { white, flip } : { white }) : canFlip && flip ? { flip } : undefined);
        let sx = 1, sy = 1, lift = Math.round(e.hop || 0);
        if (e.type === 'slimeKing') { if (lift > 3) { sx = 0.88; sy = 1.14; } else { const q = Math.sin(this.time * 7) * 0.05; sx = 1 + q; sy = 1 - q; } }
        if (e.type === 'emberGolem') lift = Math.round(Math.abs(Math.sin(this.time * 2.2)) * 1.2);
        const ga = b.globalAlpha; if (e.type === 'wraithQueen' && !white) b.globalAlpha = ga * (0.82 + 0.1 * Math.sin(this.time * 4));
        const w = Math.round(img.width * sx), h = Math.round(img.height * sy);
        b.drawImage(img, x - (w >> 1), y - h + 3 - lift, w, h);
        b.globalAlpha = ga;
      } else if (HD._spr && HD._spr.DRAW[e.type]) {
        this.drawBossArt(b, e, x, y, flip, white);
      } else {
        const fr = Math.floor(e.walk) % 3;
        img = HD.charSprite(e.type, -1, fr, flip, white);
        const sc = e.elite ? 1.25 : 1; const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
        b.drawImage(img, x - (w >> 1), y - h + 1, w, h);
      }
    }
    drawBossArt(b, e, x, y, flip, white) {
      let name = e.type, rot = 0;
      if (e.type === 'stoneTurtle' && e.alt) { name = 'stoneTurtleShell'; rot = this.time * 16 * (flip ? -1 : 1); }
      const o = {}; if (white) o.white = white; if (flip && !rot) o.flip = true;
      const img = HD.sprite(name, (o.white || o.flip) ? o : undefined);
      let lift = Math.round(e.hop || 0), sx = 1, sy = 1;
      const floaty = { stormSpirit: 1, lichKing: 1, chronomancer: 1, frostWitch: 1 };
      if (floaty[e.type]) lift += Math.round(Math.sin(this.time * 2.6 + e.id) * 1.5);
      if (e.type === 'sporeLord' || e.type === 'swampHydra') { const q = Math.sin(this.time * 3) * 0.035; sx = 1 + q; sy = 1 - q; }
      if (e.type === 'batQueen') { const fl = Math.floor(this.time * 12) % 2; sy = fl ? 0.92 : 1; }
      const ga = b.globalAlpha;
      if (e.type === 'shadowAssassin' && e.alt && !white) b.globalAlpha = ga * (0.14 + 0.08 * Math.sin(this.time * 23));
      if (e.type === 'stormSpirit' && !white) b.globalAlpha = ga * (0.86 + 0.1 * Math.sin(this.time * 9));
      const w = Math.round(img.width * sx), h = Math.round(img.height * sy);
      if (rot) { b.save(); b.translate(x, y - (img.height >> 1) + 2 - lift); b.rotate(rot); b.drawImage(img, -(img.width >> 1), -(img.height >> 1)); b.restore(); }
      else b.drawImage(img, x - (w >> 1), y - h + 3 - lift, w, h);
      b.globalAlpha = ga;
      if (white) return;
      // small living details: each boss gives off its own kind of particle
      const R = Math.random, top = y - h - lift;
      const puff = (col, n, vz, spread, yo) => { if (R() < n) this.parts.push({ x: x + (R() * 2 - 1) * spread, y, z: (y - top) * (yo === undefined ? R() : yo), vx: (R() - 0.5) * 10, vy: 0, vz, life: 0.7, max: 0.7, col, sz: 1 }); };
      if (e.rage) { puff(R() < 0.5 ? '#ff3b3b' : '#ff8a3d', 0.7, 40, 16); }
      switch (e.type) {
        case 'sporeLord': puff(R() < 0.5 ? '#d8f57a' : '#b6d957', 0.25, 12, 14); break;
        case 'frostWitch': puff('#e7fbff', 0.3, -6, 14, 1); break;
        case 'stormSpirit': if (R() < 0.12) this.fxs.push({ k: 'bolt', x1: x + (R() * 2 - 1) * 14, y1: top + 6, x2: x + (R() * 2 - 1) * 16, y2: top + 14 + R() * 16, life: 0.07, max: 0.07, seed: R() * 1000 }); break;
        case 'bloodKnight': puff('#ff3b5c', 0.12, -20, 8, 0.5); break;
        case 'crystalGiant': if (R() < 0.15) { b.fillStyle = '#ffffff'; b.fillRect(x + Math.round((R() * 2 - 1) * 18), top + Math.round(R() * h * 0.7), 1, 1); } break;
        case 'lichKing': puff('#7cf5c8', 0.3, 18, 12, 0.85); break;
        case 'abyssDragon': puff(R() < 0.6 ? '#ff9f1c' : '#ffd43b', 0.35, 26, 14, 0.75); break;
        case 'chronomancer': { const a = this.time * 2 + e.id; for (let i = 0; i < 3; i++) { const aa = a + i * TAU / 3; b.fillStyle = '#ffe9a8'; b.fillRect(Math.round(x + Math.cos(aa) * 16), Math.round(top + h * 0.45 + Math.sin(aa) * 5), 1, 1); } break; }
        case 'swampHydra': puff('#9ef01a', 0.08, 8, 16, 0.1); break;
        case 'clockKnight': if (Math.floor(this.time * 2) % 2 === 0 && R() < 0.05) this.burst(x, top + 10, '#ffd166', 2, 20); break;
        case 'voidKing': { // motes of nothing drift up off the cape; from phase 2 the sword burns and stars fall off it
          puff(R() < 0.7 ? '#7b2cbf' : '#e9d5ff', e.alt ? 0.75 : 0.4, 16, 18, R() * 0.7);
          if (e.alt) { const sx = x + (flip ? -19 : 19); if (R() < 0.5) this.parts.push({ x: sx + (R() * 2 - 1) * 2, y, z: (y - top) * (0.3 + R() * 0.6), vx: (R() - 0.5) * 16, vy: 0, vz: -10, life: 0.5, max: 0.5, col: R() < 0.5 ? '#c77dff' : '#ffffff', sz: 1 }); }
          const ph = this.world.boss && this.world.boss[5] || 1;
          if (ph >= 3 && R() < 0.4) this.parts.push({ x: x + (R() * 2 - 1) * 26, y: y + (R() * 2 - 1) * 10, z: 0, vx: 0, vy: 0, vz: 50 + R() * 40, life: 0.6, max: 0.6, col: R() < 0.5 ? '#9d4edd' : '#3c096c', sz: 2 });
          break;
        }
      }
    }
    drawHazard(b, h) {
      const fade = HD.clamp(Math.min(h.t / 0.6, (this.time - h.born) / 0.25), 0, 1), rx = h.r, ry = h.r * 0.75;
      const R = HD.rng(h.id * 7919);
      b.save(); b.globalAlpha = fade;
      if (h.kind === 0) { // web
        b.strokeStyle = 'rgba(232,232,244,0.6)'; b.lineWidth = 1;
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + R.range(-0.15, 0.15); b.beginPath(); b.moveTo(h.x, h.y); b.lineTo(h.x + Math.cos(a) * rx, h.y + Math.sin(a) * ry); b.stroke(); }
        for (const f of [0.35, 0.65, 0.95]) { b.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU; const px = h.x + Math.cos(a) * rx * f, py = h.y + Math.sin(a) * ry * f; if (i) b.lineTo(px, py); else b.moveTo(px, py); } b.stroke(); }
      } else if (h.kind === 1) { // ice
        b.fillStyle = 'rgba(165,243,255,0.25)'; b.beginPath(); b.ellipse(h.x, h.y, rx, ry, 0, 0, TAU); b.fill();
        b.strokeStyle = 'rgba(225,250,255,0.75)'; b.lineWidth = 1; b.beginPath(); b.ellipse(h.x, h.y, rx, ry, 0, 0, TAU); b.stroke();
        b.strokeStyle = 'rgba(255,255,255,0.45)';
        for (let i = 0; i < 4; i++) { const a = R() * TAU, l = R.range(0.3, 0.8); b.beginPath(); b.moveTo(h.x + Math.cos(a) * rx * 0.1, h.y + Math.sin(a) * ry * 0.1); b.lineTo(h.x + Math.cos(a + 0.3) * rx * l * 0.6, h.y + Math.sin(a + 0.3) * ry * l * 0.6); b.lineTo(h.x + Math.cos(a) * rx * l, h.y + Math.sin(a) * ry * l); b.stroke(); }
        if (Math.floor(this.time * 3 + h.id) % 4 === 0) { b.fillStyle = '#fff'; b.fillRect(Math.round(h.x + R.range(-rx, rx) * 0.6), Math.round(h.y + R.range(-ry, ry) * 0.6), 1, 1); }
      } else if (h.kind === 2) { // poison
        b.fillStyle = 'rgba(110,200,40,0.3)'; b.beginPath(); b.ellipse(h.x, h.y, rx, ry, 0, 0, TAU); b.fill();
        b.fillStyle = 'rgba(170,240,60,0.25)'; b.beginPath(); b.ellipse(h.x, h.y, rx * 0.65, ry * 0.6, 0, 0, TAU); b.fill();
        for (let i = 0; i < 4; i++) { const ph = (this.time * 0.9 + i * 0.27 + R()) % 1, bx = h.x + R.range(-rx, rx) * 0.6, by = h.y + R.range(-ry, ry) * 0.6; b.strokeStyle = `rgba(200,255,120,${0.8 * (1 - ph)})`; b.beginPath(); b.arc(bx, by, 0.5 + ph * 2.5, 0, TAU); b.stroke(); }
      } else { // fire
        const fl = 0.85 + 0.15 * Math.sin(this.time * 17 + h.id);
        b.globalCompositeOperation = 'lighter';
        b.fillStyle = 'rgba(255,100,30,0.28)'; b.beginPath(); b.ellipse(h.x, h.y, rx * fl, ry * fl, 0, 0, TAU); b.fill();
        b.fillStyle = 'rgba(255,200,80,0.25)'; b.beginPath(); b.ellipse(h.x, h.y, rx * 0.55 * fl, ry * 0.5 * fl, 0, 0, TAU); b.fill();
        b.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.3 * fade) this.parts.push({ x: h.x + (Math.random() * 2 - 1) * rx * 0.8, y: h.y + (Math.random() * 2 - 1) * ry * 0.8, z: 1, vx: 0, vy: 0, vz: 30 + Math.random() * 30, life: 0.45, max: 0.45, col: Math.random() < 0.5 ? '#ff922b' : '#ffd43b', sz: 1 });
      }
      b.restore();
    }
    drawBeam(b, bm) {
      const line = () => { b.beginPath(); b.moveTo(bm.x1, bm.y1); b.lineTo(bm.x2, bm.y2); b.stroke(); };
      b.save(); b.lineCap = 'round';
      if (!bm.fire) {
        const k = 1 - bm.t / bm.max;
        b.strokeStyle = `rgba(255,50,90,${0.12 + 0.22 * k})`; b.lineWidth = Math.max(1, bm.w * (0.2 + 0.8 * k)); line();
        b.strokeStyle = `rgba(255,130,150,${0.45 + 0.4 * Math.abs(Math.sin(this.time * (14 + 20 * k)))})`; b.lineWidth = 1; line();
      } else {
        const a = bm.t / bm.max;
        b.globalCompositeOperation = 'lighter';
        b.strokeStyle = `rgba(255,70,110,${0.55 * a})`; b.lineWidth = bm.w * (1 + 0.3 * (1 - a)); line();
        b.strokeStyle = `rgba(255,190,210,${0.8 * a})`; b.lineWidth = Math.max(2, bm.w * 0.55); line();
        b.strokeStyle = `rgba(255,255,255,${a})`; b.lineWidth = Math.max(1, bm.w * 0.2); line();
        b.globalCompositeOperation = 'source-over';
      }
      b.restore();
    }
    drawEnemyMarks(b, e, def, x, y) {
      if (e.elite && !def.boss) { b.fillStyle = `rgba(255,212,59,${0.5 + 0.4 * Math.sin(this.time * 6)})`; b.fillRect(x - 1, y - (e.type === 'brute' ? 26 : 22), 2, 2); }
      if (e.slow) { b.fillStyle = 'rgba(140,210,255,0.6)'; b.fillRect(x - 5, y - 2, 10, 1); }
      if (e.stun) { for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; b.fillStyle = '#ffe066'; b.fillRect(Math.round(x + Math.cos(a) * 6), Math.round(y - 20 + Math.sin(a) * 2), 1, 1); } }
      if (e.tele && !def.boss) { b.fillStyle = '#ff4d6d'; b.fillRect(x - 1, y - 26, 2, 4); b.fillRect(x - 1, y - 21, 2, 1); }
      if (!def.boss && e.hpPct < 100) { const hw = 12; b.fillStyle = 'rgba(0,0,0,0.6)'; b.fillRect(x - hw / 2 - 1, y + 3, hw + 2, 3); b.fillStyle = e.elite ? '#ffd43b' : '#ff5a6e'; b.fillRect(x - hw / 2, y + 4, Math.max(1, Math.round(hw * e.hpPct / 100)), 1); }
    }
    drawEye(b, e, x, y, white) {
      const fy = y - 22 + Math.round(Math.sin(this.time * 2) * 2);
      // tentacles
      b.lineWidth = 3; b.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const base = (k / 5 - 0.5) * 24;
        b.strokeStyle = k % 2 ? '#3a1630' : '#5c2149';
        b.beginPath(); b.moveTo(x + base * 0.6, fy + 10);
        for (let s = 1; s <= 5; s++) { const t = s / 5; b.lineTo(x + base + Math.sin(this.time * 3 + k + s * 0.9) * 4 * t, fy + 10 + t * 20); }
        b.stroke();
      }
      b.lineCap = 'butt';
      const img = white ? HD.sprite('abyssEye', { white }) : HD.sprite('abyssEye');
      b.drawImage(img, x - 18, fy - 18);
      if (!white) {
        const px = x + Math.round(Math.cos(e.dir) * 4), py = fy + 1 + Math.round(Math.sin(e.dir) * 3);
        const rage = e.hpPct < 50;
        b.fillStyle = rage ? '#ff2d55' : '#b3122e'; b.beginPath(); b.arc(px, py, 4.5, 0, TAU); b.fill();
        b.fillStyle = '#0d070a'; b.beginPath(); b.ellipse(px, py, 1.6, rage ? 4 : 3, 0, 0, TAU); b.fill();
        b.fillStyle = '#fff'; b.fillRect(px - 3, py - 3, 1, 1);
      }
    }

    drawPick(b, q) {
      const x = Math.round(q.x), y = Math.round(q.y);
      const bob = Math.round(Math.sin(this.time * 4 + q.id) * 1.5);
      if (q.k === 'gem' || q.k === 'gem2' || q.k === 'gem3') { const s = HD.sprite('gem', { col: HD.GEM_COL[q.k] }); b.drawImage(s, x - 2, y - 8 + bob); if (Math.floor(this.time * 3 + q.id) % 5 === 0) { b.fillStyle = '#fff'; b.fillRect(x, y - 7 + bob, 1, 1); } }
      else if (q.k === 'coin') { const s = HD.sprite('coin'); const sq = Math.abs(Math.sin(this.time * 5 + q.id)); const w = Math.max(1, Math.round(6 * sq)); b.drawImage(s, x - (w >> 1), y - 7 + bob, w, 6); }
      else if (q.k === 'potion') { b.drawImage(HD.sprite('potion'), x - 3, y - 10 + bob); }
      else if (q.k === 'chest') { b.drawImage(HD.sprite('chest'), x - 6, y - 9); if (Math.random() < 0.06) this.parts.push({ x: x - 5 + Math.random() * 10, y, z: 8, vx: 0, vy: 0, vz: 20, life: 0.6, max: 0.6, col: '#ffd43b', sz: 1 }); }
      else if (q.k === 'chestOpen') { b.drawImage(HD.sprite('chestOpen'), x - 6, y - 9); }
      else if (q.k === 'relic') {
        const t = q.t; const yy = y - 12 + Math.round(Math.sin(this.time * 3 + q.id) * 2);
        b.fillStyle = `rgba(226,182,255,${0.25 + 0.15 * Math.sin(this.time * 5)})`; b.beginPath(); b.arc(x, yy + 6, 9, 0, TAU); b.fill();
        b.drawImage(HD.sprite('relic', { id: q.rel }), x - 6, yy);
        if (Math.random() < 0.15) this.parts.push({ x: x - 5 + Math.random() * 10, y, z: 4, vx: 0, vy: 0, vz: 30, life: 0.7, max: 0.7, col: '#e2b6ff', sz: 1 });
        void t;
      } else if (q.k === 'item' && q.item) {
        const it = q.item, col = HD.RARITY[it.r || 0].col, yy = y - 13 + Math.round(Math.sin(this.time * 3 + q.id) * 2);
        if ((it.r || 0) >= 1) { const g = b.createLinearGradient(0, y - 46, 0, y); g.addColorStop(0, hexA(col, 0)); g.addColorStop(1, hexA(col, 0.18 + 0.08 * it.r)); b.fillStyle = g; b.fillRect(x - 2, y - 46, 4, 46); }
        b.fillStyle = hexA(col, 0.22 + 0.12 * Math.sin(this.time * 5)); b.beginPath(); b.arc(x, yy + 4, 8, 0, TAU); b.fill();
        b.drawImage(HD.itemIcon(it.k, 1), x - 4, yy);
        if (q.owner >= 0) { const op = this.world.players.get(q.owner); if (op) { b.fillStyle = HD.PCOLORS[op.color % 4].c; b.fillRect(x - 2, y + 1, 5, 1); } }
        if (Math.random() < 0.05 + 0.05 * (it.r || 0)) this.parts.push({ x: x - 5 + Math.random() * 10, y, z: 6, vx: 0, vy: 0, vz: 25, life: 0.7, max: 0.7, col, sz: 1 });
      } else if (q.k === 'shop') {
        const img = HD.sprite('merchant'); b.drawImage(img, x - (img.width >> 1), y - img.height + 2);
        b.drawImage(HD.sprite('coin'), x - 3, y - img.height - 6 + bob);
      } else if (q.k === 'fount') {
        b.fillStyle = '#17121c'; b.beginPath(); b.ellipse(x, y - 3, 10, 6, 0, 0, TAU); b.fill();
        b.fillStyle = '#6c7487'; b.beginPath(); b.ellipse(x, y - 4, 9, 5, 0, 0, TAU); b.fill();
        b.fillStyle = q.used ? '#2f3242' : '#3fa7f5'; b.beginPath(); b.ellipse(x, y - 5, 7, 3.5, 0, 0, TAU); b.fill();
        b.fillStyle = '#8a93a6'; b.fillRect(x - 1, y - 14, 3, 9); b.fillStyle = '#b3bccb'; b.fillRect(x - 3, y - 15, 7, 2);
        if (!q.used) { b.fillStyle = '#c5ecff'; const s = Math.floor(this.time * 6) % 3; b.fillRect(x - 2 + s, y - 7, 1, 1); b.fillRect(x + 2 - s, y - 6, 1, 1); if (Math.random() < 0.25) this.parts.push({ x: x + (Math.random() * 4 - 2), y: y - 4, z: 10, vx: (Math.random() - 0.5) * 20, vy: 0, vz: 30, life: 0.5, max: 0.5, col: '#9be7ff', sz: 1 }); }
      }
    }

    drawProj(b, p) {
      const x = p.x, y = p.y - 6, k = HD.PROJ[p.k][0];
      const ang = Math.atan2(p.vy, p.vx);
      if (k === 'arrow' || k === 'earrow') {
        b.save(); b.translate(Math.round(x), Math.round(y)); b.rotate(ang);
        b.fillStyle = k === 'arrow' ? '#8a5a34' : '#a99f86'; b.fillRect(-6, -0.5, 8, 1);
        b.fillStyle = k === 'arrow' ? '#f4efe6' : '#ff6b6b'; b.fillRect(2, -1, 2, 2); b.fillRect(4, -0.5, 1, 1);
        b.fillStyle = k === 'arrow' ? PCOL(p) : '#4a3f5c'; b.fillRect(-7, -1.5, 2, 1); b.fillRect(-7, 0.5, 2, 1);
        b.restore();
      } else if (k === 'bone') {
        b.save(); b.translate(Math.round(x), Math.round(y)); b.rotate(p.age * 14);
        b.fillStyle = '#17121c'; b.fillRect(-5, -2, 10, 4); b.fillStyle = '#ece4cf'; b.fillRect(-4, -1, 8, 2); b.fillRect(-5, -2, 2, 2); b.fillRect(3, 0, 2, 2);
        b.restore();
      } else if (PROJ_DRAW[k]) {
        const col = HD.PROJ[p.k][2] || '#fff', r = HD.PROJ[p.k][1];
        b.save(); b.translate(Math.round(x), Math.round(y));
        PROJ_DRAW[k](b, p, col, r, ang, this.time);
        b.restore();
      } else {
        const col = HD.PROJ[p.k][2] || '#fff', r = HD.PROJ[p.k][1];
        // trail
        for (let i = 1; i <= 3; i++) { b.globalAlpha = 0.35 / i; b.fillStyle = col; const tx = x - p.vx * 0.012 * i, ty = y - p.vy * 0.012 * i; b.beginPath(); b.arc(tx, ty, r * (1 - i * 0.2), 0, TAU); b.fill(); }
        b.globalAlpha = 1;
        b.fillStyle = col; b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill();
        b.fillStyle = '#ffffff'; b.beginPath(); b.arc(x - r * 0.25, y - r * 0.25, Math.max(1, r * 0.45), 0, TAU); b.fill();
        if (k === 'big') { b.strokeStyle = 'rgba(255,90,122,0.6)'; b.beginPath(); b.arc(x, y, r + 2 + Math.sin(this.time * 20), 0, TAU); b.stroke(); }
      }
    }

    drawFx(b, f, w) {
      const k = 1 - f.life / f.max;
      if (f.k === 'slash') {
        const p = w.players.get(f.pid); const x = p ? p.x : f.x, y = p ? p.y - 6 : f.y;
        const a0 = f.aim - f.arc / 2, a1 = f.aim - f.arc / 2 + f.arc * Math.min(1, k * 1.6);
        b.save(); b.translate(x, y); b.scale(1, 0.8);
        b.globalCompositeOperation = 'lighter';
        b.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; b.lineWidth = 4; b.beginPath(); b.arc(0, 0, f.r * 0.85, a0, a1); b.stroke();
        b.strokeStyle = `rgba(255,220,120,${0.6 * (1 - k)})`; b.lineWidth = 2; b.beginPath(); b.arc(0, 0, f.r * 0.62, a0, a1); b.stroke();
        b.globalCompositeOperation = 'source-over'; b.restore();
      } else if (f.k === 'nova') {
        const r = f.r * (0.2 + 0.8 * Math.sqrt(k));
        b.strokeStyle = `rgba(165,243,255,${1 - k})`; b.lineWidth = 3; b.beginPath(); b.ellipse(f.x, f.y, r, r * 0.75, 0, 0, TAU); b.stroke();
        b.fillStyle = `rgba(165,243,255,${0.18 * (1 - k)})`; b.beginPath(); b.ellipse(f.x, f.y, r, r * 0.75, 0, 0, TAU); b.fill();
      } else if (f.k === 'boom') {
        const r = f.r * (0.3 + 0.9 * Math.sqrt(k));
        b.globalCompositeOperation = 'lighter';
        b.fillStyle = `rgba(255,170,80,${0.55 * (1 - k)})`; b.beginPath(); b.ellipse(f.x, f.y - 3, r, r * 0.8, 0, 0, TAU); b.fill();
        b.fillStyle = `rgba(255,250,210,${0.8 * (1 - k * 2)})`; b.beginPath(); b.ellipse(f.x, f.y - 3, r * 0.5, r * 0.4, 0, 0, TAU); b.fill();
        b.globalCompositeOperation = 'source-over';
      } else if (f.k === 'ring') {
        const r = f.r0 + (f.r1 - f.r0) * Math.sqrt(k);
        b.globalAlpha = 1 - k; b.strokeStyle = f.col; b.lineWidth = 1; b.beginPath(); b.ellipse(f.x, f.y, r, r * 0.75, 0, 0, TAU); b.stroke(); b.globalAlpha = 1;
      } else if (f.k === 'bolt') {
        const R = HD.rng(Math.floor(f.seed + this.time * 30));
        b.globalCompositeOperation = 'lighter';
        for (const [lw, col] of [[3, 'rgba(120,200,255,0.5)'], [1, 'rgba(240,250,255,1)']]) {
          b.strokeStyle = col; b.lineWidth = lw; b.beginPath(); b.moveTo(f.x1, f.y1);
          const n = 6; for (let i = 1; i < n; i++) { const t = i / n; b.lineTo(HD.lerp(f.x1, f.x2, t) + R.range(-5, 5), HD.lerp(f.y1, f.y2, t) + R.range(-5, 5)); }
          b.lineTo(f.x2, f.y2); b.stroke();
        }
        b.globalCompositeOperation = 'source-over';
      }
    }

    drawLighting(w, m, cl, ct, bw, bh) {
      const d = this.d, b = this.b;
      d.globalCompositeOperation = 'source-over';
      d.setTransform(1, 0, 0, 1, 0, 0);
      d.clearRect(0, 0, bw, bh);
      const darkA = w.demo ? 0.5 : this.biome.dark;
      d.fillStyle = `rgba(4,3,10,${darkA})`; d.fillRect(0, 0, bw, bh);
      d.globalCompositeOperation = 'destination-out';
      d.setTransform(1, 0, 0, 1, -cl, -ct);
      const hole = (x, y, r, a) => {
        if (x < cl - r || x > cl + bw + r || y < ct - r || y > ct + bh + r) return;
        const g = d.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.75})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const p of w.players.values()) hole(p.x, p.y - 6, this.focus.indexOf(p.id) >= 0 ? 110 : 80, p.downed ? 0.6 : 1);
      if (w.demo) hole(this.cam.x, this.cam.y, 160, 0.9);
      for (const tc of m.torches) { const fl = 0.9 + Math.sin(this.time * 11 + tc.tx) * 0.05 + Math.sin(this.time * 23 + tc.ty) * 0.04; hole(tc.tx * T + 8, tc.ty * T + T - 6, 76 * fl, 0.95); }
      { let nl = 0; for (const p of w.projs.values()) { const l = HD.PROJ[p.k][2]; if (l && p.k !== 4 && nl++ < 90) hole(p.x, p.y - 6, p.k === 5 ? 34 : 18, 0.6); } }
      for (const f of this.fxs) if (f.k === 'light') hole(f.x, f.y, f.r * (0.6 + 0.4 * (f.life / f.max)), f.life / f.max);
      for (const q of w.picks.values()) if (q.k === 'relic' || q.k === 'fount' || q.k === 'shop') hole(q.x, q.y - 6, q.k === 'shop' ? 46 : 30, 0.7); else if (q.k === 'item') hole(q.x, q.y - 8, 22 + 6 * ((q.item && q.item.r) || 0), 0.6);
      for (const h of w.hazards.values()) if (h.kind === 3) hole(h.x, h.y, h.r * 1.6, 0.6); else if (h.kind === 1) hole(h.x, h.y, h.r * 1.2, 0.3);
      if (w.stairsOpen) hole(m.stairs.tx * T + 8, m.stairs.ty * T + 8, 50, 0.85);
      for (const e of w.enemies.values()) if (e.type === 'abyssEye') hole(e.x, e.y - 22, 60, 0.7); else if (e.type === 'emberGolem') hole(e.x, e.y - 18, 70, 0.8); else if (e.type === 'wraithQueen') hole(e.x, e.y - 24, 46, 0.6); else if (BOSS_GLOW[e.type]) hole(e.x, e.y - 18 - (e.hop || 0), BOSS_GLOW[e.type], 0.75); else if (HD.ENEMIES[e.type].boss) hole(e.x, e.y - 14, 44, 0.55); else if (e.burn) hole(e.x, e.y - 6, 18, 0.6);
      if (this.cineLights) this.cineLights(hole, w);
      d.globalCompositeOperation = 'source-over';
      d.setTransform(1, 0, 0, 1, 0, 0);
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.drawImage(this.dark, 0, 0);
      // warm torch glow
      b.globalCompositeOperation = 'lighter';
      b.setTransform(1, 0, 0, 1, -cl, -ct);
      for (const tc of m.torches) {
        const x = tc.tx * T + 8, y = tc.ty * T + T - 6; if (x < cl - 60 || x > cl + bw + 60 || y < ct - 60 || y > ct + bh + 60) continue;
        const r = 40 + Math.sin(this.time * 13 + tc.tx) * 3;
        const g = b.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(this.biome.torch, 0.22)); g.addColorStop(1, hexA(this.biome.torch, 0));
        b.fillStyle = g; b.fillRect(x - r, y - r, r * 2, r * 2);
      }
      b.globalCompositeOperation = 'source-over';
      b.setTransform(1, 0, 0, 1, 0, 0);
    }

    /* ----- crisp overlay at screen resolution ----- */
    toScreen(x, y) { return [(x - this.cl) * this.zoom, (y - this.ct) * this.zoom]; }
    drawOverlay(ctx, w) {
      const z = this.zoom, u = Math.max(1, this.dpr);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      // names and small HP bars for players
      if (!w.demo) for (const p of w.players.values()) {
        const [sx, sy] = this.toScreen(p.x, p.y - 22);
        const pc = HD.PCOLORS[p.color % 4];
        ctx.font = `${Math.round(11 * u)}px ${FONT}`; ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.fillStyle = pc.c;
        const label = p.downed ? p.name + ' · 쓰러짐' : p.name;
        ctx.strokeText(label, sx, sy - 6 * u); ctx.fillText(label, sx, sy - 6 * u);
        if (!p.downed && p.maxHp) { const bwid = 26 * u, f = HD.clamp(p.hp / p.maxHp, 0, 1); ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(sx - bwid / 2 - u, sy + 2 * u, bwid + 2 * u, 4 * u); ctx.fillStyle = f > 0.5 ? '#69db7c' : f > 0.25 ? '#ffd43b' : '#ff5a6e'; ctx.fillRect(sx - bwid / 2, sy + 3 * u, bwid * f, 2 * u); }
      }
      // labels for loot and the merchant when one of your characters is close
      if (!w.demo) {
        const near = (q, d) => { for (const id of this.focus) { const p = w.players.get(id); if (p && HD.dist2(p.x, p.y, q.x, q.y) < d * d) return true; } return false; };
        ctx.font = `${Math.round(11 * u)}px ${FONT}`; ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        for (const q of w.picks.values()) {
          if (q.k === 'item' && q.item && near(q, 56)) {
            const [sx, sy] = this.toScreen(q.x, q.y - 22); const lab = HD.itemName(q.item);
            ctx.strokeText(lab, sx, sy); ctx.fillStyle = HD.itemColor(q.item); ctx.fillText(lab, sx, sy);
          } else if (q.k === 'shop' && near(q, 70)) {
            const [sx, sy] = this.toScreen(q.x, q.y - 40);
            const lab = near(q, 44) ? '상인 · 가방을 열면 물건을 살 수 있어요' : '상인';
            ctx.strokeText(lab, sx, sy); ctx.fillStyle = '#ffd43b'; ctx.fillText(lab, sx, sy);
          }
        }
      }
      // floating numbers and words
      for (const t of this.texts) {
        const [sx, sy] = this.toScreen(t.x, t.y);
        const a = Math.min(1, t.life / t.max * 2.2); const pop = t.crit ? 1 + Math.max(0, (t.life - t.max + 0.12) / 0.12) * 0.6 : 1;
        ctx.globalAlpha = a; ctx.font = `${Math.round((9 + z * 2.8) * t.size * pop)}px ${FONT}`;
        ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(10,6,14,0.9)'; ctx.strokeText(t.s, sx, sy); ctx.fillStyle = t.col; ctx.fillText(t.s, sx, sy);
      }
      ctx.globalAlpha = 1;
      // banner
      if (this.banner) {
        const bn = this.banner, f = bn.life / bn.max, a = Math.min(1, (1 - f) * 6, f * 3);
        const cx = this.cv.width / 2, cy = this.cv.height * (this.cv.height / u < 500 ? 0.66 : 0.28);
        ctx.globalAlpha = a;
        const g = ctx.createLinearGradient(0, cy - 50 * u, 0, cy + 50 * u); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, cy - 50 * u, this.cv.width, 100 * u);
        ctx.font = `${Math.round(40 * u)}px ${FONT}`; ctx.lineWidth = 6 * u; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(bn.a, cx, cy - 8 * u); ctx.fillStyle = '#f4efe6'; ctx.fillText(bn.a, cx, cy - 8 * u);
        if (bn.b) { ctx.font = `${Math.round(18 * u)}px ${FONT}`; ctx.lineWidth = 4 * u; ctx.strokeText(bn.b, cx, cy + 26 * u); ctx.fillStyle = '#c9b8e8'; ctx.fillText(bn.b, cx, cy + 26 * u); }
        ctx.globalAlpha = 1;
      }
      // minimap
      if (this.showMini && !w.demo && this.miniC && !this.cineK) this.drawMinimap(ctx, w, u);
      if (this.cineOverlay) this.cineOverlay(ctx, w, u);
    }
    drawMinimap(ctx, w, u) {
      const small = this.cv.height / u < 500 || this.cv.width / u < 600;
      const m = w.map, s = (small ? 1.2 : 1.6) * u, size = Math.round((small ? 84 : 128) * u), pad = Math.round(10 * u);
      const x0 = this.cv.width - size - pad, y0 = Math.round(pad + 44 * u);
      // centre the minimap on the camera, cropping the 76x76 map
      const cx = this.cam.x / T, cy = this.cam.y / T, half = size / s / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, size, size); ctx.clip();
      ctx.fillStyle = 'rgba(8,6,14,0.72)'; ctx.fillRect(x0, y0, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.miniC, (cx - half) * 2, (cy - half) * 2, half * 4, half * 4, x0, y0, size, size);
      const P = (tx, ty) => [x0 + (tx - cx + half) * s, y0 + (ty - cy + half) * s];
      for (const r of m.rooms) {
        if (!m.seen[r.cy * m.W + r.cx]) continue;
        const [rx, ry] = P(r.cx + 0.5, r.cy + 0.5);
        if (r.type === 'boss') { ctx.fillStyle = '#ff4d6d'; ctx.fillRect(rx - 2 * u, ry - 2 * u, 4 * u, 4 * u); }
        if (r.type === 'treasure') { ctx.fillStyle = '#ffd43b'; ctx.fillRect(rx - 1.5 * u, ry - 1.5 * u, 3 * u, 3 * u); }
        if (r.type === 'shrine') { ctx.fillStyle = '#3fa7f5'; ctx.fillRect(rx - 1.5 * u, ry - 1.5 * u, 3 * u, 3 * u); }
        if (r.state === 1) { ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = u; const [ax, ay] = P(r.x, r.y); ctx.strokeRect(ax, ay, r.w * s, r.h * s); }
      }
      if (w.stairsOpen) { const [sx, sy] = P(m.stairs.tx + 0.5, m.stairs.ty + 0.5); ctx.fillStyle = Math.floor(this.time * 4) % 2 ? '#9be7ff' : '#ffffff'; ctx.fillRect(sx - 2.5 * u, sy - 2.5 * u, 5 * u, 5 * u); }
      for (const p of w.players.values()) { const [px, py] = P(p.x / T, p.y / T); ctx.fillStyle = '#000'; ctx.fillRect(px - 2.5 * u, py - 2.5 * u, 5 * u, 5 * u); ctx.fillStyle = HD.PCOLORS[p.color % 4].c; ctx.fillRect(px - 1.5 * u, py - 1.5 * u, 3 * u, 3 * u); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(200,190,230,0.35)'; ctx.lineWidth = u; ctx.strokeRect(x0 + 0.5, y0 + 0.5, size - 1, size - 1);
    }
  }
  /* projectile shapes for the newer bosses and weapons; drawn at the projectile's centre */
  const PROJ_DRAW = {
    pbolt(b, p, col, r, ang) { b.rotate(ang); b.fillStyle = '#6b4a2b'; b.fillRect(-5, -0.5, 7, 1); b.fillStyle = '#dee2e6'; b.fillRect(2, -1, 3, 2); b.fillRect(5, -0.5, 1, 1); b.fillStyle = '#f1f3f5'; b.fillRect(-6, -1.5, 2, 1); b.fillRect(-6, 0.5, 2, 1); },
    tomem(b, p, col, r, ang, t) { b.rotate(ang); b.fillStyle = 'rgba(201,167,255,0.3)'; b.beginPath(); b.arc(0, 0, 4.5, 0, TAU); b.fill(); b.fillStyle = col; b.beginPath(); b.moveTo(4, 0); b.lineTo(-3, -2.5); b.lineTo(-1.5, 0); b.lineTo(-3, 2.5); b.closePath(); b.fill(); b.fillStyle = '#fff'; b.fillRect(0, -0.5, 2, 1); },
    shuriken(b, p, col, r, ang, t) { b.rotate(p.age * 24); b.fillStyle = col; for (let i = 0; i < 4; i++) { b.rotate(Math.PI / 2); b.beginPath(); b.moveTo(0, -1.5); b.lineTo(r + 1.5, 0); b.lineTo(0, 1.5); b.fill(); } b.fillStyle = '#2b2f3d'; b.fillRect(-1, -1, 2, 2); },
    gear(b, p, col, r, ang, t) { b.rotate(p.age * 7); b.fillStyle = '#8a6a1f'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.fillRect(Math.cos(a) * r - 1, Math.sin(a) * r - 1, 2, 2); } b.fillStyle = col; b.beginPath(); b.arc(0, 0, r - 0.5, 0, TAU); b.fill(); b.fillStyle = '#8a6a1f'; b.beginPath(); b.arc(0, 0, 1.6, 0, TAU); b.fill(); b.fillStyle = '#fff3c4'; b.fillRect(-r + 1.5, -1, 1, 1); },
    ice(b, p, col, r, ang) { b.rotate(ang); b.fillStyle = 'rgba(165,243,255,0.3)'; b.fillRect(-9, -1, 5, 2); b.fillStyle = col; b.beginPath(); b.moveTo(r + 2, 0); b.lineTo(0, -2.2); b.lineTo(-r, 0); b.lineTo(0, 2.2); b.closePath(); b.fill(); b.fillStyle = '#ffffff'; b.fillRect(-1, -0.5, 4, 1); },
    crystal(b, p, col, r, ang, t) { b.rotate(p.age * 3); b.fillStyle = col; b.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, rr = i % 2 ? r * 0.7 : r + 1; if (i) b.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else b.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } b.closePath(); b.fill(); b.fillStyle = '#ffffff'; b.fillRect(-1.5, -1.5, 2, 1); b.fillStyle = 'rgba(120,70,190,0.6)'; b.fillRect(0, 1, 2, 1); },
    venom: drop, acid: drop, water: drop,
    crescent(b, p, col, r, ang) { b.rotate(ang); b.lineCap = 'round'; b.strokeStyle = 'rgba(255,59,92,0.35)'; b.lineWidth = 5; b.beginPath(); b.arc(-3, 0, r, -1.15, 1.15); b.stroke(); b.strokeStyle = col; b.lineWidth = 2.5; b.beginPath(); b.arc(-3, 0, r, -1.1, 1.1); b.stroke(); b.strokeStyle = '#ffe3e8'; b.lineWidth = 1; b.beginPath(); b.arc(-3, 0, r + 0.5, -0.7, 0.7); b.stroke(); },
    soul(b, p, col, r, ang, t) { b.rotate(ang); for (let i = 3; i >= 1; i--) { b.globalAlpha = 0.18 * (4 - i); b.fillStyle = col; b.beginPath(); b.arc(-i * 3, Math.sin(t * 14 + p.id + i) * 1.5, r - i * 0.7, 0, TAU); b.fill(); } b.globalAlpha = 1; b.fillStyle = col; b.beginPath(); b.arc(0, 0, r, 0, TAU); b.fill(); b.fillStyle = '#0d2a22'; b.fillRect(0, -1.5, 1, 1); b.fillRect(0, 0.5, 1, 1); },
    dfire(b, p, col, r, ang, t) { b.rotate(ang); for (let i = 5; i >= 1; i--) { b.globalAlpha = 0.12 * (6 - i); b.fillStyle = i > 2 ? '#d9480f' : col; b.beginPath(); b.arc(-i * 2.4, Math.sin(t * 25 + i + p.id) * 1, r * (1 - i * 0.12), 0, TAU); b.fill(); } b.globalAlpha = 1; b.fillStyle = col; b.beginPath(); b.arc(0, 0, r, 0, TAU); b.fill(); b.fillStyle = '#ffe066'; b.beginPath(); b.arc(0.8, 0, r * 0.55, 0, TAU); b.fill(); },
    spore(b, p, col, r, ang, t) { b.fillStyle = 'rgba(216,245,122,0.3)'; b.beginPath(); b.arc(0, 0, r + 1.5, 0, TAU); b.fill(); b.fillStyle = col; b.beginPath(); b.arc(0, 0, r, 0, TAU); b.fill(); b.fillStyle = '#7a8f2a'; for (let i = 0; i < 3; i++) { const a = t * 3 + p.id + i * 2.1; b.fillRect(Math.round(Math.cos(a) * (r - 1.5)), Math.round(Math.sin(a) * (r - 1.5)), 1, 1); } },
    spark(b, p, col, r, ang, t) { b.globalCompositeOperation = 'lighter'; b.fillStyle = 'rgba(155,231,255,0.35)'; b.beginPath(); b.arc(0, 0, r + 2, 0, TAU); b.fill(); b.strokeStyle = '#e7f9ff'; b.lineWidth = 1; for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; b.beginPath(); b.moveTo(0, 0); b.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3)); b.stroke(); } b.globalCompositeOperation = 'source-over'; b.fillStyle = '#ffffff'; b.beginPath(); b.arc(0, 0, r - 1.5, 0, TAU); b.fill(); },
    // the final boss: a violet orb with a white heart and a dark rim, so it reads on any floor
    void(b, p, col, r, ang, t) { const pl = 0.8 + 0.2 * Math.sin(t * 12 + p.id); b.fillStyle = 'rgba(123,44,191,0.4)'; b.beginPath(); b.arc(0, 0, r + 2.5 * pl, 0, TAU); b.fill(); b.fillStyle = '#240046'; b.beginPath(); b.arc(0, 0, r + 0.6, 0, TAU); b.fill(); b.fillStyle = col; b.beginPath(); b.arc(0, 0, r - 0.4, 0, TAU); b.fill(); b.fillStyle = '#ffffff'; b.beginPath(); b.arc(-0.4, -0.4, r * 0.42, 0, TAU); b.fill(); },
    vblade(b, p, col, r, ang, t) { b.rotate(ang); b.lineCap = 'round'; b.strokeStyle = 'rgba(157,78,221,0.45)'; b.lineWidth = 6; b.beginPath(); b.arc(-4, 0, r + 1, -1.2, 1.2); b.stroke(); b.strokeStyle = '#3c096c'; b.lineWidth = 3.5; b.beginPath(); b.arc(-4, 0, r, -1.1, 1.1); b.stroke(); b.strokeStyle = col; b.lineWidth = 1.6; b.beginPath(); b.arc(-4, 0, r, -1.0, 1.0); b.stroke(); b.fillStyle = '#ffffff'; b.fillRect(r - 4.5, -0.5, 1.5, 1); },
    time(b, p, col, r, ang, t) { b.strokeStyle = col; b.lineWidth = 1.2; b.beginPath(); b.arc(0, 0, r, 0, TAU); b.stroke(); b.fillStyle = 'rgba(255,233,168,0.25)'; b.beginPath(); b.arc(0, 0, r, 0, TAU); b.fill(); b.strokeStyle = '#fffbe6'; b.beginPath(); b.moveTo(0, 0); b.lineTo(Math.cos(t * 6) * (r - 1), Math.sin(t * 6) * (r - 1)); b.moveTo(0, 0); b.lineTo(Math.cos(t * 0.8) * (r - 2), Math.sin(t * 0.8) * (r - 2)); b.stroke(); },
  };
  function drop(b, p, col, r, ang, t) {
    b.rotate(ang);
    b.globalAlpha = 0.4; b.fillStyle = col; b.beginPath(); b.ellipse(-r, 0, r * 0.9, r * 0.45, 0, 0, TAU); b.fill(); b.globalAlpha = 1;
    b.fillStyle = col; b.beginPath(); b.ellipse(0, 0, r + 0.5, r - 0.8, 0, 0, TAU); b.fill();
    b.fillStyle = 'rgba(255,255,255,0.85)'; b.fillRect(0, -Math.round(r * 0.5), 2, 1);
    if (HD.PROJ[p.k][0] === 'acid' && Math.floor(t * 10 + p.id) % 3 === 0) { b.strokeStyle = 'rgba(220,255,140,0.8)'; b.beginPath(); b.arc(-r * 0.4, r * 0.2, 1.2, 0, TAU); b.stroke(); }
  }
  function PCOL() { return '#e8e0ff'; }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
  HD.Renderer = Renderer;
  HD.FONT = FONT;
})();
