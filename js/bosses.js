/* HOLLOWDEEP — the fourteen newer bosses (runs on the host only). Each has its own patterns, never a recolour.
   Shared rules: sp = speed (grows in phase 2), N() thins bullets for early bosses, toIdle() rests longer early on. */
'use strict';
(function () {
  const T = HD.T, P = HD.Sim.prototype, TAU = Math.PI * 2;
  Object.assign(HD.Sim.AI, {
    sporeLord: 'aiSpore', stoneTurtle: 'aiTurtle', batQueen: 'aiBat', spiderQueen: 'aiSpider', frostWitch: 'aiFrost',
    clockKnight: 'aiClock', swampHydra: 'aiHydra', shadowAssassin: 'aiAssassin', stormSpirit: 'aiStorm', bloodKnight: 'aiBlood',
    crystalGiant: 'aiCrystal', lichKing: 'aiLich', abyssDragon: 'aiDragon', chronomancer: 'aiChrono',
  });

  /* ---------- small helpers ---------- */
  P.spd = function (e, p2) { return (p2 ? e.p2m : 1) * e.sm; };
  P.randSpot = function (pad) { const b = this.arenaBox(); for (let i = 0; i < 30; i++) { const x = this.R.range(b.x0 + pad, b.x1 - pad), y = this.R.range(b.y0 + pad, b.y1 - pad); if (this.inArena(x, y)) return [x, y]; } return [b.cx, b.cy]; };
  P.keepAway = function (e, tg, want, dt, spd) { // hover at a distance and circle around
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x), dist = HD.dist(tg.x, tg.y, e.x, e.y);
    let mx = 0, my = 0;
    if (dist < want - 20) { mx = -Math.cos(ang); my = -Math.sin(ang); } else if (dist > want + 30) { mx = Math.cos(ang); my = Math.sin(ang); }
    const side = Math.sin(this.time * 0.6 + e.id) > 0 ? 0.8 : -0.8; mx += -Math.sin(ang) * side; my += Math.cos(ang) * side;
    HD.moveCircle(this.map, e, mx * spd * dt, my * spd * dt, e.r);
  };
  P.warnLine = function (x1, y1, x2, y2, w, t) { this.ev('bw', x1 | 0, y1 | 0, x2 | 0, y2 | 0, w | 0, Math.round(t * 100)); };
  P.lineEnd = function (x, y, ang, max) { const c = Math.cos(ang), s = Math.sin(ang); let d = 8; while (d < (max || 600) && this.inArena(x + c * d, y + s * d)) d += 6; return [x + c * (d - 6), y + s * (d - 6)]; };
  P.leapTo = function (e, x, y, t) { e.lx0 = e.x; e.ly0 = e.y; e.lx = x; e.ly = y; e.dur = t; e.lt = t; e.air = 1; };
  P.leapStep = function (e, dt, height) { // returns true on landing
    e.lt -= dt; const f = HD.clamp(1 - e.lt / e.dur, 0, 1);
    e.hop = Math.sin(f * Math.PI) * (height || 40);
    HD.moveCircle(this.map, e, HD.lerp(e.lx0, e.lx, f) - e.x, HD.lerp(e.ly0, e.ly, f) - e.y, e.r);
    if (e.lt <= 0) { e.hop = 0; e.air = 0; this.ev('sh', 6, -1); return true; }
    return false;
  };
  P.inward = function (x, y, r, n, kind, spd, dmg, o) { // bullets on a circle, flying toward its centre
    for (let i = 0; i < n; i++) { const a = o + i * TAU / n; this.shoot(kind, x + Math.cos(a) * r, y + Math.sin(a) * r, a + Math.PI, spd, 1, { dmg, life: (r * 2) / spd + 0.4 }); }
  };

  /* 2 — spore lord: drifting spore rings, mushroom fields, a slow spiral and poison puddles */
  P.aiSpore = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '포자 군주가 독을 뿜기 시작했어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      e.hop = Math.abs(Math.sin(this.time * 4)) * 2; this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['puff', 'field', 'spiral', 'hop', 'poison'] : ['puff', 'field', 'spiral', 'hop'], 0.5);
    } else if (e.st === 'puff') {
      if (e.t <= 0) { e.tele = 0; this.ring(e, this.N(e, 14), e.k * 0.22, 12, (55 + e.k * 8) * sp, e.dmg * 0.55); this.ev('sn', 'boom', e.x | 0, e.y | 0); e.k++; e.t = 0.6 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'field') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const [x, y] = this.lead(p, 0.5); this.zone(x, y, 26, 1.2, e.dmg, { n: this.N(e, 6), kind: 12, spd: 65 * sp, dmg: e.dmg * 0.5 }); }
        for (let i = 0; i < this.N(e, 4); i++) { const [x, y] = this.randSpot(20); this.zone(x, y, 24, 1.35, e.dmg, { n: this.N(e, 6), kind: 12, spd: 60 * sp, dmg: e.dmg * 0.5 }); }
        e.k++; e.t = 0.9 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'spiral') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { const arms = p2 ? 3 : 2; for (let i = 0; i < arms; i++) this.shoot(12, e.x, e.y - 10, e.sa + i * TAU / arms, 85 * sp, 1, { dmg: e.dmg * 0.5, life: 4 }); e.sa += 0.21; e.t = 0.11 / (sp * e.dn); }
      if (e.dur > 3.0) this.toIdle(e, 1.0, sp);
    } else if (e.st === 'hop') {
      if (e.sub === 0) { if (e.t <= 0) { e.tele = 0; const [x, y] = this.lead(tg, 0.4); const z = this.zone(x, y, 30, 0.8, e.dmg * 1.2, p2 ? { n: this.N(e, 8), kind: 12, spd: 75 * sp, dmg: e.dmg * 0.5 } : null); this.leapTo(e, z.x, z.y, z.t); e.sub = 1; } }
      else if (this.leapStep(e, dt, 34)) { e.sub = 0; e.k++; e.t = 0.25 / sp; if (e.k >= (p2 ? 3 : 2)) this.toIdle(e, 0.9, sp); }
    } else if (e.st === 'poison') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const [x, y] = this.lead(p, 0.6); const z = this.zone(x, y, 22, 0.9, e.dmg * 0.8, null); this.later(z.t, () => this.hazard(z.x, z.y, 22, 4.5, 2, e.dmg * 0.35)); }
        e.k++; e.t = 0.5 / sp; if (e.k >= 4) this.toIdle(e, 1.0, sp);
      }
    }
  };

  /* 4 — stone turtle: rolls in its shell along a warned line and bounces off walls, quake lines, rock fans */
  P.aiTurtle = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '바위 거북의 등껍질이 갈라졌어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      e.alt = 0; this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['roll', 'quake', 'rocks', 'boulder', 'roll'] : ['roll', 'quake', 'rocks'], 0.55);
    } else if (e.st === 'roll') {
      if (e.sub === 0) { // aim, show the path
        e.alt = 1; e.tele = 1;
        if (e.k === 0 && e.dur === 0) { e.dur = 1; e.ra = ang; const [x2, y2] = this.lineEnd(e.x, e.y, ang); this.warnLine(e.x, e.y, x2, y2, e.r * 2, e.t); }
        if (e.t <= 0) { e.sub = 1; e.tele = 0; e.rt = 1.6; }
      } else {
        const hit = HD.moveCircle(this.map, e, Math.cos(e.ra) * 230 * sp * dt, Math.sin(e.ra) * 230 * sp * dt, e.r);
        e.rt -= dt;
        if (hit || e.rt <= 0) {
          if (hit) { this.ring(e, this.N(e, 12), this.R() * TAU, 9, 85 * sp, e.dmg * 0.55); this.ev('sh', 6, -1); this.ev('bm', e.x | 0, e.y | 0, 24); }
          e.k++;
          if (e.k > (p2 ? 3 : 2)) { e.alt = 0; e.stun = 0.4; this.toIdle(e, 1.0, sp); return; }
          const na = Math.atan2(tg.y - e.y, tg.x - e.x); e.ra = na; e.sub = 0; e.t = 0.45 * this.zoneMul / Math.sqrt(sp);
          const [x2, y2] = this.lineEnd(e.x, e.y, na); this.warnLine(e.x, e.y, x2, y2, e.r * 2, e.t);
        }
      }
    } else if (e.st === 'quake') {
      if (e.t <= 0) {
        e.tele = 0; this.ev('sh', 5, -1);
        const arms = p2 ? 5 : 3;
        for (let a = 0; a < arms; a++) {
          const aa = ang + (a - (arms - 1) / 2) * 0.55;
          for (let s = 1; s <= 11; s++) { const x = e.x + Math.cos(aa) * s * 22, y = e.y + Math.sin(aa) * s * 22; if (!this.inArena(x, y)) break; this.zone(x, y, 13, 0.6 + s * 0.06, e.dmg, null); }
        }
        e.k++; e.t = 1.0 / sp; if (e.k >= 2) this.toIdle(e, 0.9, sp);
      }
    } else if (e.st === 'rocks') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), this.N(e, 7), 0.18, 9, 120 * sp, e.dmg * 0.55); e.k++; e.t = 0.5 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'boulder') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const [x, y] = this.lead(p, 0.7); this.zone(x, y, 30, 1.2, e.dmg * 1.3, { n: this.N(e, 6), kind: 9, spd: 80 * sp, dmg: e.dmg * 0.5 }); }
        { const [x, y] = this.randSpot(24); this.zone(x, y, 30, 1.2, e.dmg * 1.3, { n: this.N(e, 6), kind: 9, spd: 80 * sp, dmg: e.dmg * 0.5 }); }
        e.k++; e.t = 0.45 / sp; if (e.k >= 5) this.toIdle(e, 1.0, sp);
      }
    }
  };

  /* 5 — bat queen: swoops along a warned strip, screech rings with a gap, bat fans */
  P.aiBat = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '박쥐 여왕이 미친 듯이 날뛰어요'), sp = this.spd(e, p2);
    if (e.st !== 'dive') e.hop = 9 + Math.sin(this.time * 5) * 3;
    if (e.st === 'idle') {
      e.alt = 0; this.keepAway(e, tg, 95, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['dive', 'screech', 'swarm', 'echo', 'dive'] : ['dive', 'screech', 'swarm'], 0.45);
    } else if (e.st === 'dive') {
      if (e.sub === 0) {
        e.tele = 1; e.hop = HD.lerp(e.hop, 30, Math.min(1, dt * 6));
        if (e.t <= 0) {
          e.tele = 0;
          const [lx, ly] = this.lead(tg, 0.3), a = Math.atan2(ly - e.y, lx - e.x), [ex, ey] = this.lineEnd(e.x, e.y, a, HD.dist(e.x, e.y, lx, ly) + 90);
          const len = HD.dist(e.x, e.y, ex, ey), steps = Math.max(2, Math.floor(len / 26));
          let last = 0.8;
          for (let s = 1; s <= steps; s++) { const f = s / steps; last = this.zone(HD.lerp(e.x, ex, f), HD.lerp(e.y, ey, f), 17, 0.75 + f * 0.25, e.dmg * 1.1, null).t; }
          this.leapTo(e, ex, ey, last); e.alt = 1; e.sub = 1;
        }
      } else {
        e.lt -= dt; const f = HD.clamp(1 - e.lt / e.dur, 0, 1), g = f < 0.6 ? 0 : (f - 0.6) / 0.4;
        e.hop = 30 * (1 - g) + 6;
        HD.moveCircle(this.map, e, HD.lerp(e.lx0, e.lx, g) - e.x, HD.lerp(e.ly0, e.ly, g) - e.y, e.r);
        if (e.lt <= 0) { e.air = 0; e.alt = 0; this.ring(e, this.N(e, 8), this.R() * TAU, 3, 80 * sp, e.dmg * 0.5); e.sub = 0; e.k++; e.t = 0.35 / sp; if (e.k >= (p2 ? 3 : 2)) this.toIdle(e, 1.0, sp); }
      }
    } else if (e.st === 'screech') {
      if (e.t <= 0) {
        e.tele = 0; const n = this.N(e, 26), gap = Math.atan2(tg.y - e.y, tg.x - e.x) + this.R.range(-1.2, 1.2), gw = 0.55;
        for (let i = 0; i < n; i++) { const a = i * TAU / n; if (Math.abs(HD.angDiff(a, gap)) < gw) continue; this.shoot(3, e.x, e.y - 10, a, (62 + e.k * 10) * sp, 1, { dmg: e.dmg * 0.5, life: 4 }); }
        this.ev('sn', 'boom', e.x | 0, e.y | 0); e.k++; e.t = 0.7 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'swarm') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(e.k * 1.7) * 0.25, this.N(e, 5), 0.22, 3, 125 * sp, e.dmg * 0.5); e.k++; e.t = 0.32 / sp; if (e.k >= 5) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'echo') {
      if (e.t <= 0) { e.tele = 0; const b = this.arenaBox(), pts = [[b.x0 + 20, b.y0 + 20], [b.x1 - 20, b.y0 + 20], [b.x1 - 20, b.y1 - 20], [b.x0 + 20, b.y1 - 20]], q = pts[e.k % 4]; this.ev('zw', q[0] | 0, q[1] | 0, 14, 30, 1); this.ringAt(q[0], q[1], this.N(e, 14), e.k * 0.2, 3, 70 * sp, e.dmg * 0.5); e.k++; e.t = 0.45 / sp; if (e.k >= 4) this.toIdle(e, 1.0, sp); }
    }
  };

  /* 7 — spider queen: sticky webs, egg sacs that burst, venom fans, pounce */
  P.aiSpider = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '독거미 여왕의 알이 깨어나요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      this.chase(e, ang + Math.sin(this.time * 2) * 0.6, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['web', 'eggs', 'venom', 'leap', 'brood'] : ['web', 'eggs', 'venom', 'leap'], 0.5);
    } else if (e.st === 'web') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const [x, y] = this.lead(p, 0.5); const z = this.zone(x, y, 26, 0.8, e.dmg * 0.6, null); this.later(z.t, () => this.hazard(z.x, z.y, 30, 5, 0)); }
        for (let i = 0; i < (p2 ? 2 : 1); i++) { const [x, y] = this.randSpot(30); const z = this.zone(x, y, 26, 0.9, e.dmg * 0.6, null); this.later(z.t, () => this.hazard(z.x, z.y, 30, 5, 0)); }
        e.k++; e.t = 0.55 / sp; if (e.k >= 2) this.toIdle(e, 0.8, sp);
      }
    } else if (e.st === 'eggs') {
      if (e.t <= 0) {
        e.tele = 0; const n = p2 ? 6 : 4;
        for (let i = 0; i < n; i++) { const a = i * TAU / n + this.R() * 0.4, d = this.R.range(40, 80); this.zone(tg.x + Math.cos(a) * d, tg.y + Math.sin(a) * d, 18, 1.5 + i * 0.12, e.dmg * 0.8, { n: this.N(e, 8), kind: 13, spd: 75 * sp, dmg: e.dmg * 0.5 }); }
        this.toIdle(e, 1.6, sp);
      }
    } else if (e.st === 'venom') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), this.N(e, 7), 0.2, 13, 120 * sp, e.dmg * 0.55); e.k++; e.t = 0.45 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'leap') {
      if (e.sub === 0) { if (e.t <= 0) { e.tele = 0; const [x, y] = this.lead(tg, 0.45); const z = this.zone(x, y, 32, 0.85, e.dmg * 1.2, { n: this.N(e, 10), kind: 13, spd: 80 * sp, dmg: e.dmg * 0.5 }); this.leapTo(e, z.x, z.y, z.t); e.sub = 1; } }
      else if (this.leapStep(e, dt, 38)) { e.sub = 0; e.k++; e.t = 0.3 / sp; if (e.k >= (p2 ? 2 : 1)) this.toIdle(e, 0.9, sp); }
    } else if (e.st === 'brood') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { for (let i = 0; i < 4; i++) this.shoot(13, e.x, e.y - 10, e.sa + i * TAU / 4, 90 * sp, 1, { dmg: e.dmg * 0.5, life: 4 }); e.sa -= 0.17; e.t = 0.09 / (sp * e.dn); }
      if (e.dur > 2.6) this.toIdle(e, 1.0, sp);
    }
  };

  /* 8 — frost witch: icicle crosses, slowing ice shards, a blizzard spiral, an icy nova that leaves frost on the floor */
  P.aiFrost = function (e, tg, dt, ang, dist) {
    const p2 = this.bossPhase(e, '서리 마녀의 눈보라가 거세져요'), sp = this.spd(e, p2);
    e.hop = 5 + Math.sin(this.time * 2) * 2;
    if (e.st === 'idle') {
      this.keepAway(e, tg, 110, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['icicle', 'shards', 'blizzard', 'nova', 'freeze'] : ['icicle', 'shards', 'blizzard', 'nova'], 0.5);
    } else if (e.st === 'icicle') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) {
          const [x, y] = this.lead(p, 0.4), diag = e.k % 2;
          this.zone(x, y, 18, 0.9, e.dmg, null);
          for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + (diag ? Math.PI / 4 : 0); this.zone(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 16, 1.05, e.dmg, null); }
        }
        e.k++; e.t = 0.7 / sp; if (e.k >= 3) this.toIdle(e, 0.9, sp);
      }
    } else if (e.st === 'shards') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) { const a = Math.atan2(p.y - e.y, p.x - e.x), n = this.N(e, 9); for (let i = 0; i < n; i++) this.shoot(14, e.x, e.y - 10, a + (i - (n - 1) / 2) * 0.14, 110 * sp, 1, { dmg: e.dmg * 0.5, life: 3.5, slow: 1.0 }); } e.k++; e.t = 0.55 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'blizzard') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { const arms = p2 ? 4 : 3, dir = e.dur < 1.9 ? 1 : -1; for (let i = 0; i < arms; i++) this.shoot(14, e.x, e.y - 10, e.sa + i * TAU / arms, 95 * sp, 1, { dmg: e.dmg * 0.45, life: 4, slow: 0.6 }); e.sa += 0.16 * dir; e.t = 0.085 / (sp * e.dn); }
      if (e.dur > 3.3) this.toIdle(e, 1.0, sp);
    } else if (e.st === 'nova') {
      if (e.sub === 0) { e.sub = 1; e.nt = this.zone(e.x, e.y, 62, 1.0, e.dmg * 1.3, null).t; }
      else { e.nt -= dt; e.tele = 1; if (e.nt <= 0) { e.tele = 0; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; this.hazard(e.x + Math.cos(a) * 46, e.y + Math.sin(a) * 46, 18, 4, 1); } if (p2) this.ring(e, this.N(e, 16), 0, 14, 90 * sp, e.dmg * 0.5); this.toIdle(e, 1.0, sp); } }
    } else if (e.st === 'freeze') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) { this.hazard(p.x, p.y, 26, 2.5, 1); this.zone(p.x, p.y, 24, 1.4, e.dmg * 1.1, null); } e.k++; e.t = 0.9 / sp; if (e.k >= 2) this.toIdle(e, 0.9, sp); }
    }
  };

  /* 10 — clockwork knight: warned laser lines, a sweeping laser, accelerating gears, a long dash */
  P.aiClock = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '태엽 기사의 톱니가 빨라졌어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['laser', 'sweep', 'gears', 'dash', 'grid'] : ['laser', 'sweep', 'gears', 'dash'], 0.5);
    } else if (e.st === 'laser') {
      if (e.t <= 0) { e.tele = 0; const n = p2 ? 5 : 3; for (let i = 0; i < n; i++) this.beamDir(e.x, e.y - 8, ang + (i - (n - 1) / 2) * 0.38, 12, 0.85 / Math.sqrt(sp), e.dmg * 1.1); e.k++; e.t = 1.0 / sp; if (e.k >= 2) this.toIdle(e, 0.9, sp); }
    } else if (e.st === 'sweep') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 12), dir = this.R.chance(0.5) ? 1 : -1, a0 = ang - dir * 1.2; for (let i = 0; i < n; i++) this.beamDir(e.x, e.y - 8, a0 + dir * i * 2.4 / n, 10, 0.7 + i * 0.09, e.dmg); this.toIdle(e, 1.5, sp); }
    } else if (e.st === 'gears') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 12), off = e.k * 0.26; for (let i = 0; i < n; i++) this.shoot(15, e.x, e.y - 10, off + i * TAU / n, 45 * sp, 1, { dmg: e.dmg * 0.55, life: 5, accel: 0.55 }); e.k++; e.t = 0.6 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'dash') {
      if (e.sub === 0) { e.tele = 1; if (!e.dur) { e.dur = 1; e.ra = ang; const [x2, y2] = this.lineEnd(e.x, e.y, ang); e.dx2 = x2; e.dy2 = y2; this.warnLine(e.x, e.y, x2, y2, e.r * 2, e.t); } if (e.t <= 0) { e.sub = 1; e.tele = 0; e.rt = 1.2; e.trail = 0; } }
      else {
        const hit = HD.moveCircle(this.map, e, Math.cos(e.ra) * 290 * sp * dt, Math.sin(e.ra) * 290 * sp * dt, e.r); e.rt -= dt; e.trail -= dt;
        if (e.trail <= 0) { e.trail = 0.12; this.shoot(15, e.x, e.y - 6, e.ra + Math.PI / 2, 40 * sp, 1, { dmg: e.dmg * 0.5, life: 3, accel: 0.4 }); this.shoot(15, e.x, e.y - 6, e.ra - Math.PI / 2, 40 * sp, 1, { dmg: e.dmg * 0.5, life: 3, accel: 0.4 }); }
        if (hit || e.rt <= 0 || HD.dist2(e.x, e.y, e.dx2, e.dy2) < 64) { if (hit) { this.ev('sh', 6, -1); e.stun = 0.4; } e.k++; e.sub = 0; e.dur = 0; e.t = 0.45 * this.zoneMul; if (e.k >= (p2 ? 2 : 1)) this.toIdle(e, 1.0, sp); }
      }
    } else if (e.st === 'grid') {
      if (e.t <= 0) {
        e.tele = 0; const b = this.arenaBox(), horiz = e.k % 2 === 0, gapAt = this.R.int(1, 5);
        for (let i = 0; i < 7; i++) {
          if (i === gapAt) continue;
          if (horiz) { const y = b.y0 + (b.y1 - b.y0) * (i + 0.5) / 7; this.beam(b.x0, y, b.x1, y, 12, 1.1, e.dmg); }
          else { const x = b.x0 + (b.x1 - b.x0) * (i + 0.5) / 7; this.beam(x, b.y0, x, b.y1, 12, 1.1, e.dmg); }
        }
        e.k++; e.t = 1.3 / sp; if (e.k >= 2) this.toIdle(e, 0.8, sp);
      }
    }
  };

  /* 12 — swamp hydra: three heads take turns: acid fans, acid puddles, water rings */
  P.headPos = function (e, h) { return [e.x + (h - 1) * 15, e.y - 22 - (h === 1 ? 4 : 0)]; };
  P.aiHydra = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '히드라의 머리가 성났어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['fan', 'acid', 'water', 'triple', 'flood'] : ['fan', 'acid', 'water', 'triple'], 0.5);
    } else if (e.st === 'fan') {
      if (e.t <= 0) { e.tele = 0; const [hx, hy] = this.headPos(e, e.k % 3); const n = this.N(e, 9); for (let i = 0; i < n; i++) this.shoot(16, hx, hy, Math.atan2(tg.y - hy, tg.x - hx) + (i - (n - 1) / 2) * 0.16, 115 * sp, 1, { dmg: e.dmg * 0.55, life: 3.5 }); e.ah = e.k % 3; e.k++; e.t = 0.45 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'acid') {
      if (e.t <= 0) { e.tele = 0; e.ah = e.k % 3; for (const p of this.alive()) { const [x, y] = this.lead(p, 0.6); const z = this.zone(x + this.R.range(-16, 16), y + this.R.range(-16, 16), 22, 1.0, e.dmg, null); this.later(z.t, () => this.hazard(z.x, z.y, 22, 4, 2, e.dmg * 0.35)); } e.k++; e.t = 0.4 / sp; if (e.k >= 4) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'water') {
      if (e.t <= 0) { e.tele = 0; e.ah = 1; const [hx, hy] = this.headPos(e, 1); this.ringAt(hx, hy, this.N(e, 18), e.k * (Math.PI / 18), 24, (60 + e.k * 14) * sp, e.dmg * 0.5); this.ev('sn', 'boom', e.x | 0, e.y | 0); e.k++; e.t = 0.55 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'triple') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0; e.ah = 3;
      if (e.dur > 0.5 && e.t <= 0) { for (let h = 0; h < 3; h++) { const [hx, hy] = this.headPos(e, h); const a = Math.atan2(tg.y - hy, tg.x - hx) + (h - 1) * 0.32 + Math.sin(e.dur * 3) * 0.12; this.shoot(h === 1 ? 24 : 16, hx, hy, a, 135 * sp, 1, { dmg: e.dmg * 0.5, life: 3 }); } e.t = 0.13 / (sp * e.dn); }
      if (e.dur > 2.2) this.toIdle(e, 1.0, sp);
    } else if (e.st === 'flood') {
      if (e.t <= 0) { e.tele = 0; const b = this.arenaBox(), pts = [[b.x0 + 16, b.y0 + 16], [b.x1 - 16, b.y0 + 16], [b.x1 - 16, b.y1 - 16], [b.x0 + 16, b.y1 - 16]]; const q = pts[e.k % 4]; this.ev('zw', q[0] | 0, q[1] | 0, 14, 25, 1); this.ringAt(q[0], q[1], this.N(e, 16), e.k * 0.3, 24, 75 * sp, e.dmg * 0.5); e.k++; e.t = 0.4 / sp; if (e.k >= 6) this.toIdle(e, 1.0, sp); }
    }
  };

  /* 13 — shadow assassin: warned blink-slashes that leave exploding afterimages, shuriken, clone traps, vanishing */
  P.aiAssassin = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '그림자 암살자가 둘로 보여요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      e.alt = 0; e.air = 0; this.keepAway(e, tg, 80, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['blink', 'shuriken', 'clones', 'vanish', 'whirl'] : ['blink', 'shuriken', 'clones', 'vanish'], 0.45);
    } else if (e.st === 'blink') {
      if (e.sub === 0) {
        if (!e.dur) {
          e.dur = 1; e.tele = 1;
          const a = Math.atan2(tg.y - e.y, tg.x - e.x), [x2, y2] = this.lineEnd(e.x, e.y, a, HD.dist(e.x, e.y, tg.x, tg.y) + 70);
          e.dx2 = x2; e.dy2 = y2; e.bt = 0.6 / Math.sqrt(sp);
          this.beam(e.x, e.y - 4, x2, y2 - 4, 16, e.bt, e.dmg * 1.2); e.bt *= this.zoneMul;
        }
        e.bt -= dt;
        if (e.bt <= 0) {
          const x1 = e.x, y1 = e.y; e.tele = 0;
          this.ev('tp', x1 | 0, y1 | 0); HD.moveCircle(this.map, e, e.dx2 - e.x, e.dy2 - e.y, e.r); this.ev('tp', e.x | 0, e.y | 0); this.ev('sn', 'dash', e.x | 0, e.y | 0);
          const pts = [0.25, 0.5, 0.75].map(f => [HD.lerp(x1, e.x, f), HD.lerp(y1, e.y, f)]), n = this.N(e, 6), d = e.dmg * 0.5, s = 80 * sp;
          for (const q of pts) this.ev('zw', q[0] | 0, q[1] | 0, 12, 80, 1);
          this.later(0.8, () => { for (const q of pts) this.ringAt(q[0], q[1], n, this.R() * TAU, 17, s, d); });
          e.k++; e.dur = 0; e.t = 0.35 / sp; e.sub = 1;
        }
      } else if (e.t <= 0) { e.sub = 0; if (e.k >= (p2 ? 4 : 3)) this.toIdle(e, 1.1, sp); }
    } else if (e.st === 'shuriken') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), this.N(e, 5), 0.26, 17, 145 * sp, e.dmg * 0.5); e.k++; e.t = 0.3 / sp; if (e.k >= 4) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'clones') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4 + this.R() * 0.3; this.zone(p.x + Math.cos(a) * 44, p.y + Math.sin(a) * 44, 20, 0.85 + i * 0.2, e.dmg, { n: this.N(e, 6), kind: 17, spd: 85 * sp, dmg: e.dmg * 0.45 }); }
        this.toIdle(e, 1.8, sp);
      }
    } else if (e.st === 'vanish') {
      if (e.sub === 0) { e.alt = 1; e.air = 1; e.tele = 0; e.sub = 1; e.vt = 1.1; const [x, y] = this.randSpot(30); e.vx2 = x; e.vy2 = y; this.ev('tp', e.x | 0, e.y | 0); }
      else { e.vt -= dt; HD.moveCircle(this.map, e, (e.vx2 - e.x) * Math.min(1, dt * 3), (e.vy2 - e.y) * Math.min(1, dt * 3), e.r); if (e.vt <= 0) { e.alt = 0; e.air = 0; this.ev('tp', e.x | 0, e.y | 0); this.ring(e, this.N(e, 16), this.R() * TAU, 17, 90 * sp, e.dmg * 0.5); this.toIdle(e, 1.0, sp); } }
    } else if (e.st === 'whirl') {
      e.dur += dt; e.tele = e.dur < 0.4 ? 1 : 0;
      if (e.dur > 0.4 && e.t <= 0) { for (let i = 0; i < 4; i++) this.shoot(17, e.x, e.y - 10, e.sa + i * TAU / 4, 110 * sp, 1, { dmg: e.dmg * 0.45, life: 3.5 }); e.sa += 0.25; e.t = 0.08 / (sp * e.dn); }
      if (e.dur > 2.3) this.toIdle(e, 1.0, sp);
    }
  };

  /* 14 — storm spirit: beam grids with gaps, chain lightning, slow orbs that speed up, aimed bolts */
  P.aiStorm = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '폭풍 정령이 천둥을 불러요'), sp = this.spd(e, p2);
    e.hop = 8 + Math.sin(this.time * 3) * 3;
    if (e.st === 'idle') {
      this.keepAway(e, tg, 100, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['grid', 'chain', 'orbs', 'strike', 'tempest'] : ['grid', 'chain', 'orbs', 'strike'], 0.5);
    } else if (e.st === 'grid') {
      if (e.t <= 0) {
        e.tele = 0; const b = this.arenaBox(), horiz = e.k % 2 === 0, lines = p2 ? 8 : 6, off = e.k >= 2 ? 0.5 : 0;
        for (let i = 0; i < lines; i++) {
          const f = (i + 0.25 + off * 0.5) / lines;
          if (horiz) { const y = b.y0 + (b.y1 - b.y0) * f; this.beam(b.x0, y, b.x1, y, 10, 1.0, e.dmg); }
          else { const x = b.x0 + (b.x1 - b.x0) * f; this.beam(x, b.y0, x, b.y1, 10, 1.0, e.dmg); }
        }
        e.k++; e.t = 1.15 / sp; if (e.k >= 3) this.toIdle(e, 0.9, sp);
      }
    } else if (e.st === 'chain') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) {
          let x = p.x, y = p.y, a = this.R() * TAU;
          for (let i = 0; i < (p2 ? 6 : 4); i++) {
            const z = this.zone(x, y, 20, 0.75 + i * 0.16, e.dmg, null);
            if (i) this.ev('lt', x | 0, (y - 4) | 0, (x - Math.cos(a) * 36) | 0, (y - 4 - Math.sin(a) * 36) | 0);
            a += this.R.range(-0.9, 0.9); x = z.x + Math.cos(a) * 36; y = z.y + Math.sin(a) * 36;
          }
        }
        e.k++; e.t = 0.9 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'orbs') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 10); for (let i = 0; i < n; i++) this.shoot(18, e.x, e.y - 10, e.k * 0.31 + i * TAU / n, 30 * sp, 1, { dmg: e.dmg * 0.5, life: 5, accel: 0.75, slow: 0.7 }); e.k++; e.t = 0.55 / sp; if (e.k >= 3) this.toIdle(e, 1.1, sp); }
    } else if (e.st === 'strike') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) { const [x, y] = this.lead(p, 0.35); this.beamDir(e.x, e.y - 10, Math.atan2(y - e.y, x - e.x), 12, 0.6, e.dmg * 1.1); } e.k++; e.t = 0.5 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'tempest') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { for (let i = 0; i < 4; i++) this.shoot(18, e.x, e.y - 10, e.sa + i * TAU / 4, 95 * sp, 1, { dmg: e.dmg * 0.45, life: 4 }); e.sa += 0.2; e.t = 0.1 / (sp * e.dn); if (Math.random() < 0.06) { const [x, y] = this.randSpot(20); this.zone(x, y, 22, 0.9, e.dmg, null); } }
      if (e.dur > 3.0) this.toIdle(e, 1.0, sp);
    }
  };

  /* 15 — blood knight: crescent sword waves, three-slash combos, leaping slam, burning charge */
  P.aiBlood = function (e, tg, dt, ang, dist) {
    const p2 = this.bossPhase(e, '피의 기사가 광폭해졌어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      if (dist > 40) this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['crescent', 'combo', 'leap', 'charge', 'frenzy'] : ['crescent', 'combo', 'leap', 'charge'], 0.45);
    } else if (e.st === 'crescent') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), p2 ? 5 : 3, 0.28, 19, 140 * sp, e.dmg * 0.6); e.k++; e.t = 0.5 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'combo') {
      if (e.t <= 0) {
        e.tele = 0; const base = ang + (e.k - 1) * 0.5;
        for (let i = -1; i <= 1; i++) { const a = base + i * 0.5; this.zone(e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34, 22, 0.5, e.dmg * 1.1, null); }
        this.fan(e, base, this.N(e, 5), 0.3, 19, 110 * sp, e.dmg * 0.5);
        this.chase(e, ang, 260, 0.06);
        e.k++; e.t = 0.55 / sp; if (e.k >= 3) this.toIdle(e, 1.1, sp);
      }
    } else if (e.st === 'leap') {
      if (e.sub === 0) { if (e.t <= 0) { e.tele = 0; const [x, y] = this.lead(tg, 0.4); const z = this.zone(x, y, 40, 0.9, e.dmg * 1.4, null); this.leapTo(e, z.x, z.y, z.t); e.sub = 1; } }
      else if (this.leapStep(e, dt, 48)) { this.ring(e, this.N(e, 14), this.R() * TAU, 19, 75 * sp, e.dmg * 0.55); e.sub = 0; this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'charge') {
      if (e.sub === 0) { e.tele = 1; if (!e.dur) { e.dur = 1; e.ra = ang; const [x2, y2] = this.lineEnd(e.x, e.y, ang); this.warnLine(e.x, e.y, x2, y2, e.r * 2, e.t); } if (e.t <= 0) { e.sub = 1; e.tele = 0; e.rt = 1.0; e.trail = 0; } }
      else {
        const hit = HD.moveCircle(this.map, e, Math.cos(e.ra) * 280 * sp * dt, Math.sin(e.ra) * 280 * sp * dt, e.r); e.rt -= dt; e.trail -= dt;
        if (e.trail <= 0) { e.trail = 0.09; this.hazard(e.x, e.y, 13, 2.2, 3, e.dmg * 0.35); }
        if (hit || e.rt <= 0) { if (hit) { this.ring(e, this.N(e, 12), this.R() * TAU, 19, 90 * sp, e.dmg * 0.5); this.ev('sh', 6, -1); } e.k++; e.sub = 0; e.dur = 0; e.t = 0.45 * this.zoneMul; if (e.k >= (p2 ? 2 : 1)) this.toIdle(e, 1.0, sp); }
      }
    } else if (e.st === 'frenzy') {
      if (e.t <= 0) { e.tele = 0; this.fan(e, ang + (e.k % 2 ? 0.3 : -0.3), this.N(e, 6), 0.26, 19, 150 * sp, e.dmg * 0.5); e.k++; e.t = 0.25 / sp; if (e.k >= 6) this.toIdle(e, 1.1, sp); }
    }
  };

  /* 16 — crystal giant: shards that shatter, crystal pillars, refracting rings, prism beams */
  P.aiCrystal = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '수정 거인이 빛을 뿜어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['shards', 'pillars', 'refract', 'prism', 'storm'] : ['shards', 'pillars', 'refract', 'prism'], 0.55);
    } else if (e.st === 'shards') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) { const a = Math.atan2(p.y - e.y, p.x - e.x); for (let i = -1; i <= 1; i++) this.shoot(20, e.x, e.y - 12, a + i * 0.35, 100 * sp, 1, { dmg: e.dmg * 0.6, life: 4, split: 0.8, sn: this.N(e, 6), sk: 20, ss: 80 * sp }); } e.k++; e.t = 0.8 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'pillars') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const [x, y] = this.lead(p, 0.5); this.zone(x, y, 26, 1.1, e.dmg * 1.2, { n: this.N(e, 5), kind: 20, spd: 80 * sp, dmg: e.dmg * 0.5 }); }
        for (let i = 0; i < this.N(e, 5); i++) { const [x, y] = this.randSpot(24); this.zone(x, y, 24, 1.2 + i * 0.08, e.dmg * 1.2, { n: this.N(e, 5), kind: 20, spd: 80 * sp, dmg: e.dmg * 0.5 }); }
        e.k++; e.t = 1.0 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'refract') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 10); for (let i = 0; i < n; i++) this.shoot(20, e.x, e.y - 12, e.k * 0.3 + i * TAU / n, 75 * sp, 1, { dmg: e.dmg * 0.55, life: 4, split: 0.75, sn: 3, sk: 14, ss: 85 * sp, so: i }); e.k++; e.t = 0.9 / sp; if (e.k >= 2) this.toIdle(e, 1.1, sp); }
    } else if (e.st === 'prism') {
      if (e.t <= 0) { e.tele = 0; const arms = p2 ? 6 : 4, off = e.k * Math.PI / arms; for (let i = 0; i < arms; i++) this.beamDir(e.x, e.y - 10, off + i * TAU / arms, 14, 0.9, e.dmg * 1.1); e.k++; e.t = 1.0 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'storm') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { for (let i = 0; i < 3; i++) this.shoot(20, e.x, e.y - 12, e.sa + i * TAU / 3, 80 * sp, 1, { dmg: e.dmg * 0.45, life: 4 }); e.sa += 0.15; e.t = 0.1 / (sp * e.dn); if (Math.random() < 0.07) { const [x, y] = this.randSpot(20); this.zone(x, y, 22, 1.0, e.dmg, null); } }
      if (e.dur > 3.0) this.toIdle(e, 1.0, sp);
    }
  };

  /* 17 — lich king: twin soul spirals, zones that chase your feet, a sweeping death beam, a curse that speeds up */
  P.aiLich = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '리치 왕이 영혼을 거둬요'), sp = this.spd(e, p2);
    e.hop = 6 + Math.sin(this.time * 2.2) * 2;
    if (e.st === 'idle') {
      this.keepAway(e, tg, 105, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['souls', 'follow', 'death', 'curse', 'graves'] : ['souls', 'follow', 'death', 'curse'], 0.5);
    } else if (e.st === 'souls') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { const arms = p2 ? 3 : 2; for (let i = 0; i < arms; i++) { this.shoot(21, e.x, e.y - 10, e.sa + i * TAU / arms, 90 * sp, 1, { dmg: e.dmg * 0.45, life: 4 }); this.shoot(21, e.x, e.y - 10, -e.sa + i * TAU / arms + 0.4, 90 * sp, 1, { dmg: e.dmg * 0.45, life: 4 }); } e.sa += 0.19; e.t = 0.12 / (sp * e.dn); }
      if (e.dur > 3.2) this.toIdle(e, 1.0, sp);
    } else if (e.st === 'follow') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.zone(p.x, p.y, 24, 0.85, e.dmg, null); e.k++; e.t = 0.3 / sp; if (e.k >= (p2 ? 10 : 7)) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'death') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 10), dir = this.R.chance(0.5) ? 1 : -1; for (let i = 0; i < n; i++) this.beamDir(e.x, e.y - 10, ang - dir * 0.9 + dir * i * 1.8 / n, 14, 0.8 + i * 0.1, e.dmg * 1.1); if (p2) this.ring(e, this.N(e, 12), 0, 21, 70 * sp, e.dmg * 0.45); this.toIdle(e, 1.6, sp); }
    } else if (e.st === 'curse') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 16); for (let i = 0; i < n; i++) this.shoot(21, e.x, e.y - 10, e.k * 0.2 + i * TAU / n, 25 * sp, 1, { dmg: e.dmg * 0.5, life: 5, accel: 0.9 }); e.k++; e.t = 0.7 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'graves') {
      if (e.t <= 0) { e.tele = 0; const b = this.arenaBox(); for (let i = 0; i < 4; i++) { const x = HD.lerp(b.x0, b.x1, (i % 2) ? 0.78 : 0.22), y = HD.lerp(b.y0, b.y1, i < 2 ? 0.25 : 0.75); this.zone(x, y, 26, 1.2 + i * 0.25, e.dmg * 1.1, { n: this.N(e, 10), kind: 21, spd: 70 * sp, dmg: e.dmg * 0.45 }); } this.toIdle(e, 1.8, sp); }
    }
  };

  /* 18 — abyss dragon: sweeping breath, diving from the sky, fire rain, a wing gust that pushes you away */
  P.aiDragon = function (e, tg, dt, ang, dist) {
    const p2 = this.bossPhase(e, '심연룡이 하늘을 뒤덮어요'), sp = this.spd(e, p2);
    if (e.st === 'idle') {
      e.alt = 0; if (dist > 60) this.chase(e, ang, e.spd * sp, dt);
      if (e.t <= 0) this.bossPick(e, p2 ? ['breath', 'dive', 'rain', 'gust', 'inferno'] : ['breath', 'dive', 'rain', 'gust'], 0.55);
    } else if (e.st === 'breath') {
      e.dur += dt; const wind = 0.6, len = p2 ? 2.4 : 1.8; e.tele = e.dur < wind ? 1 : 0;
      if (e.dur < wind) e.fa = ang;
      else if (e.t <= 0) { const f = (e.dur - wind) / len, a = e.fa - 1.0 + f * 2.0; for (let i = -2; i <= 2; i++) if (Math.abs(i) < 2 || e.dn > 0.8) this.shoot(22, e.x, e.y - 12, a + i * 0.11, 150 * sp, 1, { dmg: e.dmg * 0.45, life: 2.2 }); e.t = 0.06 / (sp * e.dn); }
      if (e.dur > wind + len) this.toIdle(e, 1.0, sp);
    } else if (e.st === 'dive') {
      if (e.sub === 0) {
        e.tele = 1; e.hop = HD.lerp(e.hop, 60, Math.min(1, dt * 4)); e.alt = 1; e.air = 1;
        if (e.t <= 0) { e.tele = 0; const [x, y] = this.lead(tg, 0.3); const z = this.zone(x, y, 46, 1.1, e.dmg * 1.5, null); this.leapTo(e, z.x, z.y, z.t); e.sub = 1; }
      } else {
        e.lt -= dt; const f = HD.clamp(1 - e.lt / e.dur, 0, 1);
        e.hop = 60 * (1 - f * f); HD.moveCircle(this.map, e, HD.lerp(e.lx0, e.lx, f) - e.x, HD.lerp(e.ly0, e.ly, f) - e.y, e.r);
        if (e.lt <= 0) { e.hop = 0; e.air = 0; e.alt = 0; this.ev('sh', 9, -1); this.ring(e, this.N(e, 18), this.R() * TAU, 22, 85 * sp, e.dmg * 0.5); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; this.hazard(e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, 14, 3, 3, e.dmg * 0.35); } e.sub = 0; e.k++; e.t = 0.5 / sp; if (e.k >= (p2 ? 2 : 1)) this.toIdle(e, 1.0, sp); }
      }
    } else if (e.st === 'rain') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) { const [x, y] = e.k % 2 ? [p.x + this.R.range(-40, 40), p.y + this.R.range(-40, 40)] : this.lead(p, 0.6); this.zone(x, y, 22, 1.0, e.dmg, null); } { const [x, y] = this.randSpot(20); this.zone(x, y, 22, 1.0, e.dmg, null); } e.k++; e.t = 0.22 / sp; if (e.k >= (p2 ? 12 : 8)) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'gust') {
      if (e.t <= 0) {
        e.tele = 0;
        for (const p of this.alive()) { const a = Math.atan2(p.y - e.y, p.x - e.x), d = Math.max(30, HD.dist(p.x, p.y, e.x, e.y)); const k = 260 * Math.min(1, 120 / d); p.kx += Math.cos(a) * k; p.ky += Math.sin(a) * k; }
        this.ring(e, this.N(e, 20), e.k * 0.16, 22, 65 * sp, e.dmg * 0.5); this.ev('sh', 5, -1); this.ev('nv', e.x | 0, (e.y - 6) | 0, 70);
        e.k++; e.t = 0.8 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'inferno') {
      e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
      if (e.dur > 0.5 && e.t <= 0) { for (let i = 0; i < 3; i++) this.shoot(22, e.x, e.y - 12, e.sa + i * TAU / 3, 100 * sp, 1, { dmg: e.dmg * 0.45, life: 3.5 }); e.sa += 0.18; e.t = 0.08 / (sp * e.dn); if (Math.random() < 0.05) { const [x, y] = this.randSpot(20); this.hazard(x, y, 16, 3, 3, e.dmg * 0.35); } }
      if (e.dur > 3.0) this.toIdle(e, 1.0, sp);
    }
  };

  /* 19 — chronomancer: patterns that replay a moment later, a clock-hand of zones, rewinding to an old spot, bullets that wake up late */
  P.aiChrono = function (e, tg, dt, ang) {
    const p2 = this.bossPhase(e, '시간 술사가 시간을 비틀어요'), sp = this.spd(e, p2);
    e.hop = 5 + Math.sin(this.time * 3) * 2;
    e.ht = (e.ht || 0) - dt; if (e.ht <= 0) { e.ht = 0.1; (e.hist = e.hist || []).push([e.x, e.y]); if (e.hist.length > 25) e.hist.shift(); }
    if (e.st === 'idle') {
      this.keepAway(e, tg, 100, dt, e.spd * sp);
      if (e.t <= 0) this.bossPick(e, p2 ? ['echo', 'clock', 'rewind', 'delay', 'stop'] : ['echo', 'clock', 'rewind', 'delay'], 0.5);
    } else if (e.st === 'echo') {
      if (e.t <= 0) {
        e.tele = 0; const x = e.x, y = e.y - 10, a = Math.atan2(tg.y - e.y, tg.x - e.x), n = this.N(e, 9), s = 115 * sp, d = e.dmg * 0.5;
        const fire = () => { for (let i = 0; i < n; i++) this.shoot(23, x, y, a + (i - (n - 1) / 2) * 0.16, s, 1, { dmg: d, life: 3.5 }); this.ev('zw', x | 0, (y + 10) | 0, 12, 20, 1); };
        fire(); this.later(1.0, fire); if (p2) this.later(2.0, fire);
        e.k++; e.t = 0.7 / sp; if (e.k >= 3) this.toIdle(e, 1.2, sp);
      }
    } else if (e.st === 'clock') {
      if (e.t <= 0) { e.tele = 0; const b = this.arenaBox(), dir = this.R.chance(0.5) ? 1 : -1, start = this.R() * TAU, n = 12; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = start + dir * i * TAU / n; this.zone(b.cx + Math.cos(a) * (45 + r * 50), b.cy + Math.sin(a) * (35 + r * 40), 20, 0.7 + i * 0.12 + r * 0.06, e.dmg, null); } this.toIdle(e, 2.0, sp); }
    } else if (e.st === 'rewind') {
      if (e.t <= 0) {
        e.tele = 0; const h = e.hist && e.hist.length ? e.hist[0] : [e.x, e.y];
        this.ring(e, this.N(e, 12), 0, 23, 80 * sp, e.dmg * 0.5); this.ev('tp', e.x | 0, e.y | 0);
        e.x = h[0]; e.y = h[1]; e.hist = []; this.ev('tp', e.x | 0, e.y | 0); this.ev('sn', 'tp', e.x | 0, e.y | 0);
        this.ring(e, this.N(e, 12), Math.PI / 12, 23, 80 * sp, e.dmg * 0.5);
        e.k++; e.t = 0.8 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp);
      }
    } else if (e.st === 'delay') {
      if (e.t <= 0) { e.tele = 0; const n = this.N(e, 16); for (let i = 0; i < n; i++) this.shoot(23, e.x, e.y - 10, e.k * 0.2 + i * TAU / n, 12, 1, { dmg: e.dmg * 0.5, life: 5, accel: 1.9 }); e.k++; e.t = 0.6 / sp; if (e.k >= 3) this.toIdle(e, 1.0, sp); }
    } else if (e.st === 'stop') {
      if (e.t <= 0) { e.tele = 0; for (const p of this.alive()) this.inward(p.x, p.y - 4, 95, this.N(e, 12), 23, 45 * sp, e.dmg * 0.5, e.k * 0.26); e.k++; e.t = 1.2 / sp; if (e.k >= 2) this.toIdle(e, 1.0, sp); }
    }
  };
})();
