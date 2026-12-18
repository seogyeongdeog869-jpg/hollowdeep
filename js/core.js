/* HOLLOWDEEP — core: namespace, math, rng, game data tables */
'use strict';
var HD = window.HD = window.HD || {};

HD.VERSION = '1.4.0';
HD.BOSS_RUSH = true;  // every floor is a single boss arena, no regular monsters
HD.T = 16;            // tile size in pixels
HD.WALL_H = 12;       // how tall walls look in the 3/4 view
HD.TICK = 1 / 60;     // fixed simulation step

/* ---------- math ---------- */
HD.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
HD.lerp = (a, b, t) => a + (b - a) * t;
HD.dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
HD.dist = (ax, ay, bx, by) => Math.sqrt(HD.dist2(ax, ay, bx, by));
HD.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/* closest point on segment a-b to p, and the distance to it */
HD.segClosest = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return [ax + dx * t, ay + dy * t]; };
HD.segDist = (px, py, ax, ay, bx, by) => { const c = HD.segClosest(px, py, ax, ay, bx, by); return Math.hypot(px - c[0], py - c[1]); };
HD.norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : [0, 0]; };

/* xorshift32 — deterministic so every peer builds the same dungeon from a seed */
HD.rng = function (seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.range = (a, b) => a + r() * (b - a);
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
};

/* ---------- players ---------- */
HD.PCOLORS = [
  { c: '#ef4b5e', d: '#a12639', name: '빨강' },
  { c: '#3fa7f5', d: '#1f5fa6', name: '파랑' },
  { c: '#f5c63f', d: '#b0821a', name: '노랑' },
  { c: '#5fd068', d: '#2c8a3c', name: '초록' },
];

HD.CLASSES = {
  knight: {
    name: '기사', desc: '넓게 베는 검과 방패 돌진. 적 투사체도 베어서 지워요.',
    hp: 130, spd: 74, atkCd: 0.40, dmg: 15, range: 30, arc: 1.9, skillCd: 5.0,
    skillName: '방패 돌진', atkName: '베기',
  },
  ranger: {
    name: '궁수', desc: '빠른 화살 연사와 부채꼴 화살비. 거리를 두고 싸워요.',
    hp: 90, spd: 82, atkCd: 0.21, dmg: 9, shotSpd: 260, skillCd: 4.2,
    skillName: '화살비', atkName: '화살',
  },
  mage: {
    name: '마법사', desc: '터지는 마력탄과 주변을 얼리는 서리 폭발.',
    hp: 80, spd: 76, atkCd: 0.34, dmg: 12, shotSpd: 190, aoe: 20, skillCd: 6.0,
    skillName: '서리 폭발', atkName: '마력탄',
  },
};
HD.CLASS_KEYS = ['knight', 'ranger', 'mage'];

/* ---------- enemies ---------- */
HD.ENEMY_KEYS = ['slime', 'slimeS', 'bat', 'skel', 'brute', 'cult', 'boneLord', 'abyssEye', 'slimeKing', 'warlord', 'wraithQueen', 'emberGolem',
  'sporeLord', 'stoneTurtle', 'batQueen', 'spiderQueen', 'frostWitch', 'clockKnight', 'swampHydra', 'shadowAssassin', 'stormSpirit', 'bloodKnight', 'crystalGiant', 'lichKing', 'abyssDragon', 'chronomancer', 'voidKing'];
HD.ENEMIES = {
  slime:  { name: '슬라임',     hp: 22, spd: 36, r: 6, dmg: 8,  xp: 2, ai: 'hop' },
  slimeS: { name: '꼬마 슬라임', hp: 8,  spd: 48, r: 4, dmg: 5,  xp: 1, ai: 'hop' },
  bat:    { name: '동굴 박쥐',   hp: 11, spd: 74, r: 5, dmg: 6,  xp: 2, ai: 'bat' },
  skel:   { name: '해골 궁수',   hp: 26, spd: 34, r: 5, dmg: 9,  xp: 3, ai: 'archer' },
  brute:  { name: '고블린 돌격병', hp: 55, spd: 30, r: 7, dmg: 15, xp: 5, ai: 'charger' },
  cult:   { name: '망령 주술사', hp: 34, spd: 26, r: 5, dmg: 8,  xp: 4, ai: 'caster' },
  boneLord:    { name: '뼈 군주',        title: '무덤의 왕',          hp: 1500, spd: 42, r: 13, dmg: 19, xp: 46, ai: 'boneLord', boss: true },
  abyssEye:    { name: '심연의 눈',      title: '모든 것의 끝',       hp: 2600, spd: 30, r: 14, dmg: 21, xp: 80, ai: 'abyssEye', boss: true },
  slimeKing:   { name: '슬라임 왕',      title: '끈적한 폭군',        hp: 1100, spd: 34, r: 14, dmg: 16, xp: 40, ai: 'slimeKing', boss: true },
  warlord:     { name: '고블린 전쟁족장', title: '세 번 돌진하는 자',  hp: 1300, spd: 46, r: 12, dmg: 19, xp: 42, ai: 'warlord', boss: true },
  wraithQueen: { name: '망령 여왕',      title: '사라졌다 나타나는 자', hp: 1800, spd: 36, r: 12, dmg: 19, xp: 50, ai: 'wraithQueen', boss: true },
  emberGolem:  { name: '화염 골렘',      title: '불타는 거인',        hp: 2200, spd: 26, r: 15, dmg: 22, xp: 56, ai: 'emberGolem', boss: true },
  sporeLord:      { name: '포자 군주',     title: '버섯숲의 주인',        hp: 1, spd: 30, r: 13, dmg: 1, xp: 40, ai: 'sporeLord', boss: true },
  stoneTurtle:    { name: '바위 거북',     title: '구르는 등껍질',        hp: 1, spd: 24, r: 15, dmg: 1, xp: 40, ai: 'stoneTurtle', boss: true },
  batQueen:       { name: '박쥐 여왕',     title: '어둠의 날개',          hp: 1, spd: 50, r: 11, dmg: 1, xp: 40, ai: 'batQueen', boss: true },
  spiderQueen:    { name: '독거미 여왕',   title: '거미줄 둥지의 어미',   hp: 1, spd: 44, r: 13, dmg: 1, xp: 40, ai: 'spiderQueen', boss: true },
  frostWitch:     { name: '서리 마녀',     title: '얼어붙은 숨결',        hp: 1, spd: 34, r: 11, dmg: 1, xp: 40, ai: 'frostWitch', boss: true },
  clockKnight:    { name: '태엽 기사',     title: '멈추지 않는 톱니',     hp: 1, spd: 40, r: 12, dmg: 1, xp: 40, ai: 'clockKnight', boss: true },
  swampHydra:     { name: '늪지 히드라',   title: '세 머리의 괴물',       hp: 1, spd: 16, r: 16, dmg: 1, xp: 40, ai: 'swampHydra', boss: true },
  shadowAssassin: { name: '그림자 암살자', title: '보이지 않는 칼날',     hp: 1, spd: 60, r: 10, dmg: 1, xp: 40, ai: 'shadowAssassin', boss: true },
  stormSpirit:    { name: '폭풍 정령',     title: '번개를 부르는 자',     hp: 1, spd: 40, r: 12, dmg: 1, xp: 40, ai: 'stormSpirit', boss: true },
  bloodKnight:    { name: '피의 기사',     title: '붉은 초승달',          hp: 1, spd: 48, r: 12, dmg: 1, xp: 40, ai: 'bloodKnight', boss: true },
  crystalGiant:   { name: '수정 거인',     title: '빛을 쪼개는 자',       hp: 1, spd: 22, r: 15, dmg: 1, xp: 40, ai: 'crystalGiant', boss: true },
  lichKing:       { name: '리치 왕',       title: '죽음을 다스리는 자',   hp: 1, spd: 32, r: 12, dmg: 1, xp: 40, ai: 'lichKing', boss: true },
  abyssDragon:    { name: '심연룡',        title: '검은 불꽃의 날개',     hp: 1, spd: 36, r: 16, dmg: 1, xp: 40, ai: 'abyssDragon', boss: true },
  chronomancer:   { name: '시간 술사',     title: '되감기는 시계',        hp: 1, spd: 34, r: 11, dmg: 1, xp: 40, ai: 'chronomancer', boss: true },
  voidKing:       { name: '공허왕 녹스',   title: '할로우딥의 끝',        hp: 1, spd: 44, r: 14, dmg: 1, xp: 40, ai: 'voidKing', boss: true, final: true },
};

/* projectile kinds: [name, radius, light color or null] */
HD.PROJ = [
  ['arrow', 3, null],         // 0 ranger arrow
  ['bolt', 4, '#9be7ff'],     // 1 mage bolt
  ['earrow', 3, null],        // 2 skeleton arrow
  ['orb', 4, '#d06bff'],      // 3 caster orb
  ['bone', 4, '#ffe9b0'],     // 4 boss bone
  ['big', 7, '#ff5a7a'],      // 5 boss big orb (splits)
  ['tear', 4, '#ff5a7a'],     // 6 eye tear
  ['orbit', 4, '#ffd76b'],    // 7 (visual only, orbitals are drawn from player state)
  ['goo', 5, '#7dff8a'],      // 8 slime king goo
  ['rock', 4, '#ffb057'],     // 9 warlord rock / bomb shard
  ['wisp', 4, '#b9a3ff'],     // 10 wraith queen wisp
  ['fire', 5, '#ff7a2f'],     // 11 ember golem fireball
  ['spore', 4, '#d8f57a'],    // 12 spore lord puff
  ['venom', 4, '#a6ff4d'],    // 13 spider venom
  ['ice', 4, '#a5f3ff'],      // 14 frost shard (slows)
  ['gear', 5, '#ffd166'],     // 15 clock knight gear
  ['acid', 5, '#9ef01a'],     // 16 hydra acid
  ['shuriken', 4, '#cfd8ff'], // 17 assassin star
  ['spark', 4, '#9be7ff'],    // 18 storm spark (slows)
  ['crescent', 6, '#ff3b5c'], // 19 blood crescent
  ['crystal', 5, '#e2b6ff'],  // 20 crystal shard (splits)
  ['soul', 4, '#7cf5c8'],     // 21 lich soul
  ['dfire', 5, '#ff9f1c'],    // 22 dragon fire
  ['time', 4, '#ffe9a8'],     // 23 time mote
  ['water', 5, '#4dabf7'],    // 24 hydra water
  ['pbolt', 3, null],         // 25 crossbow bolt (player)
  ['tomem', 3, '#c9a7ff'],    // 26 tome missile (player)
  ['void', 4, '#c77dff'],     // 27 void king orb (bright core so it reads on the dark floor)
  ['vblade', 6, '#e9d5ff'],   // 28 void king sword wave
];
/* boss rush order: ten bosses. early ones are gentle, then it climbs fast toward the final boss (공허왕 녹스).
   the other ten older bosses stay in the code but sit out of the run. */
HD.BOSS_ORDER = ['slimeKing', 'batQueen', 'warlord', 'spiderQueen', 'frostWitch', 'clockKnight', 'stormSpirit', 'bloodKnight', 'lichKing', 'voidKing'];
HD.BOSS_COUNT = HD.BOSS_ORDER.length;
HD.FINAL_BOSS = 'voidKing';
/* health and damage follow one smooth curve. j stretches the old 20-boss curve over 10 bosses, so each step is a bigger jump */
HD.BOSS_ORDER.forEach((k, i) => {
  const d = HD.ENEMIES[k], j = i * 17 / 9;
  d.hp = Math.round(Math.round(1250 * Math.pow(1.15, j) * (1 + 0.06 * j) / 10) * 10 * (k === 'voidKing' ? 1.45 : 1));
  d.dmg = Math.round((8 + 46 * Math.pow(j / 19, 1.3)) * 10) / 10 * (k === 'voidKing' ? 1.3 : 1);
  d.xp = Math.round(60 + i * 14);
  d.order = i;
});
/* difficulty: the host picks one in the lobby. easy is exactly v1.2.0.
   hp/dmg: boss health and hit damage, sm: bullet and move speed, dn: bullets per pattern, rest: pause between patterns,
   warn: how long warnings show, heal: healing after each boss, potion: the free potion after a boss (0 = none),
   inv: invincibility after a hit, regen: regen and life steal, enrage: rage timer scale (0 = never),
   taper: how much the boss multipliers ease off toward boss 20 (late bosses are already hard on their own) */
HD.DIFFS = {
  easy:   { name: '쉬움',   col: '#8ce99a', desc: '예전(v1.2) 그대로. 처음 해 보는 사람용', hp: 1,    dmg: 1,    sm: 1,    dn: 1,    rest: 1,    warn: 1,    dnCap: 1.6, restMin: 0.5,  heal: 0.2,  potion: 0.35, shopHeal: 0.5,  shopMul: 1,   inv: 0.75, regen: 1,   revive: 0.4,  reviveT: 2.2, enrage: 0, taper: 0 , fcap: 0.3 },
  normal: { name: '보통',   col: '#ffd43b', desc: '방심하면 첫 보스한테도 죽어요. 분노 타이머 있음', hp: 1.45, dmg: 1.85, sm: 1.14, dn: 1.4,  rest: 0.62, warn: 0.85, dnCap: 2.0, restMin: 0.42, heal: 0.1,  potion: 0.3,  shopHeal: 0.45, shopMul: 1.2, inv: 0.62, regen: 0.75, revive: 0.35, reviveT: 2.6, enrage: 0.9, taper: 0.7 , fcap: 0.34 },
  hard:   { name: '어려움', col: '#ff922b', desc: '공짜 회복이 거의 없고 탄막이 빽빽해요', hp: 1.75, dmg: 2.2,  sm: 1.22, dn: 1.6,  rest: 0.52, warn: 0.74, dnCap: 2.3, restMin: 0.35, heal: 0.05, potion: 0,    shopHeal: 0.4,  shopMul: 1.5, inv: 0.55, regen: 0.55, revive: 0.3,  reviveT: 3.0, enrage: 0.8, taper: 0.5 , fcap: 0.4 },
  hell:   { name: '지옥',   col: '#ff4d6d', desc: '회복 없음, 두세 대면 끝. 진짜 각오하고', hp: 2.2,  dmg: 3.1,  sm: 1.36, dn: 2.0,  rest: 0.4,  warn: 0.64, dnCap: 2.7, restMin: 0.28, heal: 0,    potion: 0,    shopHeal: 0.35, shopMul: 2,   inv: 0.5,  regen: 0.35, revive: 0.25, reviveT: 3.4, enrage: 0.6, taper: 0.3 , fcap: 0.45 },
};
HD.DIFF_KEYS = ['easy', 'normal', 'hard', 'hell'];
/* co-op scaling, on top of the difficulty: more players = a tougher boss that spreads its attacks over everyone */
HD.partyScale = n => {
  n = Math.max(1, Math.min(4, n | 0)); const k = n - 1;
  return { n, hp: 1 + 0.8 * k, dn: 1 + 0.12 * k, rest: 1 - 0.07 * k, sm: 1 + 0.04 * k, echo: k ? 5.8 - 0.8 * k : 0 };
};
HD.bossFor = floor => HD.BOSS_ORDER[(floor - 1) % HD.BOSS_ORDER.length];

/* ---------- upgrades (level up cards) ---------- */
// icon: [shape, color] drawn procedurally. only: class restriction. fam: weapon family restriction. max: stack limit.
HD.UPGRADES = {
  dmg:    { name: '날카로운 날',   desc: '공격 피해 +20%',              icon: ['blade', '#ff6b6b'], max: 8 },
  aspd:   { name: '빠른 손놀림',   desc: '공격 속도 +15%',              icon: ['bolt', '#ffd166'], max: 6 },
  multi:  { name: '분열',         desc: '투사체 +1 (근접 무기: 범위 +30%, 번개: 연쇄 +1)', icon: ['split', '#8ce99a'], max: 4 },
  hp:     { name: '강인함',       desc: '최대 체력 +25, 체력 전부 회복',  icon: ['heart', '#ff8fa3'], max: 8 },
  spd:    { name: '가벼운 발',     desc: '이동 속도 +10%',              icon: ['boot', '#74c0fc'], max: 4 },
  crit:   { name: '약점 포착',     desc: '치명타 확률 +10%',            icon: ['eye', '#ffa94d'], max: 5 },
  critd:  { name: '처형자',       desc: '치명타 피해 +50%',            icon: ['skull', '#e599f7'], max: 4 },
  pierce: { name: '관통',         desc: '투사체가 적 1명을 더 뚫어요',    icon: ['arrow', '#a5d8ff'], max: 3, fam: ['bow', 'magic'] },
  cleave: { name: '대검',         desc: '근접 무기 범위 +20%, 피해 +10%', icon: ['blade', '#ffe066'], max: 3, fam: ['blade'] },
  cd:     { name: '집중',         desc: '스킬 재사용 시간 -18%',        icon: ['clock', '#91a7ff'], max: 4 },
  regen:  { name: '재생',         desc: '초당 체력 0.35 회복',           icon: ['leaf', '#69db7c'], max: 4 },
  vamp:   { name: '흡혈',         desc: '입힌 피해의 1%만큼 회복 (흡혈은 합쳐서 초당 최대 2)',        icon: ['drop', '#fa5252'], max: 4 },
  burn:   { name: '화염 부여',     desc: '공격이 적을 3초간 불태워요',    icon: ['flame', '#ff922b'], max: 3 },
  orbit:  { name: '수호 구체',     desc: '주위를 도는 구체 +1',          icon: ['orb', '#ffd43b'], max: 4 },
  dash:   { name: '그림자 걸음',   desc: '대시 충전 +1',                icon: ['wing', '#b197fc'], max: 2 },
  magnet: { name: '탐욕',         desc: '줍는 범위 +40%, 골드 +20%',    icon: ['coin', '#fcc419'], max: 3 },
  thorns: { name: '가시 갑옷',     desc: '받는 피해 -8%, 맞으면 주변에 피해', icon: ['shield', '#adb5bd'], max: 3 },
  volley: { name: '속사',         desc: '화살비 화살 +4',               icon: ['arrow', '#ffd8a8'], max: 3, only: ['ranger'] },
  blast:  { name: '연쇄 폭발',     desc: '마력 지팡이 폭발 범위 +40%, 마법 무기 피해 +8%', icon: ['split', '#99e9f2'], max: 3, fam: ['magic'] },
  bulwark:{ name: '철벽',         desc: '방패 돌진 거리 +30%, 돌진 후 1초 무적', icon: ['shield', '#ffe066'], max: 2, only: ['knight'] },
};
HD.UPGRADE_KEYS = Object.keys(HD.UPGRADES);

/* ---------- relics (from chests, one each) ---------- */
HD.RELICS = {
  grail:   { name: '피의 성배',      desc: '입힌 피해의 2% 회복, 최대 체력 +10', icon: ['drop', '#e03131'] },
  berserk: { name: '광전사의 투구',   desc: '체력 50% 이하일 때 피해 +40%',    icon: ['skull', '#ff6b6b'] },
  twin:    { name: '쌍둥이 별',       desc: '투사체 +2 (근접 무기: 범위 +50%)', icon: ['split', '#ffd43b'] },
  glass:   { name: '시간의 모래시계',  desc: '스킬 재사용 시간 -30%',            icon: ['clock', '#74c0fc'] },
  storm:   { name: '번개 반지',       desc: '공격 시 20% 확률로 연쇄 번개',      icon: ['bolt', '#99e9f2'] },
  frost:   { name: '냉기의 손길',     desc: '공격이 적을 느리게 만들어요',       icon: ['eye', '#a5d8ff'] },
  crown:   { name: '황금 왕관',       desc: '골드 2배, 치명타 확률 +8%',        icon: ['coin', '#fcc419'] },
  cloak:   { name: '유령 망토',       desc: '대시 충전 +1, 대시 후 0.6초 무적',  icon: ['wing', '#d0bfff'] },
  meteor:  { name: '별똥별 부적',     desc: '3초마다 근처 적에게 별똥별이 떨어져요', icon: ['flame', '#ffa94d'] },
  seed:    { name: '생명의 씨앗',     desc: '층마다 최대 체력 +8, 즉시 완전 회복', icon: ['leaf', '#8ce99a'] },
};
HD.RELIC_KEYS = Object.keys(HD.RELICS);

/* pickup kinds */
/* pickup kinds (the authoritative list lives in sim.js) */

HD.xpNeed = lv => Math.round(8 + lv * 6 + Math.pow(lv, 1.6) * 2);

/* biomes: colours for procedurally drawn tiles */
HD.BIOMES = [
  { name: '무너진 지하묘지', floor: ['#3a3f52', '#343849', '#40465b'], line: '#2a2d3b', wallTop: '#474c61', wallTop2: '#3e4255', face: ['#2f3242', '#262836'], mortar: '#1c1e28', void: '#0c0d12', dark: 0.62, moss: '#4f6b4a', torch: '#ffb257' },
  { name: '핏빛 심연',      floor: ['#3d2a33', '#36252d', '#44303a'], line: '#2a1b22', wallTop: '#583844', wallTop2: '#4b2f3a', face: ['#331e27', '#28171e'], mortar: '#1a0e13', void: '#0d070a', dark: 0.68, moss: '#7a2f3d', torch: '#ff6b5e' },
];
HD.biomeFor = floor => HD.BIOMES[Math.floor((floor - 1) / 3) % HD.BIOMES.length];
HD.FLOORS_PER_RUN = HD.BOSS_COUNT;
HD.CARDS_PER_BOSS = 3;   // 10 bosses instead of 20, so each one hands out more upgrade cards
