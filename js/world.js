/* HOLLOWDEEP — replicated world used for drawing (fed by snapshots from the host, or directly by the host itself) */
'use strict';
(function () {
  class World {
    constructor() {
      this.map = null; this.players = new Map(); this.enemies = new Map(); this.projs = new Map(); this.picks = new Map(); this.hazards = new Map(); this.beams = [];
      this.shop = null;
      this.meta = new Map(); this.order = [];
      this.g = [0, 1, 0, 0, 0, 0, 0, 0, 0]; this.boss = null; this.instant = false; this.rlKey = '';
      this.fx = []; // effect events for the renderer
      this.pred = null; // locally predicted player (online clients)
      this.time = 0;
    }
    setFloor(seed, floor, loop) {
      this.map = HD.genFloor(seed, floor, loop);
      this.floor = floor; this.loop = loop; this.seed = seed;
      this.enemies.clear(); this.projs.clear(); this.picks.clear(); this.hazards.clear(); this.beams = []; this.boss = null; this.rlKey = '';
      this.fx.push(['floor']);
      if (this.pred) this.pred.reset = true;
    }
    get xp() { return this.g[0]; } get level() { return this.g[1]; } get gold() { return this.g[2]; } get kills() { return this.g[3]; }
    get stairsOpen() { return !!this.g[4]; } get gather() { return this.g[5]; } get over() { return !!this.g[6]; } get won() { return !!this.g[7]; } get runTime() { return this.g[8]; }
    /* final-boss cutscene: null, or { k: kind, t: seconds in, x, y } */
    get cine() { return this.g[9] ? { k: this.g[9], t: this.g[10] / 10, x: this.g[11], y: this.g[12], ready: this.g[13] || 0 } : null; }

    applyMeta(m) {
      this.order = m.pl.map(p => p.id);
      for (const pm of m.pl) {
        pm.st = HD.computeStats(pm.cls, pm.ups, pm.relics, pm.extraHp, pm.eq);
        this.meta.set(pm.id, pm);
        const p = this.players.get(pm.id); if (p) Object.assign(p, { name: pm.name, cls: pm.cls, color: pm.color, maxHp: pm.st.maxHp, orbit: pm.st.orbit, wk: pm.eq && pm.eq.w ? pm.eq.w.k : null });
      }
      this.shop = m.shop || null; if (m.dk) this.dk = m.dk;
      for (const id of [...this.meta.keys()]) if (this.order.indexOf(id) < 0) { this.meta.delete(id); this.players.delete(id); }
      if (this.pred) { const pm = this.meta.get(this.pred.id); if (pm) this.pred.st = pm.st; }
    }

    applySnap(s) {
      const inst = this.instant;
      const seenP = new Set();
      for (const a of s.P) {
        const id = a[0]; seenP.add(id);
        let p = this.players.get(id);
        if (!p) { p = { id, x: a[1] / 10, y: a[2] / 10, walk: 0, hurt: 0 }; const pm = this.meta.get(id); if (pm) Object.assign(p, { name: pm.name, cls: pm.cls, color: pm.color, maxHp: pm.st.maxHp, orbit: pm.st.orbit, wk: pm.eq && pm.eq.w ? pm.eq.w.k : null }); this.players.set(id, p); }
        p.tx = a[1] / 10; p.ty = a[2] / 10; p.hp = a[3]; p.aim = a[4] / 100; const f = a[5];
        p.dashing = !!(f & 1); p.downed = !!(f & 2); p.inv = !!(f & 4); p.moving = !!(f & 8); p.charging = !!(f & 16); p.attacking = !!(f & 32); p.casting = !!(f & 64); p.slowed = !!(f & 128);
        p.dashCharges = a[6]; p.lastSeq = a[7]; p.skillT = a[8] / 10; p.revive = a[9] / 100; p.orbAng = a[10] / 100;
        if (inst || HD.dist2(p.x, p.y, p.tx, p.ty) > 80 * 80) { p.x = p.tx; p.y = p.ty; }
        if (this.pred && this.pred.id === id) this.reconcile(p);
      }
      for (const id of [...this.players.keys()]) if (!seenP.has(id)) this.players.delete(id);

      const seenE = new Set();
      for (const a of s.E) {
        const id = a[0]; seenE.add(id);
        let e = this.enemies.get(id);
        if (!e) { e = { id, type: HD.ENEMY_KEYS[a[1]], x: a[2] / 10, y: a[3] / 10, born: this.time, walk: Math.random() * 3 }; this.enemies.set(id, e); }
        e.tx = a[2] / 10; e.ty = a[3] / 10; e.hpPct = a[4]; const f = a[5];
        e.tele = !!(f & 1); e.elite = !!(f & 2); e.flash = !!(f & 4); e.burn = !!(f & 8); e.slow = !!(f & 16); e.stun = !!(f & 32); e.alt = !!(f & 64); e.rage = !!(f & 128);
        e.hop = a[6] / 10; e.dir = a[7] / 100;
        if (inst || HD.dist2(e.x, e.y, e.tx, e.ty) > 56 * 56) { e.x = e.tx; e.y = e.ty; } // snap on teleports
      }
      for (const id of [...this.enemies.keys()]) if (!seenE.has(id)) this.enemies.delete(id);

      const seenK = new Set();
      for (const a of s.K) {
        const id = a[0]; seenK.add(id);
        let k = this.picks.get(id);
        if (!k) { k = { id, x: a[2] / 10, y: a[3] / 10, t: 0 }; this.picks.set(id, k); }
        k.k = HD.PICK_KEYS[a[1]]; k.tx = a[2] / 10; k.ty = a[3] / 10;
        if (k.k === 'relic') k.rel = HD.RELIC_KEYS[a[4]]; else k.used = a[4];
        if (k.k === 'item') { k.item = a[5]; k.owner = a[6]; }
        if (inst) { k.x = k.tx; k.y = k.ty; }
      }
      for (const id of [...this.picks.keys()]) if (!seenK.has(id)) this.picks.delete(id);

      // floor hazards (webs, ice, poison, fire)
      const seenH = new Set();
      for (const a of (s.H || [])) {
        const id = a[0]; seenH.add(id);
        let h = this.hazards.get(id);
        if (!h) { h = { id, born: this.time }; this.hazards.set(id, h); }
        h.x = a[1]; h.y = a[2]; h.r = a[3]; h.kind = a[4]; h.t = a[5] / 10;
      }
      for (const id of [...this.hazards.keys()]) if (!seenH.has(id)) this.hazards.delete(id);

      // locked doors
      const key = s.rl.join(',');
      if (this.map && key !== this.rlKey) {
        this.rlKey = key; this.map.block.fill(0);
        for (const i of s.rl) { const r = this.map.rooms[i]; if (r) HD.setRoomLocked(this.map, r, true); }
      }
      this.g = s.g; this.boss = s.B;
      if (s.ev) this.applyEvents(s.ev);
    }

    applyEvents(evs) {
      for (const e of evs) {
        if (e[0] === 'p') this.projs.set(e[1], { id: e[1], k: e[2], x: e[3] / 10, y: e[4] / 10, vx: e[5] / 10, vy: e[6] / 10, life: e[7] / 100, team: e[8], acc: (e[9] || 0) / 100, age: 0 });
        else if (e[0] === 'x') { const p = this.projs.get(e[1]); if (p) { if (e[2]) this.fx.push(['spark', p.x, p.y, p.k]); this.projs.delete(e[1]); } }
        else {
          if (e[0] === 'bw') this.beams.push({ x1: e[1], y1: e[2], x2: e[3], y2: e[4], w: e[5], t: e[6] / 100, max: e[6] / 100, fire: 0 });
          else if (e[0] === 'cl') this.beams = [];
          else if (e[0] === 'bf') this.beams.push({ x1: e[1], y1: e[2], x2: e[3], y2: e[4], w: e[5], t: 0.22, max: 0.22, fire: 1 });
          this.fx.push(e);
        }
      }
    }

    /* ---- client side prediction of your own character ---- */
    initPred(id) { this.pred = { id, x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, aim: 0, dashT: 0, dashCd: 0, dashCharges: 1, dashRe: 0, dashDx: 1, dashDy: 0, chargeT: 0, st: null, hist: [], cx: 0, cy: 0, reset: true }; }
    predictTick(inp, dt) {
      const pr = this.pred; if (!pr || !pr.st || !this.map) return;
      const sp = this.players.get(pr.id); if (!sp) return;
      if (pr.reset) { pr.x = sp.tx; pr.y = sp.ty; pr.hist = []; pr.reset = false; pr.cx = pr.cy = 0; }
      pr.aim = inp.a;
      if (sp.downed || sp.charging) { pr.x = HD.lerp(pr.x, sp.tx, 0.35); pr.y = HD.lerp(pr.y, sp.ty, 0.35); pr.hist = []; pr.dashT = 0; pr.downed = sp.downed; inp.dash = false; return; }
      pr.downed = false; pr.slowT = sp.slowed ? 0.1 : 0;
      const used = !!inp.dash;
      HD.stepMove(pr, inp, dt, this.map);
      pr.hist.push({ seq: inp.seq, x: pr.x, y: pr.y, dash: used });
      if (pr.hist.length > 120) pr.hist.shift();
      // spread pending correction over a few frames
      const cx = pr.cx * 0.2, cy = pr.cy * 0.2; pr.cx -= cx; pr.cy -= cy;
      const ox = pr.x, oy = pr.y; HD.moveCircle(this.map, pr, cx, cy, 5); if (pr.x === ox && pr.y === oy && (Math.abs(cx) + Math.abs(cy) > 0.5)) { pr.x += cx; pr.y += cy; }
    }
    reconcile(sp) {
      const pr = this.pred; if (!pr || pr.reset) return;
      const i = pr.hist.findIndex(h => h.seq === sp.lastSeq);
      if (i < 0) return;
      const h = pr.hist[i];
      const ex = sp.tx - h.x, ey = sp.ty - h.y;
      pr.hist.splice(0, i + 1);
      for (const k of pr.hist) { k.x += ex; k.y += ey; }
      if (ex * ex + ey * ey > 40 * 40) { pr.x += ex; pr.y += ey; pr.cx = pr.cy = 0; }
      else if (ex * ex + ey * ey > 0.25) { pr.cx += ex; pr.cy += ey; }
      if (!pr.hist.some(k => k.dash)) pr.dashCharges = sp.dashCharges;
    }

    update(dt) {
      this.time += dt;
      const k = this.instant ? 1 : 1 - Math.pow(0.00002, dt);
      for (const p of this.players.values()) {
        if (this.pred && p.id === this.pred.id && this.pred.st && !this.pred.reset) { p.x = this.pred.x; p.y = this.pred.y; p.aim = this.pred.aim; }
        else if (p.tx !== undefined) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
        if (p.moving || p.dashing) p.walk += dt * 9;
      }
      for (const e of this.enemies.values()) { e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.walk += dt * 7; }
      for (const q of this.picks.values()) { q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; q.t += dt; }
      for (const b of this.beams) b.t -= dt; if (this.beams.length) this.beams = this.beams.filter(b => b.t > 0);
      for (const h of this.hazards.values()) h.t = Math.max(0, h.t - dt);
      for (const p of this.projs.values()) {
        if (p.acc) { const f = 1 + p.acc * dt; p.vx *= f; p.vy *= f; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.age += dt;
        if (p.life <= 0) { this.projs.delete(p.id); continue; }
        if (this.map && HD.solid(this.map, Math.floor(p.x / HD.T), Math.floor((p.y + 4) / HD.T))) { this.fx.push(['spark', p.x, p.y, p.k]); this.projs.delete(p.id); }
      }
    }
  }
  HD.World = World;
})();
