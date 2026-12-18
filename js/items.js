/* HOLLOWDEEP — weapons, armor, accessories: data, random rolls, stat totals (shared by host and clients) */
'use strict';
(function () {
  /* ---------- weapons: each one changes how the basic attack works ----------
     fam: blade | bow | magic. A weapon whose family matches your class gets +15% damage and +10% attack speed. */
  HD.WEAPONS = {
    sword:    { name: '장검',     fam: 'blade', dmg: 15, cd: 0.40, range: 30, arc: 1.9, icon: 'sword',    desc: '넓게 베고, 날아오는 탄환을 쳐내요' },
    spear:    { name: '창',       fam: 'blade', dmg: 18, cd: 0.48, range: 54, arc: 0.55, icon: 'spear',   desc: '멀리 찌르고, 일직선의 탄환을 쳐내요' },
    dagger:   { name: '쌍단검',   fam: 'blade', dmg: 7,  cd: 0.17, range: 23, arc: 1.4, crit: 0.10, icon: 'dagger', desc: '아주 빠르게 베어요 · 치명타 +10%' },
    hammer:   { name: '전투 망치', fam: 'blade', dmg: 30, cd: 0.85, range: 34, arc: 2.6, quake: 1, icon: 'hammer', desc: '느리지만 크게 내려쳐 충격파를 일으켜요' },
    bow:      { name: '사냥 활',   fam: 'bow',   dmg: 9,  cd: 0.21, kind: 0,  spd: 260, life: 1.2, spread: 0.13, n: 1, icon: 'bow',      desc: '화살을 빠르게 연사해요' },
    crossbow: { name: '석궁',     fam: 'bow',   dmg: 22, cd: 0.55, kind: 25, spd: 340, life: 1.1, spread: 0.10, n: 1, pierce: 2, icon: 'crossbow', desc: '묵직한 볼트가 적을 꿰뚫어요 · 관통 +2' },
    repeater: { name: '연발 쇠뇌', fam: 'bow',   dmg: 5,  cd: 0.42, kind: 25, spd: 250, life: 0.9, spread: 0.16, n: 5, icon: 'repeater', desc: '볼트 5발을 부채꼴로 쏴요' },
    staff:    { name: '마력 지팡이', fam: 'magic', dmg: 12, cd: 0.34, kind: 1,  spd: 190, life: 1.4, spread: 0.18, n: 1, aoe: 20, icon: 'staff', desc: '맞으면 터지는 마력탄을 쏴요' },
    tome:     { name: '마법서',   fam: 'magic', dmg: 7,  cd: 0.30, kind: 26, spd: 220, life: 1.3, spread: 0.22, n: 3, pierce: 1, icon: 'tome', desc: '마법 화살 3발이 적 하나를 꿰뚫어요' },
    thunder:  { name: '번개 지팡이', fam: 'magic', dmg: 13, cd: 0.38, bolt: 1, range: 175, icon: 'thunder', desc: '조준한 방향의 적에게 번개가 바로 꽂혀요' },
  };
  HD.WEAPON_KEYS = Object.keys(HD.WEAPONS);
  HD.CLASS_FAM = { knight: 'blade', ranger: 'bow', mage: 'magic' };
  HD.CLASS_WEAPON = { knight: 'sword', ranger: 'bow', mage: 'staff' };
  HD.FAM_NAME = { blade: '근접', bow: '활', magic: '마법' };

  /* ---------- armor (slot b) and accessories (slot c) ---------- */
  HD.ARMORS = {
    leather: { name: '가죽 갑옷',   s: { hp: 15, spd: 0.04 }, icon: 'armorL' },
    chain:   { name: '사슬 갑옷',   s: { hp: 30, armor: 0.05 }, icon: 'armorC' },
    plate:   { name: '판금 갑옷',   s: { hp: 50, armor: 0.10, spd: -0.06 }, icon: 'armorP' },
    robe:    { name: '마법사 로브', s: { hp: 10, cd: 0.10, dmg: 0.05 }, icon: 'armorR' },
    shade:   { name: '그림자 외투', s: { hp: 12, spd: 0.08 }, icon: 'armorS' },
  };
  HD.ACCS = {
    power: { name: '힘의 반지',     s: { dmg: 0.10 }, icon: 'ring' },
    wind:  { name: '바람 부적',     s: { aspd: 0.10 }, icon: 'charm' },
    hawk:  { name: '매의 목걸이',   s: { crit: 0.08 }, icon: 'amulet' },
    heart: { name: '심장 펜던트',   s: { regen: 0.3 }, icon: 'pendant' },
    sand:  { name: '모래 귀걸이',   s: { cd: 0.12 }, icon: 'earring' },
    fang:  { name: '흡혈 송곳니',   s: { leech: 0.015 }, icon: 'fang' },
  };
  HD.SLOTS = ['w', 'b', 'c'];
  HD.SLOT_NAME = { w: '무기', b: '갑옷', c: '장신구' };
  HD.slotOf = k => HD.WEAPONS[k] ? 'w' : HD.ARMORS[k] ? 'b' : HD.ACCS[k] ? 'c' : null;
  HD.itemBase = k => HD.WEAPONS[k] || HD.ARMORS[k] || HD.ACCS[k];

  HD.RARITY = [
    { name: '일반', col: '#e9ecef', mul: 1.0,  aff: 0 },
    { name: '희귀', col: '#4dabf7', mul: 1.25, aff: 1 },
    { name: '영웅', col: '#b197fc', mul: 1.5,  aff: 2 },
    { name: '전설', col: '#ffa94d', mul: 1.85, aff: 3 },
  ];
  /* extra lines that rarer items roll */
  HD.AFFIX = {
    dmg:   { v: 0.06,  name: '피해',          pct: 1 },
    aspd:  { v: 0.06,  name: '공격 속도',     pct: 1 },
    crit:  { v: 0.04,  name: '치명타 확률',   pct: 1 },
    hp:    { v: 12,    name: '최대 체력',     pct: 0 },
    spd:   { v: 0.04,  name: '이동 속도',     pct: 1 },
    cd:    { v: 0.06,  name: '스킬 재사용 단축', pct: 1 },
    regen: { v: 0.15,  name: '초당 회복',     pct: 0 },
    armor: { v: 0.03,  name: '받는 피해 감소', pct: 1 },
    leech: { v: 0.005, name: '피해 흡혈',     pct: 1 },
  };
  HD.AFFIX_KEYS = Object.keys(HD.AFFIX);

  const plusMul = it => 1 + 0.04 * (it.p || 0);
  HD.itemQuality = it => HD.RARITY[it.r || 0].mul * plusMul(it);

  /* the default weapon every class starts with */
  HD.starterWeapon = cls => ({ k: HD.CLASS_WEAPON[cls] || 'sword', r: 0, a: [], p: 0 });

  /* roll a random item. tier = 0..1 (how far into the 20 bosses), slot optional ('w'|'b'|'c') */
  HD.makeItem = function (R, tier, slot, opts) {
    opts = opts || {};
    if (!slot) { const x = R(); slot = x < 0.45 ? 'w' : x < 0.75 ? 'b' : 'c'; }
    const pool = slot === 'w' ? HD.WEAPON_KEYS : slot === 'b' ? Object.keys(HD.ARMORS) : Object.keys(HD.ACCS);
    let keys = pool.filter(k => !(opts.not && opts.not.indexOf(k) >= 0));
    if (opts.fam) { const f = keys.filter(k => HD.WEAPONS[k] && HD.WEAPONS[k].fam === opts.fam); if (f.length) keys = f; }
    const k = R.pick(keys.length ? keys : pool);
    const w = [Math.max(4, 60 - 56 * tier), 30, 8 + 30 * tier, 1 + 17 * tier];
    let r = 0, roll = R() * (w[0] + w[1] + w[2] + w[3]);
    for (let i = 0; i < 4; i++) { if (roll < w[i]) { r = i; break; } roll -= w[i]; r = i; }
    if (opts.minR !== undefined) r = Math.max(r, opts.minR);
    const a = [];
    for (let i = 0; i < HD.RARITY[r].aff; i++) a.push(R.pick(HD.AFFIX_KEYS));
    const p = Math.max(0, Math.round(tier * 15) + R.int(0, 2) - 1);
    return { k, r, a, p };
  };

  /* sum of all stat bonuses from the three slots */
  HD.gearStats = function (eq) {
    const g = { dmg: 0, aspd: 0, crit: 0, hp: 0, spd: 0, cd: 0, regen: 0, armor: 0, leech: 0, wq: 1 };
    if (!eq) return g;
    for (const s of HD.SLOTS) {
      const it = eq[s]; if (!it || !HD.itemBase(it.k)) continue;
      const q = HD.itemQuality(it), pm = plusMul(it);
      if (s === 'w') g.wq = q;
      else { const st = HD.itemBase(it.k).s; for (const key in st) g[key] += st[key] * (st[key] > 0 ? q : 1); }
      for (const af of it.a || []) if (HD.AFFIX[af]) g[af] += HD.AFFIX[af].v * pm;
    }
    g.cd = Math.min(0.5, g.cd); g.armor = Math.min(0.5, g.armor);
    return g;
  };

  /* display helpers */
  HD.itemName = it => { const b = HD.itemBase(it.k); return b ? (b.name + (it.p ? ' +' + it.p : '')) : '?'; };
  HD.itemColor = it => HD.RARITY[it.r || 0].col;
  const fmt = (key, v) => { const A = HD.AFFIX[key]; if (!A) return ''; if (A.pct) { const p = v * 100; return (Math.abs(p) >= 10 ? Math.round(p) : Math.round(p * 10) / 10) + '%'; } return (Math.abs(v) >= 5 ? Math.round(v) : Math.round(v * 10) / 10) + ''; };
  HD.itemLines = function (it) {
    const out = [], b = HD.itemBase(it.k); if (!b) return out;
    const q = HD.itemQuality(it), pm = plusMul(it), s = HD.slotOf(it.k);
    if (s === 'w') {
      const W = b;
      out.push(['공격력', Math.round(W.dmg * q * 10) / 10 + '']);
      out.push(['공격 간격', W.cd.toFixed(2) + '초']);
      if (W.n > 1) out.push(['발사 수', W.n + '발']);
      out.push(['계열', HD.FAM_NAME[W.fam]]);
    } else for (const key in b.s) { const v = b.s[key]; out.push([HD.AFFIX[key].name, (v > 0 ? '+' : '') + fmt(key, v > 0 ? v * q : v)]); }
    const sum = {};
    for (const af of it.a || []) sum[af] = (sum[af] || 0) + HD.AFFIX[af].v * pm;
    for (const af in sum) out.push([HD.AFFIX[af].name, '+' + fmt(af, sum[af]), 1]);
    return out;
  };
  /* rough number used for the ▲▼ hint when comparing two items of the same slot */
  HD.itemScore = function (it, cls) {
    if (!it) return 0;
    const b = HD.itemBase(it.k); if (!b) return 0;
    let s = 100 * HD.itemQuality(it) + 14 * (it.a ? it.a.length : 0);
    if (HD.WEAPONS[it.k] && cls && HD.CLASS_FAM[cls] === b.fam) s += 15;
    return s;
  };
  HD.itemPrice = function (it, tier) {
    return Math.round([24, 48, 90, 160][it.r || 0] * (1 + 0.6 * tier) + 3 * (it.p || 0));
  };
})();
