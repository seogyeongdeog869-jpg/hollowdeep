/* HOLLOWDEEP — authoritative game simulation (runs on the host only) */
'use strict';
(function () {
  const BOSS_EXTRA = { wraithQueen: 0.9, stormSpirit: 2.1, crystalGiant: 1.15, lichKing: 1.5, abyssDragon: 1.45 };
  // extra per-boss nudges for the harder modes only (easy stays exactly as v1.2.0)
  const HARD_NUDGE = { warlord: 0.8, sporeLord: 1.2, boneLord: 0.9, wraithQueen: 0.62, shadowAssassin: 0.7, chronomancer: 0.85, batQueen: 1.15, frostWitch: 1.1, clockKnight: 0.8, bloodKnight: 0.6 };
  // a few bosses whose patterns dodge easily hit a bit harder instead
  const BOSS_DMG = { stormSpirit: 1.45, bloodKnight: 0.88 };
  const T = HD.T;
  HD.PICK_KEYS = ['gem', 'gem2', 'gem3', 'coin', 'potion', 'chest', 'relic', 'chestOpen', 'fount', 'item', 'shop'];
  HD.BAG_MAX = 8;
  HD.GEM_COL = { gem: '#5ce1e6', gem2: '#8ce99a', gem3: '#ff8fd8' };

  /* ---------- stats from class + upgrades + relics (shared with clients for prediction) ---------- */
  HD.computeStats = function (cls, ups, relics, extraHp, eq) {
    const b = HD.CLASSES[cls], u = k => ups[k] || 0, has = k => relics.indexOf(k) >= 0;
    const w = eq && eq.w && HD.WEAPONS[eq.w.k] ? eq.w : HD.starterWeapon(cls), W = HD.WEAPONS[w.k];
    const g = HD.gearStats(eq || { w });
    const prof = HD.CLASS_FAM[cls] === W.fam;
    const pow = (1 + 0.2 * u('dmg')) * (1 + 0.1 * u('cleave')) * (1 + 0.08 * u('blast')) * (1 + g.dmg) * (prof ? 1.15 : 1);
    const st = {
      wk: w.k, fam: W.fam, prof,
      maxHp: Math.round(b.hp + 25 * u('hp') + (has('grail') ? 10 : 0) + (extraHp || 0) + g.hp),
      spd: b.spd * (1 + 0.1 * u('spd')) * Math.max(0.7, 1 + g.spd),
      dmg: W.dmg * g.wq * pow,           // basic attack (weapon)
      sdmg: b.dmg * g.wq * pow,          // class skill, orbitals, thorns
      atkCd: W.cd / ((1 + 0.15 * u('aspd')) * (1 + g.aspd) * (prof ? 1.1 : 1)),
      proj: 1 + u('multi') + (has('twin') ? 2 : 0),
      arcMul: 1 + 0.3 * u('multi') + (has('twin') ? 0.5 : 0) + 0.2 * u('cleave'),
      crit: 0.05 + 0.1 * u('crit') + (has('crown') ? 0.08 : 0) + g.crit + (W.crit || 0),
      critMul: 1.75 + 0.5 * u('critd'),
      pierce: u('pierce') + (W.pierce || 0),
      cd: Math.max(1, b.skillCd * (1 - 0.18 * u('cd')) * (has('glass') ? 0.7 : 1) * (1 - g.cd)),
      regen: 0.35 * u('regen') + g.regen,
      leech: 0.01 * u('vamp') + (has('grail') ? 0.02 : 0) + g.leech,
      burn: u('burn'), orbit: u('orbit'),
      dashMax: 1 + u('dash') + (has('cloak') ? 1 : 0),
      magnet: 1 + 0.4 * u('magnet'),
      goldMul: (1 + 0.2 * u('magnet')) * (has('crown') ? 2 : 1),
      armor: Math.min(0.6, 0.08 * u('thorns') + g.armor), thorns: u('thorns'),
      volley: 7 + 4 * u('volley'),
      aoe: (W.aoe || 0) * (1 + 0.4 * u('blast')),
      bulwark: u('bulwark'),
      frost: has('frost'), storm: has('storm'), berserk: has('berserk'), meteor: has('meteor'), cloak: has('cloak'),
    };
    return st;
  };

  /* ---------- player movement (identical on host and on the client that predicts itself) ---------- */
  HD.DASH_T = 0.18; HD.DASH_SPD = 330;
  HD.RAGE_STEP = 20;   // seconds between rage levels once a boss is enraged
  HD.stepMove = function (p, inp, dt, map) {
    const st = p.st;
    if (p.dashCharges < st.dashMax) { p.dashRe = (p.dashRe || 0) + dt; if (p.dashRe >= 1.1) { p.dashRe = 0; p.dashCharges++; } }
    else p.dashRe = 0;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.downed) { p.vx = p.vy = 0; p.dashT = 0; return; }
    let mx = inp.mx || 0, my = inp.my || 0;
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    if (inp.dash && p.dashT <= 0 && p.dashCharges > 0 && p.dashCd <= 0 && !(p.chargeT > 0)) {
      let dx, dy;
      if (ml > 0.15) { dx = mx / Math.max(ml, 1e-6); dy = my / Math.max(ml, 1e-6); const l = Math.hypot(dx, dy); dx /= l; dy /= l; }
      else { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
      p.dashT = HD.DASH_T; p.dashDx = dx; p.dashDy = dy; p.dashCharges--; p.dashCd = 0.12; p.dashed = (p.dashed || 0) + 1;
    }
    inp.dash = false; // a press is used once
    let vx, vy;
    if (p.chargeT > 0) { vx = p.dashDx * p.chargeSpd; vy = p.dashDy * p.chargeSpd; }
    else if (p.dashT > 0) { p.dashT -= dt; vx = p.dashDx * HD.DASH_SPD; vy = p.dashDy * HD.DASH_SPD; p.vx = vx * 0.35; p.vy = vy * 0.35; }
    else {
      const slow = p.slowT > 0 ? 0.6 : 1;
      const tx = mx * st.spd * slow, ty = my * st.spd * slow, a = Math.min(1, dt * 16);
      p.vx += (tx - p.vx) * a; p.vy += (ty - p.vy) * a; vx = p.vx; vy = p.vy;
    }
    const kd = Math.min(1, dt * 9); p.kx -= p.kx * kd; p.ky -= p.ky * kd;
    p.lastHit = HD.moveCircle(map, p, (vx + p.kx) * dt, (vy + p.ky) * dt, 5);
    p.moving = ml > 0.15;
  };

  HD.newPlayer = function (id, name, cls, color) {
    const p = {
      id, name: name || ('플레이어' + (id + 1)), cls, color, x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0,
      hp: 1, aim: 0, atkT: 0, skillT: 0, dashT: 0, dashCd: 0, dashCharges: 1, dashRe: 0, dashDx: 1, dashDy: 0,
      inv: 0, downed: false, revive: 0, ups: {}, relics: [], extraHp: 0, pending: 0, offers: [], chests: {},
      input: { mx: 0, my: 0, a: 0, fire: false, skill: false, dash: false, seq: 0 }, lastSeq: 0,
      chargeT: 0, chargeSpd: 0, orbAng: 0, orbHit: {}, meteorT: 3, regenAcc: 0, atkAnim: 0, castAnim: 0, slowT: 0, postInv: 0,
      kills: 0, dmgDone: 0, eq: { w: HD.starterWeapon(cls), b: null, c: null }, bag: [], leechAcc: 0, bagHint: 0,
    };
    p.st = HD.computeStats(cls, p.ups, p.relics, 0, p.eq);
    p.hp = p.st.maxHp; p.dashCharges = p.st.dashMax;
    return p;
  };

  class Sim {
    constructor(seed) {
      this.seed = seed >>> 0;
      this.R = HD.rng(this.seed ^ 0x5bd1e995);
      this.players = []; this.enemies = []; this.projs = []; this.picks = []; this.zones = []; this.spawnQ = [];
      this.events = []; this.nid = 1; this.time = 0;
      this.floor = 1; this.loop = 0; this.xp = 0; this.level = 1; this.gold = 0; this.kills = 0;
      this.over = false; this.won = false; this.hitstop = 0; this.metaDirty = true; this.cine = null;
      this.boss = null; this.stairsOpen = false; this.descendT = 0; this.gather = 0; this.map = null;
      this.runTime = 0; this.floorAnnounce = 0;
      this.beams = []; this.hazards = []; this.sched = []; this.shop = null; this.zoneMul = 1;
      this.setDiff('normal');
    }
    /* difficulty chosen by the host in the lobby (see HD.DIFFS in core.js) */
    setDiff(k) { this.diffKey = HD.DIFFS[k] ? k : 'normal'; this.D = HD.DIFFS[this.diffKey]; this.metaDirty = true; }
    party() { return HD.partyScale(this.players.length); }
    // a difficulty value, eased toward the easy (v1.2) value for the late bosses by the difficulty's taper
    dm(k) { const v = this.D[k], b = HD.DIFFS.easy[k]; return b + (v - b) * (1 - this.D.taper * (HD.BOSS_RUSH ? Math.sqrt(this.tier()) : 0)); }
    ev(...a) { this.events.push(a); }
    id() { return this.nid++; }
    alive() { return this.players.filter(p => !p.downed); }

    /* ----- players ----- */
    addPlayer(id, name, cls, color) {
      const p = HD.newPlayer(id, name, cls, color);
      this.players.push(p);
      if (this.map) {
        const a = this.alive()[0] || this.players[0];
        if (a && a !== p) { p.x = a.x + 10; p.y = a.y; if (HD.hitsWall(this.map, p.x, p.y, 5)) { p.x = a.x; p.y = a.y; } }
        else this.placeAtStart(p, 0);
      }
      this.metaDirty = true;
      return p;
    }
    removePlayer(id) { this.players = this.players.filter(p => p.id !== id); this.metaDirty = true; }
    player(id) { return this.players.find(p => p.id === id); }
    placeAtStart(p, i) {
      if (this.map.spawn) { const o = [0, -1.3, 1.3, -2.6, 2.6][i % 5]; p.x = (this.map.spawn.tx + 0.5 + o) * T; p.y = (this.map.spawn.ty + 0.5) * T; return; }
      const r = this.map.rooms[this.map.start];
      const offs = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]];
      const o = offs[i % offs.length];
      p.x = (r.cx + 0.5 + o[0] * 1.2) * T; p.y = (r.cy + 0.5 + o[1] * 1.2) * T;
    }
    recompute(p) {
      const old = p.st ? p.st.maxHp : 0;
      p.st = HD.computeStats(p.cls, p.ups, p.relics, p.extraHp, p.eq);
      if (p.st.maxHp > old && old) p.hp += p.st.maxHp - old;
      p.hp = Math.min(p.hp, p.st.maxHp);
      p.dashCharges = Math.min(p.dashCharges, p.st.dashMax);
      this.metaDirty = true;
    }
    makeOffers(p) {
      const fam = p.st.fam;
      const pool = HD.UPGRADE_KEYS.filter(k => { const u = HD.UPGRADES[k]; return (!u.only || u.only.indexOf(p.cls) >= 0) && (!u.fam || u.fam.indexOf(fam) >= 0) && (p.ups[k] || 0) < u.max; });
      this.R.shuffle(pool);
      p.offers = pool.slice(0, 3);
      if (!p.offers.length) p.offers = ['hp'];
    }
    pick(pid, idx) {
      const p = this.player(pid); if (!p || !p.pending || !p.offers[idx]) return;
      const k = p.offers[idx];
      p.ups[k] = (p.ups[k] || 0) + 1;
      this.recompute(p);
      if (k === 'hp') p.hp = p.st.maxHp;
      p.pending--; p.offers = [];
      if (p.pending > 0) this.makeOffers(p);
      this.ev('tx', p.x | 0, (p.y - 20) | 0, HD.UPGRADES[k].name, '#ffe066');
      this.metaDirty = true;
    }

    /* ----- floors ----- */
    startRun() {
      this.floor = 1; this.loop = 0; this.xp = 0; this.level = 1; this.gold = 0; this.kills = 0; this.over = false; this.won = false; this.runTime = 0;
      for (const p of this.players) {
        const fresh = HD.newPlayer(p.id, p.name, p.cls, p.color); fresh.input = p.input; Object.assign(p, fresh);
      }
      this.startFloor(1, 0);
      if (HD.BOSS_RUSH) { for (const p of this.players) { p.pending = 1; this.makeOffers(p); } this.metaDirty = true; }
    }
    startFloor(floor, loop) {
      this.cine = null;
      this.floor = floor; this.loop = loop;
      this.map = HD.genFloor(this.seed, floor, loop);
      this.enemies = []; this.projs = []; this.picks = []; this.zones = []; this.spawnQ = [];
      this.beams = []; this.hazards = []; this.sched = []; this.shop = null; this.zoneMul = 1;
      this.boss = null; this.stairsOpen = false; this.descendT = 0; this.gather = 0;
      this.players.forEach((p, i) => {
        this.placeAtStart(p, i);
        if (p.downed) { p.downed = false; p.hp = Math.ceil(p.st.maxHp * 0.3); }
        if (p.relics.indexOf('seed') >= 0) { p.extraHp += 8; this.recompute(p); p.hp = p.st.maxHp; }
        p.kx = p.ky = p.vx = p.vy = 0; p.dashT = 0; p.chargeT = 0; p.inv = 1.5;
      });
      for (const r of this.map.rooms) {
        if (r.type === 'treasure') this.addPick('chest', (r.cx + 0.5) * T, (r.cy + 0.5) * T);
        if (r.type === 'shrine') this.addPick('fount', (r.cx + 0.5) * T, (r.cy + 0.5) * T);
      }
      this.metaDirty = true;
      if (this.onFloor) this.onFloor(floor, loop);
      const b = HD.biomeFor(floor);
      if (!HD.BOSS_RUSH) this.ev('bn', (this.loop ? '심연 ' + (this.loop + 1) + '회차 · ' : '') + floor + '층', this.map.boss ? '보스가 기다리고 있어요' : b.name);
    }
    nextFloor() {
      if (this.won) { this.won = false; this.startFloor(1, this.loop + 1); return; }
      this.startFloor(this.floor + 1, this.loop);
    }

    /* ----- spawning ----- */
    addPick(k, x, y, extra) {
      const p = Object.assign({ id: this.id(), k, x, y, vx: 0, vy: 0, val: 1, t: 0 }, extra || {});
      this.picks.push(p); return p;
    }
    diff() {
      const n = Math.max(1, this.players.length);
      // boss rush: per-boss health and damage come from the 20-boss curve in core.js; only co-op and loops scale here
      if (HD.BOSS_RUSH) return {
        hp: (1 + 0.9 * this.loop) * HD.partyScale(n).hp * this.dm('hp'),
        dmg: (1 + 0.4 * this.loop) * this.dm('dmg'),
        spd: 1,
      };
      return {
        hp: (1 + 0.24 * (this.floor - 1)) * (1 + 0.85 * this.loop) * (1 + 0.3 * (n - 1)),
        dmg: (1 + 0.1 * (this.floor - 1)) * (1 + 0.4 * this.loop),
      };
    }
    spawnEnemy(type, x, y, room, elite) {
      const d = HD.ENEMIES[type], df = this.diff();
      const bossHpMul = d.boss ? (1 + 0.65 * (Math.max(1, this.players.length) - 1)) * (1 + this.loop) : 1;
      const hpMul = d.boss && !HD.BOSS_RUSH ? bossHpMul : df.hp;
      const e = {
        id: this.id(), type, ti: HD.ENEMY_KEYS.indexOf(type), x, y, vx: 0, vy: 0, kx: 0, ky: 0,
        hp: d.hp * hpMul * (elite ? 2.6 : 1), r: d.r * (elite ? 1.25 : 1), spd: d.spd * (elite ? 1.1 : 1),
        dmg: d.dmg * df.dmg * (elite ? 1.3 : 1), elite: !!elite, room, st: 'idle', t: this.R.range(0.2, 1.2), pt: 1.5,
        flash: 0, burnT: 0, burnDps: 0, burnTick: 0, slowT: 0, stun: 0, tele: 0, dir: 0, k: 0, sa: 0, hop: 0, contactCd: 0, phase: 1,
      };
      e.maxHp = e.hp; e.sm = df.spd || 1; e.air = 0; e.sub = 0; e.dur = 0;
      e.dn = 1; e.rest = 1; e.p2m = 1.3;
      if (d.boss && HD.BOSS_RUSH) this.tierBoss(e);
      this.enemies.push(e);
      if (d.boss) { this.boss = e; this.ev('bs', e.ti); this.ev('sh', 6, -1); if (d.final) { e.final = true; if (HD.BOSS_RUSH && this.startCine) this.startCine('intro', e); } }
      return e;
    }
    /* difficulty curve: boss 1 is slow, sparse and restful; boss 20 is fast, dense and relentless */
    tier() { return HD.clamp(((this.floor - 1) % HD.BOSS_COUNT) / (HD.BOSS_COUNT - 1), 0, 1); }
    tierBoss(e) {
      const lv = this.tier(), L = this.loop;
      e.lv = lv; if (BOSS_DMG[e.type]) e.dmg *= BOSS_DMG[e.type];
      const q = lv * lv, ex = (BOSS_EXTRA[e.type] || 1) * (this.diffKey !== 'easy' ? HARD_NUDGE[e.type] || 1 : 1);      // late bosses ramp harder; a few get a personal nudge
      const D = this.D, P = this.party();                    // difficulty, then the number of players, on top of the curve
      e.sm = (0.78 + 0.22 * lv + 0.12 * q) * (1 + 0.12 * L) * this.dm('sm') * P.sm;                                  // bullet and move speed
      e.dn = Math.min(this.dm('dnCap') * P.dn, (0.55 + 0.45 * lv + 0.25 * q + 0.15 * L) * ex * this.dm('dn') * P.dn);         // how many bullets per pattern
      e.rest = Math.max(this.dm('restMin') * P.rest, (1.7 - 0.7 * lv - 0.4 * q - 0.2 * L) / ex * this.dm('rest') * P.rest);   // pause length between patterns
      e.p2m = 1.1 + 0.2 * lv + 0.1 * L;                       // phase 2 speed-up
      this.zoneMul = Math.max(1, 1.3 - 0.3 * lv - 0.1 * L) * this.dm('warn');   // early bosses warn longer; harder modes warn less
      // rage timer: when the fight drags on, the boss gets faster and meaner every few seconds
      e.fightT = 0; e.rage = 0;
      e.enrageAt = this.noRage || !D.enrage ? 0 : Math.round((70 + 50 * lv + 25 * L) * D.enrage);
      e.echoT = P.echo; e.tgtT = 0; e.tgtId = -1;
    }
    /* runs every step for a boss-rush boss: rage timer, co-op target switching and extra volleys at the other players */
    bossExtras(e, dt) {
      e.fightT += dt;
      if (e.enrageAt && e.fightT >= e.enrageAt + e.rage * HD.RAGE_STEP && e.rage < 5) {
        e.rage++;
        e.sm *= 1.12; e.rest *= 0.8; e.dmg *= 1.2; e.dn *= 1.1;
        this.ev('bn', e.rage === 1 ? '분노!' : '분노 ' + e.rage + '단계', e.rage === 1 ? '보스가 더 빠르고 아파졌어요. 빨리 끝내요!' : '점점 더 거세져요');
        this.ev('rg', e.rage); this.ev('sh', 9, -1); this.ev('bs', e.ti);
        this.ringAt(e.x, e.y - 10, 10 + 4 * e.rage, this.R() * 6.3, 3, 70 * e.sm, e.dmg * 0.6);   // a roar of bullets
      }
      const P = this.party();
      if (P.echo && this.alive().length > 1 && !e.air) {
        e.echoT -= dt * (1 + 0.15 * e.rage);
        if (e.echoT <= 0) {
          e.echoT = P.echo * Math.max(0.6, e.rest);
          for (const p of this.alive()) {
            if (p.id === e.tgtId) continue;
            const a = Math.atan2(p.y - 4 - (e.y - 10), p.x - e.x);
            this.fan(e, a, 3, 0.22, 3, 78 * e.sm, e.dmg * 0.55, 4);
          }
          this.ev('sn', 'echo', e.x | 0, e.y | 0);
        }
      }
    }
    N(e, n) { return Math.max(3, Math.round(n * (e.dn || 1))); }
    toIdle(e, base, sp) { e.st = 'idle'; e.t = base * (e.rest || 1) / (sp || 1); e.tele = 0; }
    later(t, f) { this.sched.push({ t, f }); }
    queueSpawn(type, x, y, room, elite, delay) {
      this.spawnQ.push({ type, x, y, room, elite, t: delay || 0.9 });
      this.ev('sp', x | 0, y | 0);
    }
    freeSpot(r, minDist) {
      for (let a = 0; a < 60; a++) {
        const tx = this.R.int(r.x + 1, r.x + r.w - 2), ty = this.R.int(r.y + 1, r.y + r.h - 2);
        if (HD.solid(this.map, tx, ty)) continue;
        const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
        if (this.players.some(p => HD.dist2(p.x, p.y, x, y) < minDist * minDist)) continue;
        return [x, y];
      }
      return [(r.cx + 0.5) * T, (r.cy + 0.5) * T];
    }
    spawnWave(r) {
      const f = this.floor, R = this.R;
      const pools = [['slime', 'bat'], ['slime', 'bat', 'skel'], ['slime', 'skel', 'bat', 'brute'], ['skel', 'brute', 'cult', 'bat'], ['skel', 'brute', 'cult', 'slime', 'bat'], ['brute', 'cult', 'skel', 'bat']];
      const pool = pools[Math.min(pools.length - 1, f - 1 + (this.loop ? 2 : 0))];
      const n = Math.round((3 + f * 0.9 + R.int(0, 2)) * (1 + 0.45 * (this.alive().length - 1)));
      const eliteP = f >= 2 || this.loop ? 0.06 + 0.02 * f + 0.05 * this.loop : 0;
      for (let i = 0; i < n; i++) {
        const [x, y] = this.freeSpot(r, 56);
        this.queueSpawn(R.pick(pool), x, y, r.i, R.chance(eliteP), 0.75 + i * 0.06);
      }
    }

    /* ----- damage ----- */
    hurtEnemy(e, dmg, src, opts) {
      if (e.hp <= 0 || this.cine) return;
      opts = opts || {};
      let crit = false;
      if (src && src.st && opts.canCrit !== false && this.R.chance(src.st.crit)) { dmg *= src.st.critMul; crit = true; }
      if (src && src.st && src.st.berserk && src.hp <= src.st.maxHp * 0.5) dmg *= 1.4;
      dmg = Math.max(1, Math.round(dmg));
      e.hp -= dmg; e.flash = 0.1;
      if (src) src.dmgDone = (src.dmgDone || 0) + dmg;
      if (src && src.st && src.st.leech && !src.downed && src.hp < src.st.maxHp) {
        src.leechAcc = (src.leechAcc || 0) + dmg * src.st.leech;
        if (src.leechAcc >= 1) { const h = Math.min(Math.floor(src.leechAcc), Math.floor(src.lcap || 0)); src.leechAcc = Math.min(src.leechAcc - h, 2); if (h > 0) { src.lcap -= h; src.hp = Math.min(src.st.maxHp, src.hp + h); } }
      }
      this.ev('d', e.x | 0, (e.y - 10) | 0, dmg, crit ? 1 : 0, 0);
      if (opts.kb && !HD.ENEMIES[e.type].boss) { const k = opts.kb * (e.elite ? 0.5 : 1); e.kx += Math.cos(opts.ang) * k; e.ky += Math.sin(opts.ang) * k; }
      if (src && src.st) {
        if (src.st.burn && opts.status !== false) { e.burnT = 3; e.burnDps = Math.max(e.burnDps, 3 + 3 * src.st.burn); }
        if (src.st.frost && opts.status !== false) e.slowT = Math.max(e.slowT, 1.2);
        if (src.st.storm && opts.status !== false && this.R.chance(0.2)) this.chain(e, src, dmg * 0.6);
      }
      if (crit) this.hitstop = Math.max(this.hitstop, 0.03);
      if (e.hp <= 0) this.killEnemy(e, src);
    }
    chain(from, src, dmg, count) {
      let cur = from; const hit = new Set([from.id]);
      for (let n = 0; n < (count || 3); n++) {
        let best = null, bd = 80 * 80;
        for (const e of this.enemies) { if (hit.has(e.id) || e.hp <= 0) continue; const d = HD.dist2(cur.x, cur.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
        if (!best) break;
        this.ev('lt', cur.x | 0, (cur.y - 6) | 0, best.x | 0, (best.y - 6) | 0);
        hit.add(best.id); this.hurtEnemy(best, dmg, src, { status: false, canCrit: false }); cur = best;
      }
    }
    killEnemy(e, src) {
      const d = HD.ENEMIES[e.type];
      this.kills++; if (src) src.kills = (src.kills || 0) + 1;
      this.ev('k', e.x | 0, e.y | 0, e.ti, e.elite ? 1 : 0);
      this.hitstop = Math.max(this.hitstop, d.boss ? 0.25 : 0.025);
      // drops
      let xp = d.xp * (e.elite ? 3 : 1);
      while (xp > 0) {
        const k = xp >= 10 ? 'gem3' : xp >= 3 ? 'gem2' : 'gem';
        const v = k === 'gem3' ? 10 : k === 'gem2' ? 3 : 1; xp -= v;
        const a = this.R() * Math.PI * 2, s = this.R.range(30, 80);
        this.addPick(k, e.x, e.y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, val: v });
      }
      const coins = (this.R.chance(0.4) ? 1 : 0) + (e.elite ? 4 : 0) + (d.boss ? 20 : 0);
      for (let i = 0; i < coins; i++) { const a = this.R() * Math.PI * 2, s = this.R.range(30, 90); this.addPick('coin', e.x, e.y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, val: this.R.int(1, 3) }); }
      if (this.R.chance(e.elite ? 0.25 : 0.035)) this.addPick('potion', e.x, e.y);
      if (e.type === 'slime') for (let i = 0; i < 2; i++) { const s = this.spawnEnemy('slimeS', e.x + (i ? 5 : -5), e.y, e.room, false); s.kx = (i ? 1 : -1) * 90; }
      if (d.boss) {
        this.boss = null;
        for (const o of this.enemies) if (o !== e && o.hp > 0) { o.hp = 0; this.ev('k', o.x | 0, o.y | 0, o.ti, 0); }
        this.projs.forEach(p => { if (p.team === 1) this.ev('x', p.id, 1); }); this.projs = this.projs.filter(p => p.team !== 1);
        this.zones = this.zones.filter(z => z.team !== 1);
        this.beams = []; this.sched = []; if (this.hazards.length) { this.hazards = []; }
        this.addPick('chest', e.x, e.y + 20);
        if (HD.BOSS_RUSH) this.bossLoot(e);
        this.ev('sh', 10, -1);
        if (HD.BOSS_RUSH) {
          if (!d.final) this.giveBossCards();   // the final boss hands its cards out after its death cutscene
          if (this.D.potion) this.addPick('potion', e.x - 22, e.y + 16, { heal: this.D.potion });
          if (!d.final) this.ev('tx', e.x | 0, (e.y - 34) | 0, '강화 카드 +' + HD.CARDS_PER_BOSS, '#ffe066');
        }
        if (d.final) this.startCine('death', e);
        else if (e.type === 'abyssEye') { this.won = true; this.ev('win'); }
      }
    }
    giveBossCards() {
      for (const p of this.players) { p.pending += HD.CARDS_PER_BOSS; if (!p.offers.length) this.makeOffers(p); }
      this.metaDirty = true;
    }
    hurtPlayer(p, dmg, fromX, fromY) {
      if (p.downed || p.inv > 0 || p.dashT > 0 || p.chargeT > 0 || p.postInv > 0 || this.over) return;
      dmg = Math.max(1, Math.round(dmg * (1 - p.st.armor)));
      if (this.boss && this.boss.final && this.D.fcap) dmg = Math.min(dmg, Math.ceil(p.st.maxHp * this.D.fcap));   // the final boss never one-shots anyone
      p.hp -= dmg; p.inv = HD.BOSS_RUSH ? this.D.inv : 0.75;
      const big = dmg >= p.st.maxHp * 0.2;   // a big hit freezes the game for a blink and shakes harder
      const a = Math.atan2(p.y - fromY, p.x - fromX);
      p.kx += Math.cos(a) * 140; p.ky += Math.sin(a) * 140;
      this.ev('d', p.x | 0, (p.y - 14) | 0, dmg, 0, 1);
      this.ev('ph', p.id, big ? 1 : 0);
      this.ev('sh', big ? 10 : 4, p.id);
      if (big) this.hitstop = Math.max(this.hitstop, 0.08);
      if (p.st.thorns) for (const e of this.enemies) if (e.hp > 0 && HD.dist2(e.x, e.y, p.x, p.y) < 44 * 44) this.hurtEnemy(e, (6 + p.st.sdmg * 0.4) * p.st.thorns, p, { canCrit: false, status: false });
      if (p.hp <= 0) {
        p.hp = 0; p.downed = true; p.revive = 0; p.pending = p.pending; this.ev('dn', p.id);
        if (this.alive().length === 0) { this.over = true; this.ev('go'); }
      }
    }

    /* ----- projectiles ----- */
    shoot(kind, x, y, ang, spd, team, o) {
      const pr = Object.assign({ id: this.id(), k: kind, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: HD.PROJ[kind][1], team, life: 2.2, pierce: 0, hit: null, dmg: 5, aoe: 0 }, o || {});
      this.projs.push(pr);
      this.ev('p', pr.id, kind, Math.round(pr.x * 10), Math.round(pr.y * 10), Math.round(pr.vx * 10), Math.round(pr.vy * 10), Math.round(pr.life * 100), team, Math.round((pr.accel || 0) * 100));
      return pr;
    }
    killProj(pr, fx) { pr.dead = true; this.ev('x', pr.id, fx ? 1 : 0); }
    explode(x, y, r, dmg, src) {
      this.ev('bm', x | 0, y | 0, r | 0);
      for (const e of this.enemies) if (e.hp > 0 && HD.dist2(e.x, e.y, x, y) < (r + e.r) ** 2) this.hurtEnemy(e, dmg, src, { kb: 60, ang: Math.atan2(e.y - y, e.x - x), canCrit: false });
    }

    /* ----- attacks ----- */
    attack(p) {
      const st = p.st, W = HD.WEAPONS[st.wk] || HD.WEAPONS.sword;
      p.atkAnim = 0.18;
      if (W.fam === 'blade') {
        // melee: range grows with multi/cleave; a long spear keeps its narrow cone and gets more reach
        const range = W.range * Math.sqrt(st.arcMul), arc = Math.min(Math.PI * 1.9, W.arc * (W.arc < 1 ? 1 + (st.arcMul - 1) * 0.3 : st.arcMul));
        this.ev('sl', p.id, Math.round(p.aim * 100), Math.round(arc * 100), Math.round(range), HD.WEAPON_KEYS.indexOf(st.wk));
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const d = HD.dist(p.x, p.y - 4, e.x, e.y - 4);
          if (d > range + e.r) continue;
          if (Math.abs(HD.angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x))) > arc / 2 + (W.arc < 1 ? Math.min(0.6, e.r / Math.max(8, d)) : 0.2)) continue;
          this.hurtEnemy(e, st.dmg, p, { kb: W.quake ? 220 : 150, ang: Math.atan2(e.y - p.y, e.x - p.x) });
        }
        for (const pr of this.projs) { // parry: blades cut enemy bullets inside the swing (big splitting orbs excepted)
          if (pr.team !== 1 || pr.dead || pr.k === 5 || pr.noParry) continue;
          if (HD.dist(p.x, p.y, pr.x, pr.y) > range + 4) continue;
          if (Math.abs(HD.angDiff(p.aim, Math.atan2(pr.y - p.y, pr.x - p.x))) > arc / 2 + 0.2) continue;
          this.killProj(pr, true);
        }
        if (W.quake) { // hammer shockwave lands just ahead of you
          const qx = p.x + Math.cos(p.aim) * range * 0.8, qy = p.y + Math.sin(p.aim) * range * 0.8, qr = 22 * Math.sqrt(st.arcMul);
          this.zones.push({ x: qx, y: qy, r: qr, t: 0.18, dmg: st.dmg * 0.6, team: 0, src: p });
          this.ev('zw', qx | 0, qy | 0, qr | 0, 18, 0); this.ev('sh', 2, p.id);
        }
      } else if (W.bolt) {
        // thunder staff: instant strike on the enemy nearest to where you aim, then chains
        let best = null, bs = Infinity;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const d = HD.dist(p.x, p.y, e.x, e.y); if (d > W.range + e.r) continue;
          const off = Math.abs(HD.angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x)));
          const sc = d / W.range + off * 1.2; if (off < 1.0 && sc < bs) { bs = sc; best = e; }
        }
        const chains = 2 + (st.proj - 1);
        if (best) {
          this.ev('lt', p.x | 0, (p.y - 8) | 0, best.x | 0, (best.y - 8) | 0);
          this.hurtEnemy(best, st.dmg * (1 + 0.25 * (st.proj - 1)), p, { kb: 40, ang: p.aim });
          this.chain(best, p, st.dmg * 0.6, chains);
        } else {
          const ex = p.x + Math.cos(p.aim) * 60, ey = p.y + Math.sin(p.aim) * 60;
          this.ev('lt', p.x | 0, (p.y - 8) | 0, ex | 0, (ey - 8) | 0);
        }
      } else {
        const n = (W.n || 1) + (st.proj - 1) * (W.n > 1 ? 2 : 1), spread = W.spread;
        for (let i = 0; i < n; i++) {
          const a = p.aim + (i - (n - 1) / 2) * spread;
          this.shoot(W.kind, p.x + Math.cos(a) * 6, p.y - 5 + Math.sin(a) * 6, a, W.spd, 0, { dmg: st.dmg, owner: p.id, pierce: st.pierce, aoe: st.aoe, life: W.life });
        }
      }
    }
    skill(p) {
      const st = p.st; p.castAnim = 0.3;
      if (p.cls === 'knight') {
        p.chargeT = 0.32 * (1 + 0.3 * st.bulwark); p.chargeSpd = 280; p.dashDx = Math.cos(p.aim); p.dashDy = Math.sin(p.aim); p.chargeHit = {};
        this.ev('sn', 'charge', p.x | 0, p.y | 0);
      } else if (p.cls === 'ranger') {
        const n = st.volley, spread = 1.1;
        for (let i = 0; i < n; i++) {
          const a = p.aim + (i / (n - 1) - 0.5) * spread;
          this.shoot(0, p.x, p.y - 5, a, 300, 0, { dmg: st.sdmg * 1.3, owner: p.id, pierce: st.pierce + 2, life: 1.0 });
        }
        p.kx -= Math.cos(p.aim) * 120; p.ky -= Math.sin(p.aim) * 120;
      } else {
        const r = 74;
        this.ev('nv', p.x | 0, (p.y - 4) | 0, r);
        for (const e of this.enemies) if (e.hp > 0 && HD.dist2(e.x, e.y, p.x, p.y) < (r + e.r) ** 2) { e.slowT = 2.5; this.hurtEnemy(e, st.sdmg * 2.2, p, { kb: 120, ang: Math.atan2(e.y - p.y, e.x - p.x) }); }
        for (const pr of this.projs) if (pr.team === 1 && !pr.dead && pr.k !== 5 && HD.dist2(pr.x, pr.y, p.x, p.y) < r * r) this.killProj(pr, true);
      }
    }

    /* ----- main step ----- */
    step(dt) {
      if (!this.map) return;
      if (this.hitstop > 0) { this.hitstop -= dt; return; }
      if (this.cine) { this.time += dt; this.stepCine(dt); return; }   // final boss cutscenes (js/finalboss.js)
      this.time += dt; if (!this.over && !this.won) this.runTime += dt;
      const map = this.map;

      // players
      for (const p of this.players) this.stepPlayer(p, dt);
      // revive
      for (const p of this.players) {
        if (!p.downed || this.over) continue;
        const helper = this.players.some(o => o !== p && !o.downed && HD.dist2(o.x, o.y, p.x, p.y) < 26 * 26);
        if (helper) { p.revive += dt / this.D.reviveT; if (p.revive >= 1) { p.downed = false; p.hp = Math.ceil(p.st.maxHp * this.D.revive); p.inv = 1.5; this.ev('rv', p.id); } }
        else p.revive = Math.max(0, p.revive - dt * 0.5);
      }

      // rooms: lock & waves
      this.stepRooms(dt);

      // delayed boss actions (afterimages, echoes, eggs…)
      if (this.sched.length) {
        const due = [];
        for (const q of this.sched) { q.t -= dt; if (q.t <= 0) due.push(q); }
        if (due.length) { this.sched = this.sched.filter(q => q.t > 0); if (this.boss && !this.over) for (const q of due) q.f(); }
      }
      // beams: a warning line, then a flash that hits anyone standing on it
      for (const b of this.beams) {
        b.t -= dt;
        if (b.t <= 0) {
          this.ev('bf', b.x1 | 0, b.y1 | 0, b.x2 | 0, b.y2 | 0, b.w | 0);
          for (const p of this.players) { if (p.downed) continue; const c = HD.segClosest(p.x, p.y - 3, b.x1, b.y1, b.x2, b.y2); if (Math.hypot(p.x - c[0], p.y - 3 - c[1]) < b.w / 2 + 4) this.hurtPlayer(p, b.dmg, c[0], c[1] + 3); }
        }
      }
      if (this.beams.length) this.beams = this.beams.filter(b => b.t > 0);
      // hazards on the floor: webs and ice slow you, poison and fire hurt
      for (const h of this.hazards) {
        h.t -= dt;
        for (const p of this.players) {
          if (p.downed || HD.dist2(p.x, p.y, h.x, h.y) > h.r * h.r) continue;
          if (h.kind <= 1) p.slowT = Math.max(p.slowT, 0.2);
          else if (h.dmg && p.dashT <= 0) this.hurtPlayer(p, h.dmg, h.x, h.y);
        }
      }
      if (this.hazards.length) this.hazards = this.hazards.filter(h => h.t > 0);

      // spawn queue
      for (const s of this.spawnQ) { s.t -= dt; if (s.t <= 0) this.spawnEnemy(s.type, s.x, s.y, s.room, s.elite); }
      this.spawnQ = this.spawnQ.filter(s => s.t > 0);

      // enemies
      for (const e of this.enemies) if (e.hp > 0) this.stepEnemy(e, dt);
      // separation
      const es = this.enemies;
      for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
        const a = es[i], b = es[j]; if (a.hp <= 0 || b.hp <= 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.5, nx = dx / d, ny = dy / d;
          const ab = HD.ENEMIES[a.type].boss, bb = HD.ENEMIES[b.type].boss;
          if (!ab) HD.moveCircle(map, a, -nx * push * (bb ? 2 : 1), -ny * push * (bb ? 2 : 1), a.r);
          if (!bb) HD.moveCircle(map, b, nx * push * (ab ? 2 : 1), ny * push * (ab ? 2 : 1), b.r);
        }
      }
      this.enemies = this.enemies.filter(e => e.hp > 0);

      // projectiles
      for (const pr of this.projs) this.stepProj(pr, dt);
      this.projs = this.projs.filter(p => !p.dead);

      // zones (telegraphed area hits)
      for (const z of this.zones) {
        z.t -= dt;
        if (z.t <= 0) {
          this.ev('bm', z.x | 0, z.y | 0, z.r | 0);
          if (z.team === 1) {
            for (const p of this.players) if (HD.dist2(p.x, p.y, z.x, z.y) < (z.r + 4) ** 2) this.hurtPlayer(p, z.dmg, z.x, z.y);
            if (z.burst && !this.over) { const bu = z.burst; this.ringAt(z.x, z.y - 4, bu.n, this.R() * Math.PI * 2, bu.kind, bu.spd, bu.dmg); }
          }
          else { for (const e of this.enemies) if (e.hp > 0 && HD.dist2(e.x, e.y, z.x, z.y) < (z.r + e.r) ** 2) this.hurtEnemy(e, z.dmg, z.src, { canCrit: false, kb: 80, ang: Math.atan2(e.y - z.y, e.x - z.x) }); }
        }
      }
      this.zones = this.zones.filter(z => z.t > 0);

      // pickups
      this.stepPicks(dt);

      // stairs
      if (this.stairsOpen && !this.over) {
        const sx = (map.stairs.tx + 0.5) * T, sy = (map.stairs.ty + 0.5) * T, al = this.alive();
        const n = al.filter(p => HD.dist2(p.x, p.y, sx, sy) < 22 * 22).length;
        this.gather = n;
        if (n > 0 && n === al.length) { this.descendT += dt; if (this.descendT > 1.2) { this.nextFloor(); return; } }
        else this.descendT = 0;
      }
    }

    stepPlayer(p, dt) {
      const inp = p.input;
      if (typeof inp.a === 'number' && !p.downed) p.aim = inp.a;
      p.lastSeq = inp.seq || 0;
      if (p.inv > 0) p.inv -= dt;
      if (p.postInv > 0) p.postInv -= dt;
      if (p.slowT > 0) p.slowT -= dt;
      p.lcap = Math.min(2, (p.lcap || 0) + 2 * this.D.regen * dt); // life steal heals at most 2 per second
      if (p.atkAnim > 0) p.atkAnim -= dt;
      if (p.castAnim > 0) p.castAnim -= dt;
      const wasDash = p.dashT > 0;
      const dashedBefore = p.dashed || 0;
      HD.stepMove(p, inp, dt, this.map);
      if ((p.dashed || 0) > dashedBefore) this.ev('sn', 'dash', p.x | 0, p.y | 0);
      if (wasDash && p.dashT <= 0 && p.st.cloak) p.postInv = 0.6;
      if (p.downed || this.over) return;
      // knight charge
      if (p.chargeT > 0) {
        p.chargeT -= dt;
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.chargeHit[e.id]) continue;
          if (HD.dist2(e.x, e.y, p.x, p.y) < (e.r + 12) ** 2) { p.chargeHit[e.id] = 1; e.stun = 0.8; this.hurtEnemy(e, p.st.sdmg * 1.8, p, { kb: 260, ang: Math.atan2(p.dashDy, p.dashDx) }); }
        }
        for (const pr of this.projs) if (pr.team === 1 && !pr.dead && pr.k !== 5 && HD.dist2(pr.x, pr.y, p.x, p.y) < 16 * 16) this.killProj(pr, true);
        if (p.lastHit) p.chargeT = 0;
        if (p.chargeT <= 0) { p.chargeT = 0; p.vx = p.vy = 0; if (p.st.bulwark) p.postInv = 1; }
      }
      if (p.atkT > 0) p.atkT -= dt;
      if (p.skillT > 0) p.skillT -= dt;
      if (inp.fire && p.atkT <= 0 && p.chargeT <= 0) { this.attack(p); p.atkT = p.st.atkCd; }
      if (inp.skill && p.skillT <= 0 && p.chargeT <= 0) { this.skill(p); p.skillT = p.st.cd; }
      // regen
      if (p.st.regen && p.hp < p.st.maxHp) { p.regenAcc += p.st.regen * this.D.regen * dt; if (p.regenAcc >= 1) { const h = Math.floor(p.regenAcc); p.regenAcc -= h; p.hp = Math.min(p.st.maxHp, p.hp + h); } }
      // orbitals
      if (p.st.orbit) {
        p.orbAng += dt * 3.2;
        for (let i = 0; i < p.st.orbit; i++) {
          const a = p.orbAng + i * Math.PI * 2 / p.st.orbit, ox = p.x + Math.cos(a) * 24, oy = p.y - 6 + Math.sin(a) * 24;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            const key = e.id + ':' + i;
            if ((p.orbHit[key] || 0) > this.time) continue;
            if (HD.dist2(ox, oy, e.x, e.y - 4) < (e.r + 5) ** 2) { p.orbHit[key] = this.time + 0.45; this.hurtEnemy(e, 7 + p.st.sdmg * 0.4, p, { canCrit: false, kb: 70, ang: a + Math.PI / 2 }); }
          }
          for (const pr of this.projs) if (pr.team === 1 && !pr.dead && pr.k !== 5 && HD.dist2(pr.x, pr.y, ox, oy) < 49) this.killProj(pr, true);
        }
      }
      // meteor relic
      if (p.st.meteor) {
        p.meteorT -= dt;
        if (p.meteorT <= 0) {
          p.meteorT = 3;
          const cands = this.enemies.filter(e => e.hp > 0 && HD.dist2(e.x, e.y, p.x, p.y) < 150 * 150);
          if (cands.length) { const e = this.R.pick(cands); this.zones.push({ x: e.x, y: e.y, r: 26, t: 0.6, dmg: 22 + p.st.sdmg * 1.2, team: 0, src: p }); this.ev('zw', e.x | 0, e.y | 0, 26, 60, 0); }
        }
      }
    }

    stepRooms(dt) {
      const map = this.map;
      for (const r of map.rooms) {
        if (r.state === 0 && (r.type === 'combat' || r.type === 'exit' || r.type === 'boss')) {
          const inside = this.alive().find(p => { const tx = p.x / T, ty = p.y / T; return tx > r.x + 0.7 && tx < r.x + r.w - 0.7 && ty > r.y + 0.7 && ty < r.y + r.h - 0.7; });
          if (!inside) continue;
          r.state = 1;
          HD.setRoomLocked(map, r, true);
          this.ev('dr', r.i, 1);
          // pull teammates who are outside into the room so nobody is locked out
          for (const p of this.players) {
            const tx = p.x / T, ty = p.y / T;
            if (tx > r.x && tx < r.x + r.w && ty > r.y && ty < r.y + r.h) continue;
            p.x = inside.x + this.R.range(-8, 8); p.y = inside.y + this.R.range(-8, 8);
            if (HD.hitsWall(map, p.x, p.y, 5)) { p.x = inside.x; p.y = inside.y; }
            this.ev('tp', p.x | 0, p.y | 0);
          }
          if (r.type === 'boss') {
            r.waves = 0; r.bossT = HD.BOSS_RUSH ? 2.2 : 1.4; r.waitT = 0;
            const bt = HD.BOSS_RUSH ? HD.bossFor(this.floor) : this.floor % 6 === 0 ? 'abyssEye' : 'boneLord', bd = HD.ENEMIES[bt];
            if (HD.BOSS_RUSH && bd.final) this.ev('sh', 3, -1);
            else if (HD.BOSS_RUSH) this.ev('bn', bd.name, (this.loop ? '심연 ' + (this.loop + 1) + '회차 · ' : '') + '보스 ' + (((this.floor - 1) % HD.BOSS_COUNT) + 1) + '/' + HD.BOSS_COUNT + ' · ' + bd.title);
            else this.ev('bn', bd.name, '보스 등장!');
          }
          else { r.waves = 1 + (this.floor >= 2 ? 1 : 0) + (this.R.chance(0.3 + this.floor * 0.06) ? 1 : 0); r.waveT = 0.3; }
        } else if (r.state === 1) {
          const alive = this.enemies.some(e => e.room === r.i && e.hp > 0) || this.spawnQ.some(s => s.room === r.i);
          if (r.type === 'boss') {
            if (r.bossT > 0) {
              // in the boss rush, wait (up to 20 s) until everyone has picked their upgrade cards
              r.waitT += dt;
              if (HD.BOSS_RUSH && r.waitT < 20 && this.players.some(p => p.pending > 0)) continue;
              r.bossT -= dt;
              if (r.bossT <= 0) { const type = HD.BOSS_RUSH ? HD.bossFor(this.floor) : this.floor % 6 === 0 ? 'abyssEye' : 'boneLord'; this.spawnEnemy(type, (r.cx + 0.5) * T, (r.cy - 1) * T, r.i, false); }
              continue;
            }
            if (!alive && !this.boss) this.clearRoom(r);
            continue;
          }
          if (!alive) {
            if (r.waves > 0) { r.waveT -= dt; if (r.waveT <= 0) { r.waves--; this.spawnWave(r); r.waveT = 0.6; } }
            else this.clearRoom(r);
          }
        }
      }
    }
    clearRoom(r) {
      r.state = 2; HD.setRoomLocked(this.map, r, false); this.ev('dr', r.i, 0);
      const cx = (r.cx + 0.5) * T, cy = (r.cy + 0.5) * T;
      if (r.type === 'exit' || r.type === 'boss') { this.stairsOpen = true; this.ev('st', this.map.stairs.tx, this.map.stairs.ty); }
      else {
        if (this.R.chance(0.22)) this.addPick('chest', cx, cy);
        else if (this.R.chance(0.3)) this.addPick('potion', cx, cy);
      }
      // heal a bit on clear, a small co-op kindness
      const heal = HD.BOSS_RUSH ? this.D.heal : 0.06;
      for (const p of this.players) if (!p.downed) p.hp = Math.min(p.st.maxHp, p.hp + Math.ceil(p.st.maxHp * heal));
    }

    target(e) {
      // co-op: a boss doesn't just chase the closest player, it picks someone and switches every few seconds
      if (e.fightT !== undefined && this.players.length > 1) {
        const alive = this.alive(); if (!alive.length) return null;
        let cur = alive.find(p => p.id === e.tgtId);
        if (!cur || e.fightT >= e.tgtT) {
          const others = alive.filter(p => p !== cur);
          cur = others.length ? others[Math.floor(this.R() * others.length)] : alive[0];
          e.tgtId = cur.id; e.tgtT = e.fightT + 3.5 + this.R() * 2;
        }
        return cur;
      }
      let best = null, bd = Infinity;
      for (const p of this.players) { if (p.downed) continue; const d = HD.dist2(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; best = p; } }
      return best;
    }

    stepEnemy(e, dt) {
      const map = this.map, d = HD.ENEMIES[e.type];
      if (e.flash > 0) e.flash -= dt;
      if (e.contactCd > 0) e.contactCd -= dt;
      if (e.burnT > 0) { e.burnT -= dt; e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 0.5; this.hurtEnemy(e, e.burnDps * 0.5, null, { status: false }); if (e.hp <= 0) return; } }
      if (e.slowT > 0) e.slowT -= dt;
      const slow = e.slowT > 0 ? 0.55 : 1;
      const kd = Math.min(1, dt * 8); e.kx -= e.kx * kd; e.ky -= e.ky * kd;
      if (Math.abs(e.kx) + Math.abs(e.ky) > 1) HD.moveCircle(map, e, e.kx * dt, e.ky * dt, e.r);
      if (e.fightT !== undefined) this.bossExtras(e, dt);
      if (e.stun > 0) { e.stun -= dt; return; }
      const tg = this.target(e);
      if (!tg) return;
      const dx = tg.x - e.x, dy = tg.y - e.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      e.dir = ang;
      const move = (vx, vy) => HD.moveCircle(map, e, vx * dt, vy * dt, e.r);
      e.t -= dt;
      switch (d.ai) {
        case 'hop': {
          if (e.st === 'idle') { e.hop = 0; if (e.t <= 0) { e.st = 'hop'; e.t = 0.42; e.hx = Math.cos(ang); e.hy = Math.sin(ang); } }
          else { e.hop = Math.sin((1 - e.t / 0.42) * Math.PI); move(e.hx * e.spd * 2.6 * slow, e.hy * e.spd * 2.6 * slow); if (e.t <= 0) { e.st = 'idle'; e.t = this.R.range(0.35, 0.8); } }
          break;
        }
        case 'bat': {
          e.k += dt * 6;
          const wob = Math.sin(e.k) * 0.9;
          move(Math.cos(ang + wob) * e.spd * slow, Math.sin(ang + wob) * e.spd * slow);
          break;
        }
        case 'archer': {
          const want = 110;
          let mvx = 0, mvy = 0;
          if (dist < want - 25) { mvx = -dx / dist; mvy = -dy / dist; } else if (dist > want + 30) { mvx = dx / dist; mvy = dy / dist; }
          const side = (e.id % 2 ? 1 : -1) * 0.6; mvx += -dy / dist * side; mvy += dx / dist * side;
          if (e.st === 'idle') { move(mvx * e.spd * slow, mvy * e.spd * slow); if (e.t <= 0 && dist < 220 && HD.los(map, e.x, e.y - 6, tg.x, tg.y - 6)) { e.st = 'aim'; e.t = 0.45; } }
          else if (e.st === 'aim') { e.tele = 1; if (e.t <= 0) { e.tele = 0; this.shoot(2, e.x, e.y - 6, ang, 150 * (e.elite ? 1.15 : 1), 1, { dmg: e.dmg, life: 2.5 }); if (e.elite) { this.shoot(2, e.x, e.y - 6, ang + 0.2, 150, 1, { dmg: e.dmg, life: 2.5 }); this.shoot(2, e.x, e.y - 6, ang - 0.2, 150, 1, { dmg: e.dmg, life: 2.5 }); } e.st = 'idle'; e.t = this.R.range(1.5, 2.3); } }
          break;
        }
        case 'charger': {
          if (e.st === 'idle') { move(dx / dist * e.spd * slow, dy / dist * e.spd * slow); if (e.t <= 0 && dist < 130) { e.st = 'tele'; e.t = 0.6; e.cdx = dx / dist; e.cdy = dy / dist; } }
          else if (e.st === 'tele') { e.tele = 1; e.cdx = HD.lerp(e.cdx, dx / dist, dt * 4); e.cdy = HD.lerp(e.cdy, dy / dist, dt * 4); if (e.t <= 0) { e.tele = 0; e.st = 'charge'; e.t = 0.65; const l = Math.hypot(e.cdx, e.cdy) || 1; e.cdx /= l; e.cdy /= l; } }
          else if (e.st === 'charge') { const hit = move(e.cdx * 230 * slow, e.cdy * 230 * slow); if (hit) { e.stun = 0.9; e.st = 'idle'; e.t = 1.2; this.ev('sh', 3, -1); this.ev('bm', e.x | 0, e.y | 0, 10); } else if (e.t <= 0) { e.st = 'idle'; e.t = this.R.range(1, 1.8); } }
          break;
        }
        case 'caster': {
          if (e.st === 'idle') {
            e.k += dt; move(Math.cos(e.k * 0.7 + e.id) * e.spd * slow, Math.sin(e.k * 0.9 + e.id) * e.spd * slow);
            if (e.t <= 0) { e.st = this.R.chance(0.25) ? 'tp' : 'cast'; e.t = 0.55; }
          } else if (e.st === 'cast') {
            e.tele = 1;
            if (e.t <= 0) { e.tele = 0; const n = e.elite ? 7 : 5; for (let i = 0; i < n; i++) this.shoot(3, e.x, e.y - 6, ang + (i - (n - 1) / 2) * 0.28, 72, 1, { dmg: e.dmg, life: 4 }); e.st = 'idle'; e.t = this.R.range(2.0, 2.8); }
          } else if (e.st === 'tp') {
            e.tele = 1;
            if (e.t <= 0) { e.tele = 0; const r = map.rooms[e.room]; if (r) { const [x, y] = this.freeSpot(r, 70); this.ev('tp', e.x | 0, e.y | 0); e.x = x; e.y = y; this.ev('tp', x | 0, y | 0); } e.st = 'idle'; e.t = 0.8; }
          }
          break;
        }
        default: { const fn = Sim.AI[d.ai]; if (fn) this[fn](e, tg, dt, ang, dist); }
      }
      // contact damage (not while a boss is in the air)
      if (e.contactCd <= 0 && !e.air) {
        for (const p of this.players) {
          if (p.downed) continue;
          if (HD.dist2(p.x, p.y, e.x, e.y) < (e.r + 5) ** 2) { this.hurtPlayer(p, e.dmg, e.x, e.y); e.contactCd = 0.5; }
        }
      }
    }

    /* ----- boss helpers ----- */
    ring(e, n, off, kind, spd, dmg) { this.ringAt(e.x, e.y - 10, n, off, kind, spd, dmg); }
    ringAt(x, y, n, off, kind, spd, dmg, life) { for (let i = 0; i < n; i++) this.shoot(kind, x, y, off + i * Math.PI * 2 / n, spd, 1, { dmg, life: life || 4 }); }
    fan(e, ang, n, spread, kind, spd, dmg, life) { for (let i = 0; i < n; i++) this.shoot(kind, e.x, e.y - 10, ang + (i - (n - 1) / 2) * spread, spd, 1, { dmg, life: life || 3.5 }); }
    inArena(x, y) { const r = this.map.rooms[0]; return x > (r.x + 0.6) * T && x < (r.x + r.w - 0.6) * T && y > (r.y + 0.6) * T && y < (r.y + r.h - 0.6) * T && !HD.solid(this.map, Math.floor(x / T), Math.floor(y / T)); }
    // telegraphed circle on the ground that hits players when its timer ends; burst = ring of bullets on detonation
    zone(x, y, r, t, dmg, burst) {
      const rm = this.map.rooms[0]; t *= this.zoneMul;
      if (this.map.arena) { x = HD.clamp(x, (rm.x + 1) * T, (rm.x + rm.w - 1) * T); y = HD.clamp(y, (rm.y + 1) * T, (rm.y + rm.h - 1) * T); }
      const z = { x, y, r, t, dmg, team: 1, burst: burst || null };
      this.zones.push(z); this.ev('zw', x | 0, y | 0, r | 0, Math.round(t * 100), 1);
      return z;
    }
    bossPhase(e, msg) {
      const p2 = e.hp < e.maxHp * 0.5;
      if (p2 && e.phase === 1) { e.phase = 2; this.ev('bn', msg, '2페이즈'); this.ev('sh', 8, -1); this.ev('bs', e.ti); }
      return p2;
    }
    bossPick(e, list, wind) { e.st = this.R.pick(list); e.k = 0; e.t = wind * this.zoneMul; e.dur = 0; e.sub = 0; e.tele = 1; }
    lead(p, s) { return [p.x + (p.vx || 0) * s, p.y + (p.vy || 0) * s]; }
    chase(e, ang, spd, dt) { HD.moveCircle(this.map, e, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt, e.r); }
    arenaBox() { const r = this.map.rooms[0]; return { x0: (r.x + 1) * T, y0: (r.y + 1) * T, x1: (r.x + r.w - 1) * T, y1: (r.y + r.h - 1) * T, cx: (r.cx + 0.5) * T, cy: (r.cy + 0.5) * T }; }
    /* straight telegraphed beam: thin warning line for t seconds, then it fires */
    beam(x1, y1, x2, y2, w, t, dmg) {
      t *= this.zoneMul;
      this.beams.push({ x1, y1, x2, y2, w, t, dmg });
      this.ev('bw', x1 | 0, y1 | 0, x2 | 0, y2 | 0, w | 0, Math.round(t * 100));
    }
    /* beam from a point in a direction until it leaves the arena */
    beamDir(x, y, ang, w, t, dmg) {
      const c = Math.cos(ang), s = Math.sin(ang); let d = 8;
      while (d < 600 && this.inArena(x + c * d, y + s * d)) d += 6;
      this.beam(x, y, x + c * d, y + s * d, w, t, dmg);
    }
    /* lingering floor hazard. kind 0 web (slow), 1 ice (slow), 2 poison (hurts), 3 fire (hurts) */
    hazard(x, y, r, dur, kind, dmg) {
      if (this.map.arena) { const b = this.arenaBox(); x = HD.clamp(x, b.x0, b.x1); y = HD.clamp(y, b.y0, b.y1); }
      if (this.hazards.length > 40) this.hazards.shift();
      const h = { id: this.id(), x, y, r, t: dur, kind, dmg: dmg || 0 };
      this.hazards.push(h); return h;
    }

    /* 1 — slime king: leaps onto telegraphed spots, goo fans, goo rain */
    aiSlimeKing(e, tg, dt, ang) {
      const p2 = this.bossPhase(e, '슬라임 왕이 부글부글 끓어요'), sp = (p2 ? e.p2m : 1) * e.sm;
      if (e.st === 'idle') {
        e.hop = Math.abs(Math.sin(this.time * 7)) * 2; e.tele = 0;
        this.chase(e, ang, e.spd * sp, dt);
        if (e.t <= 0) this.bossPick(e, p2 ? ['leap', 'leap', 'spit', 'rain', 'burst'] : ['leap', 'spit', 'rain', 'leap'], 0.45);
      } else if (e.st === 'leap') {
        if (e.sub === 0) {
          if (e.t <= 0) {
            const [lx, ly] = this.lead(tg, 0.45), dur = 0.85 / Math.sqrt(sp);
            const z = this.zone(lx, ly, 34, dur, e.dmg * 1.3, { n: this.N(e, p2 ? 18 : 12), kind: 8, spd: 95 * sp, dmg: e.dmg * 0.6 });
            e.lx0 = e.x; e.ly0 = e.y; e.lx = z.x; e.ly = z.y; e.dur = z.t; e.t = z.t; e.sub = 1; e.air = 1; e.tele = 0;
          }
        } else {
          const f = 1 - Math.max(0, e.t) / e.dur;
          e.hop = Math.sin(f * Math.PI) * 44;
          HD.moveCircle(this.map, e, HD.lerp(e.lx0, e.lx, f) - e.x, HD.lerp(e.ly0, e.ly, f) - e.y, e.r);
          if (e.t <= 0) {
            e.hop = 0; e.air = 0; e.sub = 0; this.ev('sh', 7, -1); e.k++; e.t = 0.22 / sp;
            if (e.k >= (p2 ? 5 : 3)) { this.toIdle(e, 0.9, sp); }
          }
        }
      } else if (e.st === 'spit') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), this.N(e, p2 ? 7 : 5), 0.2, 8, 125 * sp, e.dmg * 0.6);
          e.k++; e.t = 0.42 / sp; if (e.k >= 3) { this.toIdle(e, 0.85, sp); }
        }
      } else if (e.st === 'rain') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) {
            const [x, y] = e.k % 2 ? [p.x + this.R.range(-44, 44), p.y + this.R.range(-44, 44)] : this.lead(p, 0.6);
            this.zone(x, y, 22, 1.0 / Math.sqrt(sp), e.dmg, null);
          }
          e.k++; e.t = 0.2 / sp; if (e.k >= (p2 ? 11 : 7)) { this.toIdle(e, 0.9, sp); }
        }
      } else if (e.st === 'burst') {
        if (e.t <= 0) {
          e.tele = 0; this.ring(e, this.N(e, 20), e.k * 0.157, 8, (70 + e.k * 16) * sp, e.dmg * 0.6); this.ev('sh', 3, -1);
          e.k++; e.t = 0.3 / sp; if (e.k >= 4) { this.toIdle(e, 1.0, sp); }
        }
      }
    }

    /* 2 — goblin warlord: triple charge with rock trail, bombs, whirlwind, war cry rings */
    aiWarlord(e, tg, dt, ang, dist) {
      const p2 = this.bossPhase(e, '전쟁족장이 피에 굶주렸어요'), sp = (p2 ? e.p2m : 1) * e.sm;
      if (e.st === 'idle') {
        e.tele = 0;
        if (dist > 50) this.chase(e, ang, e.spd * sp, dt);
        if (e.t <= 0) { this.bossPick(e, p2 ? ['charge', 'bombs', 'whirl', 'shout', 'charge'] : ['charge', 'bombs', 'whirl', 'charge'], 0.5 / Math.sqrt(sp)); e.cdx = Math.cos(ang); e.cdy = Math.sin(ang); }
      } else if (e.st === 'charge') {
        if (e.sub === 0) {
          e.tele = 1; e.cdx = HD.lerp(e.cdx, Math.cos(ang), Math.min(1, dt * 5)); e.cdy = HD.lerp(e.cdy, Math.sin(ang), Math.min(1, dt * 5));
          if (e.t <= 0) { const l = Math.hypot(e.cdx, e.cdy) || 1; e.cdx /= l; e.cdy /= l; e.sub = 1; e.tele = 0; e.t = 0.8; e.trail = 0; }
        } else {
          const hit = HD.moveCircle(this.map, e, e.cdx * 310 * sp * dt, e.cdy * 310 * sp * dt, e.r);
          e.trail -= dt;
          if (e.trail <= 0) { e.trail = p2 ? 0.07 : 0.1; const a = Math.atan2(e.cdy, e.cdx); this.shoot(9, e.x, e.y - 6, a + Math.PI / 2, 55 * sp, 1, { dmg: e.dmg * 0.5, life: 2.4 }); this.shoot(9, e.x, e.y - 6, a - Math.PI / 2, 55 * sp, 1, { dmg: e.dmg * 0.5, life: 2.4 }); }
          if (hit || e.t <= 0) {
            if (hit) { this.ring(e, this.N(e, p2 ? 16 : 12), this.R() * 6.28, 9, 100 * sp, e.dmg * 0.6); this.ev('sh', 6, -1); this.ev('bm', e.x | 0, e.y | 0, 26); }
            e.k++; e.sub = 0; e.t = (p2 ? 0.3 : 0.42) / Math.sqrt(e.sm); e.cdx = Math.cos(ang); e.cdy = Math.sin(ang);
            if (e.k >= 3) { this.toIdle(e, 1.0, sp); if (hit) e.stun = 0.45; }
          }
        }
      } else if (e.st === 'bombs') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) { const [x, y] = this.lead(p, 0.7); this.zone(x + this.R.range(-30, 30), y + this.R.range(-30, 30), 26, 1.15 / Math.sqrt(sp), e.dmg * 1.2, { n: this.N(e, 6), kind: 9, spd: 85 * sp, dmg: e.dmg * 0.5 }); }
          e.k++; e.t = 0.2 / sp; if (e.k >= (p2 ? 8 : 6)) { this.toIdle(e, 0.9, sp); }
        }
      } else if (e.st === 'whirl') {
        e.dur += dt; e.tele = e.dur < 0.4 ? 1 : 0;
        this.chase(e, ang, e.spd * 0.65 * sp, dt);
        if (e.dur > 0.4 && e.t <= 0) { const arms = p2 ? 5 : 4; for (let i = 0; i < arms; i++) this.shoot(9, e.x, e.y - 10, e.sa + i * Math.PI * 2 / arms, 105 * sp, 1, { dmg: e.dmg * 0.55, life: 3.5 }); e.sa += 0.19; e.t = 0.075 / (sp * e.dn); }
        if (e.dur > 2.8) { this.toIdle(e, 0.9, sp); }
      } else if (e.st === 'shout') {
        if (e.t <= 0) { e.tele = 0; this.ring(e, this.N(e, 30), e.k * 0.105, 9, (62 + e.k * 30) * sp, e.dmg * 0.55); this.ev('sh', 4, -1); e.k++; e.t = 0.35 / sp; if (e.k >= 3) { this.toIdle(e, 1.0, sp); } }
      }
    }

    /* 3 — bone lord: bone rings, charge, aimed volleys, exploding graves (no summons) */
    aiBoneLord(e, tg, dt, ang) {
      const p2 = this.bossPhase(e, '뼈 군주가 분노했어요'), sp = (p2 ? e.p2m : 1) * e.sm;
      if (e.st === 'idle') {
        e.tele = 0; this.chase(e, ang, e.spd * sp, dt);
        if (e.t <= 0) this.bossPick(e, p2 ? ['ring', 'charge', 'volley', 'graves', 'ring', 'charge'] : ['ring', 'charge', 'volley', 'graves'], 0.55 / Math.sqrt(sp));
      } else if (e.st === 'ring') {
        if (e.t <= 0) { e.tele = 0; this.ring(e, this.N(e, p2 ? 24 : 18), e.k * 0.2, 4, 90 * sp, e.dmg * 0.65); this.ev('sn', 'boom', e.x | 0, e.y | 0); e.k++; e.t = 0.45 / sp; if (e.k >= (p2 ? 5 : 4)) { this.toIdle(e, 1.0, sp); } }
      } else if (e.st === 'charge') {
        if (e.sub === 0) { e.tele = 1; e.cdx = Math.cos(ang); e.cdy = Math.sin(ang); if (e.t <= 0) { e.sub = 1; e.t = 1.3; e.tele = 0; } }
        else {
          const hit = HD.moveCircle(this.map, e, e.cdx * 250 * sp * dt, e.cdy * 250 * sp * dt, e.r);
          if (hit || e.t <= 0) {
            if (hit) { this.ring(e, this.N(e, p2 ? 18 : 14), Math.random(), 4, 100 * sp, e.dmg * 0.65); this.ev('sh', 7, -1); this.ev('bm', e.x | 0, e.y | 0, 30); e.stun = 0.5; }
            e.k++; e.sub = 0; e.t = 0.35;
            if (e.k >= (p2 ? 2 : 1)) { this.toIdle(e, 0.9, sp); }
          }
        }
      } else if (e.st === 'volley') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) this.fan(e, Math.atan2(p.y - e.y, p.x - e.x), this.N(e, p2 ? 7 : 5), 0.16, 4, 135 * sp, e.dmg * 0.65, 3);
          e.k++; e.t = 0.5 / sp; if (e.k >= (p2 ? 4 : 3)) { this.toIdle(e, 1.0, sp); }
        }
      } else if (e.st === 'graves') {
        if (e.t <= 0) {
          e.tele = 0; const r = this.map.rooms[e.room];
          for (const p of this.alive()) { const [x, y] = this.lead(p, 0.5); this.zone(x, y, 26, 0.95 / Math.sqrt(sp), e.dmg, { n: this.N(e, 8), kind: 4, spd: 90 * sp, dmg: e.dmg * 0.55 }); }
          if (r) for (let i = 0; i < (p2 ? 3 : 2); i++) { const [x, y] = this.freeSpot(r, 30); this.zone(x, y, 26, 1.1 / Math.sqrt(sp), e.dmg, { n: this.N(e, 8), kind: 4, spd: 90 * sp, dmg: e.dmg * 0.55 }); }
          e.k++; e.t = 0.55 / sp; if (e.k >= (p2 ? 4 : 3)) { this.toIdle(e, 0.9, sp); }
        }
      }
    }

    /* 4 — wraith queen: blinks next to you and fires, layered star rings, rotating cross, step-out/step-in trap */
    aiWraith(e, tg, dt, ang, dist) {
      const p2 = this.bossPhase(e, '망령 여왕이 비명을 질러요'), sp = (p2 ? e.p2m : 1) * e.sm;
      e.hop = 7 + Math.sin(this.time * 2.5) * 3;
      if (e.st === 'idle') {
        e.tele = 0;
        const want = 110; let mx = 0, my = 0;
        if (dist < want - 20) { mx = -Math.cos(ang); my = -Math.sin(ang); } else if (dist > want + 30) { mx = Math.cos(ang); my = Math.sin(ang); }
        const side = Math.sin(this.time * 0.7) > 0 ? 0.8 : -0.8; mx += -Math.sin(ang) * side; my += Math.cos(ang) * side;
        HD.moveCircle(this.map, e, mx * e.spd * sp * dt, my * e.spd * sp * dt, e.r);
        if (e.t <= 0) this.bossPick(e, p2 ? ['blink', 'star', 'cross', 'mirror', 'blink'] : ['blink', 'star', 'cross', 'blink'], 0.45 / Math.sqrt(sp));
      } else if (e.st === 'blink') {
        e.tele = 1;
        if (e.t <= 0) {
          const r = this.map.rooms[e.room]; let x = 0, y = 0, ok = false;
          for (let a = 0; a < 12 && !ok; a++) { const an = this.R() * Math.PI * 2, d = this.R.range(85, 125); x = tg.x + Math.cos(an) * d; y = tg.y + Math.sin(an) * d; ok = this.inArena(x, y) && !HD.hitsWall(this.map, x, y, e.r); }
          if (!ok && r) [x, y] = this.freeSpot(r, 80);
          this.ev('tp', e.x | 0, e.y | 0); e.x = x; e.y = y; this.ev('tp', x | 0, y | 0); this.ev('sn', 'tp', x | 0, y | 0);
          this.fan(e, Math.atan2(tg.y - y, tg.x - x), this.N(e, p2 ? 9 : 7), 0.17, 10, 135 * sp, e.dmg * 0.6);
          e.k++; e.t = 0.6 / sp; if (e.k >= (p2 ? 4 : 3)) { this.toIdle(e, 0.9, sp); }
        }
      } else if (e.st === 'star') {
        if (e.t <= 0) {
          e.tele = 0; const n = 10, rings = p2 ? 5 : 3;
          for (let j = 0; j < rings; j++) this.ring(e, this.N(e, n), e.k * 0.31 + j * (Math.PI / n), 10, (58 + j * 22) * sp, e.dmg * 0.55);
          e.k++; e.t = 0.75 / sp; if (e.k >= 2) { this.toIdle(e, 1.0, sp); }
        }
      } else if (e.st === 'cross') {
        e.dur += dt; e.tele = e.dur < 0.45 ? 1 : 0;
        if (e.dur > 0.45 && e.t <= 0) { const arms = p2 ? 6 : 4, dir = e.dur < 1.9 ? 1 : -1; for (let i = 0; i < arms; i++) this.shoot(10, e.x, e.y - 10, e.sa + i * Math.PI * 2 / arms, 100 * sp, 1, { dmg: e.dmg * 0.5, life: 4 }); e.sa += 0.12 * dir; e.t = 0.07 / (sp * e.dn); }
        if (e.dur > 3.3) { this.toIdle(e, 0.9, sp); }
      } else if (e.st === 'mirror') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) {
            this.zone(p.x, p.y, 24, 0.85 / Math.sqrt(sp), e.dmg * 1.1, null);
            for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + this.R() * 0.5; this.zone(p.x + Math.cos(a) * 48, p.y + Math.sin(a) * 48, 19, 1.45 / Math.sqrt(sp), e.dmg, null); }
          }
          e.k++; e.t = 1.6 / sp; if (e.k >= 2) { this.toIdle(e, 0.6, sp); }
        }
      }
    }

    /* 5 — ember golem: fire lines across the arena, meteors, ground slam, sweeping flame */
    aiGolem(e, tg, dt, ang, dist) {
      const p2 = this.bossPhase(e, '화염 골렘의 몸이 갈라졌어요'), sp = (p2 ? e.p2m : 1) * e.sm;
      if (e.st === 'idle') {
        e.tele = 0; if (dist > 40) this.chase(e, ang, e.spd * sp, dt);
        if (e.t <= 0) this.bossPick(e, p2 ? ['cross', 'meteor', 'slam', 'flame', 'cross'] : ['cross', 'meteor', 'slam', 'flame'], 0.5 / Math.sqrt(sp));
      } else if (e.st === 'cross') {
        if (e.t <= 0) {
          e.tele = 0; const base = e.k % 2 ? Math.PI / 4 : 0;
          for (let arm = 0; arm < 4; arm++) { const a = base + arm * Math.PI / 2; for (let s = 1; s <= 12; s++) { const x = e.x + Math.cos(a) * s * 22, y = e.y + Math.sin(a) * s * 22; if (!this.inArena(x, y)) break; this.zone(x, y, 13, (0.7 + s * 0.05) / Math.sqrt(sp), e.dmg, null); } }
          this.ev('sh', 3, -1);
          e.k++; e.t = 0.95 / sp; if (e.k >= (p2 ? 3 : 2)) { this.toIdle(e, 0.8, sp); }
        }
      } else if (e.st === 'meteor') {
        if (e.t <= 0) {
          e.tele = 0; const r = this.map.rooms[e.room], burst = { n: this.N(e, 6), kind: 11, spd: 80 * sp, dmg: e.dmg * 0.5 };
          for (const p of this.alive()) { const [x, y] = this.lead(p, 0.8); this.zone(x, y, 30, 1.25 / Math.sqrt(sp), e.dmg * 1.3, burst); }
          if (r) { const [x, y] = this.freeSpot(r, 40); this.zone(x, y, 30, 1.25 / Math.sqrt(sp), e.dmg * 1.3, burst); }
          e.k++; e.t = 0.32 / sp; if (e.k >= (p2 ? 9 : 6)) { this.toIdle(e, 1.0, sp); }
        }
      } else if (e.st === 'slam') {
        e.dur += dt;
        if (e.sub === 0) {
          e.tele = 0; this.chase(e, ang, e.spd * 2.6 * sp, dt);
          if (dist < 46 || e.dur > 1.4) { e.sub = 1; e.t = this.zone(e.x, e.y, 54, 0.65 / Math.sqrt(sp), e.dmg * 1.5, null).t; e.tele = 1; }
        } else if (e.t <= 0) {
          const n = p2 ? 24 : 18; e.tele = 0;
          this.ring(e, this.N(e, n), 0, 11, 120 * sp, e.dmg * 0.6); this.ring(e, this.N(e, n), Math.PI / n, 11, 78 * sp, e.dmg * 0.6);
          this.ev('sh', 9, -1); this.toIdle(e, 1.0, sp);
        }
      } else if (e.st === 'flame') {
        e.dur += dt; const wind = 0.5, len = 1.7 * (p2 ? 2 : 1);
        e.tele = e.dur < wind ? 1 : 0;
        if (e.dur < wind) e.fa = ang;
        else if (e.t <= 0) { const f = (e.dur - wind) / 1.7, a = e.fa + Math.sin(f * Math.PI * 2) * 1.1; for (let i = -1; i <= 1; i++) this.shoot(11, e.x, e.y - 10, a + i * 0.13, 150 * sp, 1, { dmg: e.dmg * 0.5, life: 2.2 }); e.t = 0.055 / (sp * e.dn); }
        if (e.dur > wind + len) { this.toIdle(e, 0.9, sp); }
      }
    }

    /* 6 — abyss eye: spiral tears, splitting orbs, gaze zones, storm (no summons) */
    aiEye(e, tg, dt) {
      const p2 = this.bossPhase(e, '심연이 눈을 크게 떴어요'), r = this.map.rooms[e.room], sp = (p2 ? e.p2m : 1) * e.sm;
      e.k2 = (e.k2 || 0) + dt * 0.5;
      if (r) { const cx = (r.cx + 0.5) * T + Math.cos(e.k2) * 60, cy = (r.cy + 0.5) * T + Math.sin(e.k2 * 1.3) * 30; HD.moveCircle(this.map, e, (cx - e.x) * dt * 1.2, (cy - e.y) * dt * 1.2, e.r); }
      if (e.st === 'idle') { e.tele = 0; if (e.t <= 0) this.bossPick(e, p2 ? ['spiral', 'split', 'gaze', 'storm', 'spiral', 'gaze'] : ['spiral', 'split', 'gaze', 'storm'], 0.5); }
      else if (e.st === 'spiral') {
        e.dur += dt; e.tele = e.dur < 0.5 ? 1 : 0;
        if (e.dur > 0.5 && e.t <= 0) { const arms = p2 ? 4 : 3; for (let i = 0; i < arms; i++) this.shoot(6, e.x, e.y - 10, e.sa + i * Math.PI * 2 / arms, 100 * e.sm, 1, { dmg: e.dmg * 0.6, life: 4 }); e.sa += 0.23 * (e.id % 2 ? 1 : -1); e.t = 0.08 / (sp * e.dn); }
        if (e.dur > 3.5) { this.toIdle(e, 1.0, sp); }
      } else if (e.st === 'split') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) { const a = Math.atan2(p.y - e.y, p.x - e.x); this.shoot(5, e.x, e.y - 10, a, 80 * e.sm, 1, { dmg: e.dmg, life: 5, split: 1.0 }); }
          e.k++; e.t = 0.8 / sp; if (e.k >= (p2 ? 4 : 3)) { this.toIdle(e, 1.2, sp); }
        }
      } else if (e.st === 'gaze') {
        if (e.t <= 0) {
          e.tele = 0;
          for (const p of this.alive()) { const [x, y] = this.lead(p, 0.4); this.zone(x, y, 28, 0.95 / sp, e.dmg * 1.1, p2 ? { n: this.N(e, 6), kind: 6, spd: 80 * e.sm, dmg: e.dmg * 0.5 } : null); }
          e.k++; e.t = 0.6 / sp; if (e.k >= (p2 ? 5 : 4)) { this.toIdle(e, 1.1, sp); }
        }
      } else if (e.st === 'storm') {
        if (e.t <= 0) {
          e.tele = 0;
          this.ring(e, this.N(e, p2 ? 26 : 20), e.k * 0.12, 6, (70 + (e.k % 2) * 30) * e.sm, e.dmg * 0.55);
          if (r) { const [x, y] = this.freeSpot(r, 30); this.zone(x, y, 32, 1.1 / sp, e.dmg * 1.2, null); }
          e.k++; e.t = 0.42 / sp; if (e.k >= (p2 ? 7 : 5)) { this.toIdle(e, 1.1, sp); }
        }
      }
    }

    stepProj(pr, dt) {
      if (pr.dead) return;
      pr.life -= dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.split !== undefined) {
        pr.split -= dt;
        if (pr.split <= 0) {
          this.killProj(pr, true);
          const n = pr.sn || 10, off = pr.so !== undefined ? pr.so : 0.3, kind = pr.sk !== undefined ? pr.sk : 6;
          for (let i = 0; i < n; i++) this.shoot(kind, pr.x, pr.y, off + i * Math.PI * 2 / n, pr.ss || 90, 1, { dmg: pr.dmg * 0.6, life: 3, slow: pr.slow });
          return;
        }
      }
      if (pr.accel) { const f = 1 + pr.accel * dt; pr.vx *= f; pr.vy *= f; }
      if (pr.life <= 0) { pr.dead = true; if (pr.aoe) this.explode(pr.x, pr.y, pr.aoe, pr.dmg * 0.6, this.player(pr.owner)); return; }
      if (HD.solid(this.map, Math.floor(pr.x / T), Math.floor((pr.y + 4) / T))) {
        this.killProj(pr, true);
        if (pr.aoe) this.explode(pr.x, pr.y, pr.aoe, pr.dmg * 0.6, this.player(pr.owner));
        return;
      }
      if (pr.team === 0) {
        const src = this.player(pr.owner);
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (pr.hit && pr.hit[e.id]) continue;
          if (HD.dist2(pr.x, pr.y, e.x, e.y - 5) < (e.r + pr.r + 2) ** 2) {
            (pr.hit = pr.hit || {})[e.id] = 1;
            const a = Math.atan2(pr.vy, pr.vx);
            this.hurtEnemy(e, pr.dmg, src, { kb: pr.k === 0 || pr.k === 25 ? 70 : 40, ang: a });
            if (pr.aoe) this.explode(pr.x, pr.y, pr.aoe, pr.dmg * 0.6, src);
            if (pr.pierce > 0) pr.pierce--; else { this.killProj(pr, true); return; }
          }
        }
      } else {
        for (const p of this.players) {
          if (p.downed) continue;
          if (HD.dist2(pr.x, pr.y, p.x, p.y - 5) < (pr.r + 4) ** 2) {
            if (p.inv > 0 || p.dashT > 0 || p.chargeT > 0 || p.postInv > 0) continue;
            this.hurtPlayer(p, pr.dmg, pr.x - pr.vx, pr.y - pr.vy);
            if (pr.slow) p.slowT = Math.max(p.slowT, pr.slow);
            this.killProj(pr, true); return;
          }
        }
      }
    }

    stepPicks(dt) {
      for (const k of this.picks) {
        k.t += dt;
        if (k.k === 'gem' || k.k === 'gem2' || k.k === 'gem3' || k.k === 'coin') {
          // burst then fly to nearest player inside magnet range
          let best = null, bd = Infinity;
          for (const p of this.players) { if (p.downed) continue; const d = HD.dist2(p.x, p.y, k.x, k.y); const R = 36 * p.st.magnet * (this.boss || this.stairsOpen ? 1 : 1); if (d < R * R && d < bd) { bd = d; best = p; } }
          // after a room is cleared everything drifts to the players
          if (!best && k.t > 1.2) { const r = HD.roomAt(this.map, k.x, k.y); if (!r || r.state === 2) { for (const p of this.players) { if (p.downed) continue; const d = HD.dist2(p.x, p.y, k.x, k.y); if (d < bd && d < 260 * 260) { bd = d; best = p; } } } }
          if (best && k.t > 0.25) {
            const a = Math.atan2(best.y - 4 - k.y, best.x - k.x), s = 60 + k.t * 120;
            k.vx = HD.lerp(k.vx, Math.cos(a) * s, Math.min(1, dt * 8)); k.vy = HD.lerp(k.vy, Math.sin(a) * s, Math.min(1, dt * 8));
            if (bd < 10 * 10) {
              k.dead = true;
              if (k.k === 'coin') { const g = Math.max(1, Math.round(k.val * best.st.goldMul)); this.gold += g; this.ev('pk', k.x | 0, k.y | 0, 3); }
              else { this.addXp(k.val); this.ev('pk', k.x | 0, k.y | 0, 0); }
            }
          } else { const f = Math.pow(0.02, dt); k.vx *= f; k.vy *= f; }
          k.x += k.vx * dt; k.y += k.vy * dt;
          if (HD.hitsWall(this.map, k.x, k.y, 2)) { k.x -= k.vx * dt; k.y -= k.vy * dt; k.vx *= -0.4; k.vy *= -0.4; }
        } else if (k.k === 'potion') {
          for (const p of this.players) if (!p.downed && p.hp < p.st.maxHp && HD.dist2(p.x, p.y, k.x, k.y) < 12 * 12) { k.dead = true; const h = Math.ceil(p.st.maxHp * (k.heal || 0.35)); p.hp = Math.min(p.st.maxHp, p.hp + h); this.ev('tx', p.x | 0, (p.y - 18) | 0, '+' + h, '#8ce99a'); this.ev('pk', k.x | 0, k.y | 0, 4); break; }
        } else if (k.k === 'chest') {
          for (const p of this.players) if (!p.downed && HD.dist2(p.x, p.y, k.x, k.y) < 14 * 14) {
            k.k = 'chestOpen'; this.ev('pk', k.x | 0, k.y | 0, 5); this.ev('sh', 3, -1);
            const al = this.players.length;
            const owned = new Set(); this.players.forEach(pl => pl.relics.forEach(r => owned.add(r)));
            const pool = this.R.shuffle(HD.RELIC_KEYS.filter(r => !owned.has(r)));
            for (let i = 0; i < Math.min(al, pool.length); i++) {
              const a = -Math.PI / 2 + (i - (al - 1) / 2) * 0.9;
              this.addPick('relic', k.x + Math.cos(a) * 18, k.y + 8 + Math.sin(a) * 6 + 14, { rel: pool[i], chest: k.id, t: -0.6 });
            }
            for (let i = 0; i < 6; i++) { const a = this.R() * Math.PI * 2; this.addPick('coin', k.x, k.y, { vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, val: this.R.int(1, 3) }); }
            break;
          }
        } else if (k.k === 'relic') {
          if (k.t < 0) continue;
          for (const p of this.players) {
            if (p.downed || p.chests[k.chest] || p.relics.indexOf(k.rel) >= 0) continue;
            if (HD.dist2(p.x, p.y, k.x, k.y) < 11 * 11) {
              k.dead = true; p.chests[k.chest] = 1; p.relics.push(k.rel); this.recompute(p);
              if (k.rel === 'seed') { p.extraHp += 8; this.recompute(p); p.hp = p.st.maxHp; }
              this.ev('rl', p.id, HD.RELIC_KEYS.indexOf(k.rel)); this.ev('pk', k.x | 0, k.y | 0, 6);
              break;
            }
          }
        } else if (k.k === 'item') {
          if (k.t < 0) continue;
          for (const p of this.players) {
            if (p.downed || (k.owner >= 0 && k.owner !== p.id) || k.drop === p.id && k.t < 3) continue;
            if (HD.dist2(p.x, p.y, k.x, k.y) > 12 * 12) continue;
            if (this.giveItem(p, k.item, true)) { k.dead = true; break; }
            if (this.time > p.bagHint) { p.bagHint = this.time + 3; this.ev('tx', p.x | 0, (p.y - 22) | 0, '가방이 가득 찼어요', '#ff8787'); }
          }
        } else if (k.k === 'fount' && !k.used) {
          for (const p of this.players) if (!p.downed && HD.dist2(p.x, p.y, k.x, k.y) < 16 * 16) {
            k.used = 1;
            for (const o of this.players) { if (o.downed) { o.downed = false; this.ev('rv', o.id); } o.hp = Math.min(o.st.maxHp, Math.max(o.hp, 1) + Math.ceil(o.st.maxHp * 0.5)); }
            this.ev('bn', '샘물의 축복', '모두 체력을 회복했어요'); this.ev('pk', k.x | 0, k.y | 0, 4);
            break;
          }
        }
      }
      this.picks = this.picks.filter(k => !k.dead);
    }
    /* ----- gear ----- */
    giveItem(p, it, announce) {
      const s = HD.slotOf(it.k); if (!s) return false;
      if (!p.eq[s]) p.eq[s] = it;
      else if (p.bag.length < HD.BAG_MAX) p.bag.push(it);
      else return false;
      this.recompute(p);
      if (announce) { this.ev('gi', p.id, it.k, it.r || 0, it.p || 0); this.ev('pk', p.x | 0, p.y | 0, 9); }
      this.metaDirty = true;
      return true;
    }
    equip(pid, i) { // bag item i goes on, whatever was in that slot goes into the bag
      const p = this.player(pid); if (!p || !p.bag[i]) return;
      const it = p.bag[i], s = HD.slotOf(it.k); if (!s) return;
      const old = p.eq[s]; p.eq[s] = it;
      if (old) p.bag[i] = old; else p.bag.splice(i, 1);
      this.recompute(p); this.metaDirty = true;
      this.ev('sn', 'equip', p.x | 0, p.y | 0);
    }
    unequip(pid, s) { // weapons can't be taken off, only swapped
      const p = this.player(pid); if (!p || s === 'w' || !p.eq[s] || p.bag.length >= HD.BAG_MAX) return;
      p.bag.push(p.eq[s]); p.eq[s] = null; this.recompute(p); this.metaDirty = true;
      this.ev('sn', 'equip', p.x | 0, p.y | 0);
    }
    dropItem(pid, i) { // dropped items have no owner, so a teammate can pick them up
      const p = this.player(pid); if (!p || !p.bag[i] || p.downed) return;
      const it = p.bag.splice(i, 1)[0];
      this.addPick('item', p.x + this.R.range(-6, 6), p.y + 10, { item: it, owner: -1, drop: p.id, t: 0 });
      this.recompute(p); this.metaDirty = true;
    }
    nearShop(p) { return this.picks.some(k => k.k === 'shop' && HD.dist2(p.x, p.y, k.x, k.y) < 44 * 44); }
    buy(pid, i) {
      const p = this.player(pid), sh = this.shop; if (!p || !sh || p.downed || !this.nearShop(p)) return;
      if (i === 3) {
        if (this.gold < sh.pp || p.hp >= p.st.maxHp) return;
        this.gold -= sh.pp; const h = Math.ceil(p.st.maxHp * this.D.shopHeal); p.hp = Math.min(p.st.maxHp, p.hp + h);
        this.ev('tx', p.x | 0, (p.y - 18) | 0, '+' + h, '#8ce99a'); this.ev('pk', p.x | 0, p.y | 0, 4); this.metaDirty = true; return;
      }
      if (!sh.items[i] || sh.sold[i] || this.gold < sh.pr[i]) return;
      if (!this.giveItem(p, sh.items[i], true)) { this.ev('tx', p.x | 0, (p.y - 22) | 0, '가방이 가득 찼어요', '#ff8787'); return; }
      this.gold -= sh.pr[i]; sh.sold[i] = 1; this.ev('pk', p.x | 0, p.y | 0, 10); this.metaDirty = true;
    }
    /* practice start at boss n: hands out the level-up cards, gold and gear a player would have
       collected from the bosses before it (best item per slot is worn, the rest goes in the bag) */
    practiceStart(n) {
      n = HD.clamp(n | 0, 1, HD.BOSS_COUNT); if (n <= 1) return;
      this.startFloor(n, 0); this.gold += 40 * (n - 1);
      const R = this.R;
      for (const p of this.players) {
        for (let k = 0; k < n - 1; k++) {
          const tier = k / (HD.BOSS_COUNT - 1), slot = k === 0 ? 'w' : k === 1 ? 'b' : k === 2 ? 'c' : null;
          const it = HD.makeItem(R, tier, slot, k === 0 ? { minR: 1, not: [p.st.wk], fam: R.chance(0.7) ? p.st.fam : null } : { minR: k >= 9 ? 1 : 0 });
          const s = HD.slotOf(it.k), cur = p.eq[s];
          if (!cur || HD.itemScore(it, p.cls) > HD.itemScore(cur, p.cls)) { p.eq[s] = it; if (cur && p.bag.length < HD.BAG_MAX) p.bag.push(cur); }
          else if (p.bag.length < HD.BAG_MAX) p.bag.push(it);
          this.recompute(p);
        }
        p.hp = p.st.maxHp;
        p.pending = 1 + (HD.CARDS_PER_BOSS + 1) * (n - 1); this.makeOffers(p);
      }
      this.metaDirty = true;
    }
    /* after each boss: one item per player (only that player can pick it up), plus a merchant */
    bossLoot(e) {
      const i = (this.floor - 1) % HD.BOSS_COUNT, tier = Math.min(1, this.tier() + 0.15 * this.loop), R = this.R;
      const n = this.players.length;
      this.players.forEach((p, j) => {
        let it;
        // the first three bosses show off each kind of gear: a new weapon, then armor, then an accessory
        if (this.loop === 0 && i === 0) it = HD.makeItem(R, tier, 'w', { minR: 1, not: [p.st.wk], fam: R.chance(0.7) ? p.st.fam : null });
        else if (this.loop === 0 && i === 1) it = HD.makeItem(R, tier, 'b', { minR: 1 });
        else if (this.loop === 0 && i === 2) it = HD.makeItem(R, tier, 'c', { minR: 1 });
        else it = HD.makeItem(R, tier, null, { minR: i >= 9 ? 1 : 0 });
        const a = Math.PI / 2 + (j - (n - 1) / 2) * 0.7;
        this.addPick('item', e.x + Math.cos(a) * 28, e.y + 8 + Math.sin(a) * 18, { item: it, owner: p.id, t: -0.8, vx: 0, vy: 0 });
      });
      // merchant next to the stairs
      const b = this.arenaBox(), cands = [[-5, 0], [5, 0], [-4, 3], [4, 3], [0, 4], [-6, -2]];
      let mx = b.cx - 5 * T, my = b.cy;
      for (const c of cands) { const x = b.cx + c[0] * T, y = b.cy + c[1] * T; if (!HD.hitsWall(this.map, x, y, 8)) { mx = x; my = y; break; } }
      const items = [HD.makeItem(R, tier, 'w'), HD.makeItem(R, tier, R.chance(0.5) ? 'b' : 'c'), HD.makeItem(R, Math.min(1, tier + 0.12), null, { minR: 1 })];
      this.shop = { items, pr: items.map(it => HD.itemPrice(it, tier)), sold: [0, 0, 0], pp: Math.round((15 + 25 * tier) * this.D.shopMul) };
      this.addPick('shop', mx, my, { t: -1.2 });
      this.metaDirty = true;
    }

    addXp(v) {
      this.xp += v;
      let need = HD.xpNeed(this.level);
      while (this.xp >= need) {
        this.xp -= need; this.level++;
        for (const p of this.players) { p.pending++; if (!p.offers.length) this.makeOffers(p); }
        this.ev('lv', this.level); this.metaDirty = true;
        need = HD.xpNeed(this.level);
      }
    }

    /* ----- network encoding ----- */
    snapshot() {
      const P = this.players.map(p => [p.id, Math.round(p.x * 10), Math.round(p.y * 10), Math.ceil(p.hp), Math.round(p.aim * 100),
        (p.dashT > 0 ? 1 : 0) | (p.downed ? 2 : 0) | (p.inv > 0 || p.postInv > 0 ? 4 : 0) | (p.moving ? 8 : 0) | (p.chargeT > 0 ? 16 : 0) | (p.atkAnim > 0 ? 32 : 0) | (p.castAnim > 0 ? 64 : 0) | (p.slowT > 0 ? 128 : 0),
        p.dashCharges, p.lastSeq, Math.round(Math.max(0, p.skillT) * 10), Math.round(p.revive * 100), Math.round(p.orbAng * 100)]);
      const E = this.enemies.map(e => [e.id, e.ti, Math.round(e.x * 10), Math.round(e.y * 10), Math.max(0, Math.round(e.hp / e.maxHp * 100)),
        (e.tele ? 1 : 0) | (e.elite ? 2 : 0) | (e.flash > 0 ? 4 : 0) | (e.burnT > 0 ? 8 : 0) | (e.slowT > 0 ? 16 : 0) | (e.stun > 0 ? 32 : 0) | (e.alt ? 64 : 0) | (e.rage ? 128 : 0),
        Math.round((e.hop || 0) * 10), Math.round(e.dir * 100)]);
      const K = this.picks.map(k => { const a = [k.id, HD.PICK_KEYS.indexOf(k.k), Math.round(k.x * 10), Math.round(k.y * 10), k.k === 'relic' ? HD.RELIC_KEYS.indexOf(k.rel) : (k.used ? 1 : 0)]; if (k.k === 'item') a.push(k.item, k.owner); return a; });
      const H = this.hazards.map(h => [h.id, Math.round(h.x), Math.round(h.y), Math.round(h.r), h.kind, Math.ceil(h.t * 10)]);
      const rl = this.map ? this.map.rooms.filter(r => r.state === 1).map(r => r.i) : [];
      return {
        t: 's', tm: Math.round(this.time * 1000), P, E, K, H, rl,
        g: [this.xp, this.level, this.gold, this.kills, this.stairsOpen ? 1 : 0, this.gather, this.over ? 1 : 0, this.won ? 1 : 0, Math.round(this.runTime), this.cine ? this.cine.k : 0, this.cine ? Math.round(this.cine.t * 10) : 0, this.cine ? Math.round(this.cine.x) : 0, this.cine ? Math.round(this.cine.y) : 0, this.cine ? this.cine.ready : 0],
        B: this.boss ? [Math.max(0, Math.round(this.boss.hp)), Math.round(this.boss.maxHp), this.boss.ti, this.boss.enrageAt ? Math.max(0, Math.ceil(this.boss.enrageAt - this.boss.fightT)) : -1, this.boss.rage || 0, this.boss.phase || 1] : null,
      };
    }
    meta() {
      return {
        t: 'm', pl: this.players.map(p => ({ id: p.id, name: p.name, cls: p.cls, color: p.color, ups: p.ups, relics: p.relics, extraHp: p.extraHp, pending: p.pending, offers: p.offers, kills: p.kills || 0, dmg: p.dmgDone || 0, eq: p.eq, bag: p.bag })),
        shop: this.shop, dk: this.diffKey,
      };
    }
  }
  /* boss ai name -> method; js/bosses.js adds the other fourteen */
  Sim.AI = { boneLord: 'aiBoneLord', abyssEye: 'aiEye', slimeKing: 'aiSlimeKing', warlord: 'aiWarlord', wraithQueen: 'aiWraith', emberGolem: 'aiGolem' };
  HD.Sim = Sim;
})();
