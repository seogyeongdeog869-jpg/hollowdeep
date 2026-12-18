/* HOLLOWDEEP — the final boss, 공허왕 녹스 (Nox, the Void King), and the cutscenes around it. Runs on the host only.
   Design rules, in order:
   1. Brutally strong: a lot of health, three phases, hits that hurt, very little time to breathe in phase 3.
   2. Never cheap: every attack is shown on the floor before it lands, every attack leaves a way out,
      no bullets fly while a cutscene plays, and no single hit takes more than part of your health (D.fcap).
   3. Learnable: each phase plays its attacks in a fixed order, so the fight can be studied and beaten. */
'use strict';
(function () {
  const T = HD.T, P = HD.Sim.prototype, TAU = Math.PI * 2;
  HD.Sim.AI.voidKing = 'aiVoidKing';

  /* ---------- cutscenes ---------- */
  // 1 intro (boss rises, talks, name card), 2 and 3 phase changes, 4 death
  HD.CINE = { intro: 1, p2: 2, p3: 3, death: 4 };
  HD.CINE_LEN = [0, 9.4, 3.0, 3.4, 4.6];
  // lines are shown by the renderer at these times (seconds into the cutscene)
  HD.CINE_LINES = {
    1: [[2.9, 5.2, '…아홉 개의 문을 부수고 여기까지 왔구나.'], [5.3, 7.4, '좋다. 심연의 끝이 어떤 곳인지 똑똑히 보여 주지.']],
    2: [[0.5, 2.8, '제법이군. 이제부터는 봐주지 않는다.']],
    3: [[0.5, 3.2, '…이렇게 끝날 수는 없다. 다 함께 무너져라!']],
    4: [[0.9, 3.4, '…빛이… 보이는구나.']],
  };
  HD.PHASE_NAME = ['', '1페이즈', '2페이즈 · 처형자', '3페이즈 · 붕괴'];

  P.startCine = function (kind, e) {
    const k = HD.CINE[kind];
    this.cine = { k, t: 0, dur: HD.CINE_LEN[k], x: e.x, y: e.y, up: new Set(), ready: 0 };
    this.clearBossFire();
    if (k === 1) this.ev('sh', 4, -1);
  };
  /* wipe every enemy bullet, warning and floor hazard, so nobody gets hit by something left over from before a cutscene */
  P.clearBossFire = function () {
    for (const pr of this.projs) if (pr.team === 1 && !pr.dead) this.ev('x', pr.id, 1);
    this.projs = this.projs.filter(pr => pr.team !== 1);
    this.zones = this.zones.filter(z => z.team !== 1);
    this.beams = []; this.sched = []; this.hazards = [];
    this.ev('cl');
  };
  P.stepCine = function (dt) {
    const c = this.cine;
    c.t += dt;
    if (this.boss) { this.boss.flash = 0; this.boss.tele = 0; }   // no hit flash or warning blink frozen on him while the game stands still
    for (const p of this.players) { p.vx = p.vy = 0; p.kx = p.ky = 0; p.inv = Math.max(p.inv, 0.6); }
    // skipping the intro: every standing player presses dash once (dash does nothing else while a cutscene plays)
    for (const p of this.players) { if (p.input && p.input.dash) { if (c.k === 1 && c.t > 1.5) c.up.add(p.id); p.input.dash = false; } }
    if (c.k === 1 && c.t > 1.5 && c.t < c.dur - 1.6) {
      const al = this.alive();
      if (al.length && al.every(p => c.up.has(p.id))) c.t = c.dur - 1.6;
    }
    c.ready = c.up.size;
    // little beats inside the cutscenes
    if (c.k === 1 && !c.roar && c.t > 7.6) { c.roar = 1; this.ev('sh', 12, -1); this.ev('bs', HD.ENEMY_KEYS.indexOf('voidKing')); }
    if ((c.k === 2 || c.k === 3) && !c.roar && c.t > 0.3) { c.roar = 1; this.ev('sh', 10, -1); }
    if (c.t >= c.dur) {
      const k = c.k; this.cine = null;
      if (k === 4) { this.won = true; this.ev('win'); if (HD.BOSS_RUSH) this.giveBossCards(); }
      else if (this.boss) { const e = this.boss; e.st = 'idle'; e.t = k === 1 ? 0.6 : 0.8; e.tele = 0; this.ev('bn', HD.ENEMIES.voidKing.name, HD.PHASE_NAME[e.phase]); }
    }
  };

  /* ---------- the boss ---------- */
  const ORDER = {
    1: ['slash', 'rings', 'brand', 'spiral'],
    2: ['grid', 'slash', 'grasp', 'rings', 'brand'],
    3: ['sweep', 'slash', 'grid', 'grasp', 'meteor', 'rings'],
  };
  P.vkSpeed = function (e) { return e.sm * (e.phase === 3 ? 1.16 : e.phase === 2 ? 1.08 : 1); };
  P.vkRest = function (e) { return e.phase === 3 ? 0.7 : e.phase === 2 ? 0.85 : 1.05; };
  P.vkNext = function (e) {
    const list = ORDER[e.phase];
    e.st = list[e.seq % list.length]; e.seq++;
    e.k = 0; e.sub = 0; e.dur = 0; e.tele = 1; e.sa = this.R() * TAU;
    e.t = (e.st === 'sweep' || e.st === 'grid' ? 0.7 : 0.55) * this.zoneMul;
  };

  P.aiVoidKing = function (e, tg, dt, ang, dist) {
    if (e.seq === undefined) {
      e.seq = 0; e.enrageAt = e.enrageAt ? Math.round(e.enrageAt * 1.8) : 0;
      // friends can pick each other up, so in co-op the last fight hits harder and rests less
      const k = Math.min(3, this.players.length - 1); e.dmg *= 1 + 0.15 * k; e.rest *= 1 - 0.08 * k;
    }
    // phase changes play a short cutscene and wipe the floor
    if (e.phase === 1 && e.hp < e.maxHp * 0.66) { e.phase = 2; e.seq = 0; e.hop = 0; e.air = 0; this.startCine('p2', e); return; }
    if (e.phase === 2 && e.hp < e.maxHp * 0.33) { e.phase = 3; e.seq = 0; e.hop = 0; e.air = 0; this.startCine('p3', e); return; }
    const sp = this.vkSpeed(e), b = this.arenaBox();
    e.alt = e.phase >= 2 ? 1 : 0; // the renderer draws the sword out from phase 2 on

    if (e.st === 'idle') {
      e.tele = 0; e.hop = Math.sin(this.time * 2.2) * 2 + 4;
      this.keepAway(e, tg, 70, dt, e.spd * sp * 0.8);
      if (e.t <= 0) this.vkNext(e);

    } else if (e.st === 'slash') {
      /* 심판의 일격: a long red line shows the path, then he cuts along it and throws sword waves at the end */
      const n = e.phase === 3 ? 4 : 3;
      if (e.sub === 0) {
        if (!e.dur) {
          e.dur = 1;
          const [lx, ly] = this.lead(tg, 0.25), a = Math.atan2(ly - e.y, lx - e.x), [x2, y2] = this.lineEnd(e.x, e.y, a, 520);
          const wt = (e.phase === 3 ? 0.62 : 0.75);
          this.beam(e.x, e.y - 6, x2, y2 - 6, 22, wt, e.dmg * 1.25);
          e.ra = a; e.lx0 = e.x; e.ly0 = e.y; e.lx = x2 - Math.cos(a) * (e.r + 2); e.ly = y2 - Math.sin(a) * (e.r + 2);
          e.t = wt * this.zoneMul;
        }
        e.tele = 1;
        if (e.t <= 0) { e.sub = 1; e.tele = 0; e.lt = 0.16; this.ev('sn', 'charge', e.x | 0, e.y | 0); }
      } else {
        e.lt -= dt; const f = HD.clamp(1 - e.lt / 0.16, 0, 1);
        HD.moveCircle(this.map, e, HD.lerp(e.lx0, e.lx, f) - e.x, HD.lerp(e.ly0, e.ly, f) - e.y, e.r);
        if (e.lt <= 0) {
          this.ev('sh', 5, -1);
          const a = Math.atan2(tg.y - e.y, tg.x - e.x);
          this.fan(e, a, e.phase === 1 ? 3 : 5, 0.32, 28, 95 * sp, e.dmg * 0.55, 4);
          if (e.phase === 3) { // the cut leaves a row of slow orbs that drift away from the line on both sides
            const len = HD.dist(e.lx0, e.ly0, e.lx, e.ly), steps = Math.floor(len / 30), nx = -Math.sin(e.ra), ny = Math.cos(e.ra);
            const x0 = e.lx0, y0 = e.ly0, x1 = e.lx, y1 = e.ly;
            this.later(0.35, () => { for (let s = 1; s < steps; s++) { const x = HD.lerp(x0, x1, s / steps), y = HD.lerp(y0, y1, s / steps) - 6; this.shoot(27, x, y, Math.atan2(ny, nx), 42 * sp, 1, { noParry: 1, dmg: e.dmg * 0.5, life: 3 }); this.shoot(27, x, y, Math.atan2(-ny, -nx), 42 * sp, 1, { noParry: 1, dmg: e.dmg * 0.5, life: 3 }); } });
          }
          e.k++; e.sub = 0; e.dur = 0; e.t = 0.32 / sp;
          if (e.k >= n) this.toIdle(e, this.vkRest(e), sp);
        }
      }

    } else if (e.st === 'rings') {
      /* 공허의 고리: rings of orbs, each with two gaps. the next gap is always close to the last one, so you can walk the path */
      const n = e.phase === 3 ? 4 : 3;
      if (e.t <= 0) {
        e.tele = 0;
        if (e.k === 0) e.ga = Math.atan2(tg.y - e.y, tg.x - e.x) + this.R.range(-0.6, 0.6);
        else e.ga += this.R.chance(0.5) ? 0.75 : -0.75;
        const cnt = Math.min(44, this.N(e, 28)), gw = 0.34;
        for (let i = 0; i < cnt; i++) {
          const a = i * TAU / cnt;
          if (Math.abs(HD.angDiff(a, e.ga)) < gw || Math.abs(HD.angDiff(a, e.ga + Math.PI)) < gw) continue;
          this.shoot(27, e.x, e.y - 10, a, 68 * sp, 1, { noParry: 1, dmg: e.dmg * 0.55, life: 5 });
        }
        this.ev('sn', 'boom', e.x | 0, e.y | 0);
        e.k++; e.t = 0.85 / sp;
        if (e.k >= n) this.toIdle(e, this.vkRest(e), sp);
      }

    } else if (e.st === 'brand') {
      /* 낙인: a circle under every player, and when it bursts a cross of beams through it */
      const n = e.phase === 1 ? 2 : 3;
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) {
          const [x, y] = this.lead(p, 0.45), z = this.zone(x, y, 30, 1.0, e.dmg * 1.1, null), ox = z.x, oy = z.y;
          const diag = e.phase >= 2 && e.k % 2 === 1;
          this.later(z.t, () => { for (let i = 0; i < 4; i++) this.beamDir(ox, oy, (diag ? Math.PI / 4 : 0) + i * Math.PI / 2, 14, 0.7, e.dmg * 0.9); });
        }
        e.k++; e.t = 1.15 / sp;
        if (e.k >= n) this.toIdle(e, this.vkRest(e) + 0.4, sp);
      }

    } else if (e.st === 'spiral') {
      /* 검은 별: he floats to the middle and spins out slow arms of orbs */
      e.dur += dt;
      if (e.dur < 0.8) { e.tele = 1; HD.moveCircle(this.map, e, (b.cx - e.x) * dt * 3, (b.cy - 12 - e.y) * dt * 3, e.r); }
      else {
        e.tele = 0;
        if (e.t <= 0) {
          const arms = 3;
          for (let i = 0; i < arms; i++) this.shoot(27, e.x, e.y - 10, e.sa + i * TAU / arms, 72 * sp, 1, { noParry: 1, dmg: e.dmg * 0.5, life: 5 });
          e.sa += 0.26; e.t = 0.17 / (sp * Math.sqrt(e.dn));
        }
      }
      if (e.dur > 4.0) this.toIdle(e, this.vkRest(e), sp);

    } else if (e.st === 'grid') {
      /* 처형 격자: rows of beams, then columns. the gaps between them are always wide enough to stand in */
      if (e.t <= 0) {
        e.tele = 0;
        const gap = 52, off = this.R.range(0, gap);
        const both = e.phase === 3 && e.k === 1;
        if (e.k === 0 || both) for (let y = b.y0 + off; y < b.y1; y += gap) this.beam(b.x0 - 8, y, b.x1 + 8, y, 16, 1.05, e.dmg * 1.0);
        if (e.k === 1) for (let x = b.x0 + off; x < b.x1; x += both ? gap * 1.25 : gap) this.beam(x, b.y0 - 8, x, b.y1 + 8, 16, both ? 1.25 : 1.05, e.dmg * 1.0);
        e.k++; e.t = (both ? 1.5 : 1.2) * this.zoneMul;
        if (e.k >= 2) this.toIdle(e, this.vkRest(e) + 0.5, sp);
      }

    } else if (e.st === 'grasp') {
      /* 공허의 손아귀: a slow ring of orbs closes in on one player. there is always one gap to slip out of */
      const n = e.phase === 3 ? 2 : 1;
      if (e.t <= 0) {
        e.tele = 0;
        const R = 120, cnt = Math.min(40, this.N(e, 24)), ga = this.R() * TAU, spd = 58 * sp;
        for (let i = 0; i < cnt; i++) {
          const a = i * TAU / cnt; if (Math.abs(HD.angDiff(a, ga)) < 0.42) continue;
          this.shoot(27, tg.x + Math.cos(a) * R, tg.y - 4 + Math.sin(a) * R, a + Math.PI, spd, 1, { noParry: 1, dmg: e.dmg * 0.55, life: (R * 2) / spd });
        }
        this.ev('sn', 'echo', tg.x | 0, tg.y | 0);
        e.k++; e.t = 1.3 / sp;
        if (e.k >= n) this.toIdle(e, this.vkRest(e) + 0.3, sp);
      }

    } else if (e.st === 'sweep') {
      /* 종말의 시계바늘: from the middle, two hands of beams turn around him. each line is warned before it fires,
         so stepping over a line that just fired keeps you safe */
      if (e.sub === 0) {
        e.tele = 1; e.hop = 0;
        HD.moveCircle(this.map, e, (b.cx - e.x) * dt * 4, (b.cy - 12 - e.y) * dt * 4, e.r);
        if (e.t <= 0) { e.sub = 1; e.k = 0; e.sa = Math.atan2(tg.y - e.y, tg.x - e.x) + Math.PI / 2; e.sd = this.R.chance(0.5) ? 1 : -1; e.t = 0; this.ev('sh', 6, -1); }
      } else {
        e.tele = 0;
        if (e.t <= 0 && e.k < 13) {
          const a = e.sa + e.sd * e.k * (Math.PI / 12);
          this.beamDir(e.x, e.y - 8, a, 18, 0.95, e.dmg * 1.1);
          this.beamDir(e.x, e.y - 8, a + Math.PI, 18, 0.95, e.dmg * 1.1);
          e.k++; e.t = 0.17;
        }
        if (e.k >= 13 && e.t <= -1.2) this.toIdle(e, this.vkRest(e), sp);
      }

    } else if (e.st === 'meteor') {
      /* 붕괴: the ceiling falls in waves of marked circles; a few leave burning void on the floor for a while */
      if (e.t <= 0) {
        e.tele = 0;
        const cnt = 6 + this.players.length;
        for (let i = 0; i < cnt; i++) {
          const [x, y] = this.randSpot(24), z = this.zone(x, y, 26, 1.1, e.dmg * 1.15, null);
          if (i < 2) { const zx = z.x, zy = z.y; this.later(z.t, () => this.hazard(zx, zy, 20, 3.5, 3, e.dmg * 0.3)); }
        }
        { const [x, y] = this.lead(tg, 0.5); this.zone(x, y, 26, 1.1, e.dmg * 1.15, null); }
        e.k++; e.t = 0.9 / sp;
        if (e.k >= 3) this.toIdle(e, this.vkRest(e) + 0.4, sp);
      }
    }
  };
})();
