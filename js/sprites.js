/* HOLLOWDEEP — original pixel art, built at runtime from text maps and code */
'use strict';
(function () {
  const PAL = {
    k: '#17121c', w: '#f4efe6', s: '#f0c39b', S: '#c4876a',
    g: '#b3bccb', G: '#6c7487', h: '#8a93a6',
    b: '#8a5a34', B: '#553620', y: '#f7cf4a', Y: '#b8862b',
    r: '#d9434f', R: '#8f2433', p: '#7d4fd6', P: '#4e2f96', v: '#e2b6ff',
    m: '#6ee07a', M: '#2f9a4a', n: '#c4ffbc', t: '#ece4cf', T: '#a99f86',
    q: '#4a3f5c', e: '#ff4d6d', j: '#86b84f', J: '#527d2c', u: '#74c0fc', o: '#ff9f43',
  };

  const MAPS = {
    knight: [
      '.....kk.....', '....kcck....', '...kkcckk...', '..kggggggk..', '..kgGGGGgk..',
      '..kgkkkkwk..', '..kggggggk..', '.kkhGggGhkk.', 'kgkcccccckgk', 'kgkcCyyCckgk',
      'kkkcccccckkk', '.kkGhhhhGkk.', '..kGggggGk..'],
    ranger: [
      '....kkkk....', '...kcccck...', '..kcccccck..', '..kccCsssk..', '..kcCssksk..',
      '..kcCSsssk..', '...kcCSSk...', '..kcbbbbbck.', '.kccbBbbbck.', '.kcCbyBbbsk.',
      '.kcCbbbbbk..', '..kCBBBBBk..', '...kBbbBk...'],
    mage: [
      '.....kk.....', '....kcck....', '....kcCk....', '...kccCck...', '..kccccCck..',
      '.kkCCCCCCkk.', '..ksssssk...', '..ksssksk...', '..kwwwwwk...', '.kcwwwwwck..',
      '.kccwwwcyk..', '.kcCcccCck..', '.kCCCCCCCk..'],
    skel: [
      '....kkkk....', '...kttttk...', '..kttttttk..', '..ktttkkek..', '..kttttttk..',
      '...kTkTkk...', '....kttk....', '..kkTttTkk..', '.ktkkttkktk.', '.kk.kTTk.kk.',
      '....kttk....', '...kTkkTk...', '...kt..tk...'],
    brute: [
      '....kkkkkk....', '...kjjjjjjk...', '..kjjjjjjjjk..', '.kjjjkjjjkjjk.', 'kjjjjjjjjjjjjk',
      '.kjjwjjjjwjjk.', '..kjjjjjjjjk..', '.kkbbbbbbbbkk.', 'kjkbBbbbbBbkjk', 'kjkbbbyybbbkjk',
      'kjkbbbbbbbbkjk', '.kkBBBBBBBBkk.', '..kbbbbbbbbk..', '..kBBk..kBBk..'],
    cult: [
      '....kkkk....', '...kppppk...', '..kppppppk..', '..kpkkkkpk..', '..kpkkvkvk..',
      '..kpkkkkpk..', '..kPppppPk..', '.kpPppppPpk.', 'kvkpppppppk.', '.kkpPpppPpk.',
      '..kpPpppPk..', '..kpPpppPpk.', '.kpPPpppPPpk'],
    slime: [
      '............', '....kkkk....', '...kmnnmk...', '..kmnmmmmk..', '.kmmmmmmmmk.',
      '.kmmkmmkmmk.', '.kmmmmmmmmk.', '.kMmmmmmmMk.', '..kMMMMMMk..', '...kkkkkk...'],
    slime2: [
      '............', '............', '...kkkkkk...', '..kmnnmmmk..', '.kmnmmmmmmk.',
      'kmmkmmmkmmmk', 'kmmmmmmmmmmk', 'kMmmmmmmmmMk', '.kMMMMMMMMk.', '..kkkkkkkk..'],
    bat1: [
      'kk..........kk', 'kqk........kqk', 'kqqk.k..k.kqqk', 'kqqqkqkkqkqqqk',
      '.kqqqrqqrqqqk.', '..kkqqqqqqkk..', '....kqkkqk....', '..............'],
    bat2: [
      '..............', '.....k..k.....', '....kqkkqk....', '..kkqqqqqqkk..',
      '.kqqqrqqrqqqk.', 'kqqqkqqqqkqqqk', 'kqqk.kqqk.kqqk', 'kk....kk....kk'],
    chest: [
      '............', '.kkkkkkkkkk.', 'kbbbbbbbbbbk', 'kbBBBBBBBBbk', 'kkkkkyykkkkk',
      'kbbbbyybbbbk', 'kbbbbbbbbbbk', 'kBbbbbbbbbBk', 'kBBBBBBBBBBk', '.kkkkkkkkkk.'],
    chestOpen: [
      '.kkkkkkkkkk.', 'kBBBBBBBBBBk', 'kbbbbbbbbbbk', '.kkkkkkkkkk.', 'kkkkkkkkkkkk',
      'kyqqqqqqqqyk', 'kbbbbbbbbbbk', 'kBbbbbbbbbBk', 'kBBBBBBBBBBk', '.kkkkkkkkkk.'],
    potion: ['..kkk..', '..kwk..', '..kbk..', '.kkrkk.', 'krrwrrk', 'krrrrrk', 'kRrrrRk', '.kRRRk.', '..kkk..'],
    coin: ['.kkkk.', 'kyyyYk', 'kywyYk', 'kyyyYk', 'kYYYYk', '.kkkk.'],
    gem: ['..k..', '.kxk.', 'kxwXk', 'kxxXk', '.kXk.', '..k..'],
  };
  const LEGS = {
    knight: [['..kGk..kGk..', '..kgk..kgk..', '..kkk..kkk..'], ['..kGk..kGk..', '..kgk..kkk..', '..kkk.......'], ['..kGk..kGk..', '..kkk..kgk..', '.......kkk..']],
    ranger: [['...kbk.kbk..', '...kbk.kbk..', '...kkk.kkk..'], ['...kbk.kbk..', '...kbk.kkk..', '...kkk......'], ['...kbk.kbk..', '...kkk.kbk..', '.......kkk..']],
    mage: [['..kcccccck..', '..kCCCCCCk..', '..kkkkkkkk..'], ['..kcccccck..', '..kCCCCCk...', '..kkkk.kkk..'], ['..kcccccck..', '...kCCCCCk..', '..kkk.kkkk..']],
    skel: [['...kt..tk...', '...kt..tk...', '..kk...kk...'], ['...kt..tk...', '...kt..kk...', '..kk........'], ['...kt..tk...', '...kk..tk...', '.......kk...']],
    brute: [['..kjjk..kjjk..', '..kjjk..kjjk..', '..kkkk..kkkk..'], ['..kjjk..kjjk..', '..kjjk..kkkk..', '..kkkk........'], ['..kjjk..kjjk..', '..kkkk..kjjk..', '........kkkk..']],
    cult: [['.kPPPPPPPPk.', '..kkkkkkkk..', '............'], ['.kPPPPPPPPk.', '..kkkkkkkk..', '............'], ['.kPPPPPPPPk.', '..kkkkkkkk..', '............']],
  };

  const ICONS = {
    blade: ['.......kk', '......kwk', '.....kwxk', '....kwxk.', '.k.kwxk..', '.kkwxk...', '..kxk....', '.kXkk....', 'kXk......'],
    bolt: ['....kkkk.', '...kxxk..', '..kxxk...', '.kxxxkkk.', '.kkkxxxk.', '...kxxk..', '..kxxk...', '.kxk.....', '.kk......'],
    split: ['....k....', '...kxk...', '...kxk...', '.k.kxk.k.', 'kxkkxkkxk', '.kxkxkxk.', '..kxxxk..', '...kxk...', '....k....'],
    heart: ['.........', '.kk...kk.', 'kxwk.kxxk', 'kxxxkxxXk', 'kxxxxxxXk', '.kxxxxXk.', '..kxxXk..', '...kXk...', '....k....'],
    boot: ['..kkkk...', '..kxxk...', '..kxxk...', '..kxxk...', '..kxxkk..', '..kxxxxk.', '.kxxxxxxk', '.kXXXXXXk', '.kkkkkkkk'],
    eye: ['.........', '...kkk...', '.kkwwwkk.', 'kwwkxkwwk', 'kwkxkxkwk', 'kwwkxkwwk', '.kkwwwkk.', '...kkk...', '.........'],
    skull: ['..kkkkk..', '.kxxxxxk.', 'kxxxxxxxk', 'kxkkxkkxk', 'kxkkxkkxk', 'kxxxkxxxk', '.kxxxxxk.', '..kxkxk..', '..kkkkk..'],
    arrow: ['......kkk', '......kwk', '.....kxkk', '....kxk..', '...kxk...', 'k.kxk....', 'kxkk.....', 'kxxk.....', 'kkkk.....'],
    clock: ['..kkkkk..', '.kxxxxxk.', 'kxxwkxxxk', 'kxxxkxxxk', 'kxxxkkkxk', 'kxxxxxxxk', 'kxxxxxxXk', '.kXxxxXk.', '..kkkkk..'],
    leaf: ['......kkk', '....kkxxk', '...kxxwxk', '..kxxwxxk', '.kxxwxxk.', '.kxwxxk..', '.kwxkk...', 'kwkk.....', 'kk.......'],
    drop: ['....k....', '...kxk...', '...kxk...', '..kxxxk..', '.kxwxxxk.', '.kwxxxxk.', '.kxxxxXk.', '..kXXXk..', '...kkk...'],
    flame: ['....k....', '...kxk...', '..kxxk.k.', '.kxxwxkxk', '.kxwwxxxk', 'kxxwwwxxk', 'kxwwwwwxk', '.kxwwwxk.', '..kkkkk..'],
    orb: ['..kkkkk..', '.kxxxxxk.', 'kxwwxxxxk', 'kxwxxxxxk', 'kxxxxxxxk', 'kxxxxxxXk', 'kxxxxxXXk', '.kxXXXXk.', '..kkkkk..'],
    wing: ['k........', 'kxk......', 'kxxkk....', 'kxwxxkk..', '.kxwxxxkk', '.kxxwxxxk', '..kxxxxk.', '...kxxk..', '....kk...'],
    coin: ['..kkkkk..', '.kxxxxxk.', 'kxxwwwxXk', 'kxwxxxxXk', 'kxwxxxxXk', 'kxxwwwxXk', 'kxxxxxxXk', '.kXXXXXk.', '..kkkkk..'],
    shield: ['kkkkkkkkk', 'kxxxwxxxk', 'kxxxwxxxk', 'kwwwwwwwk', 'kxxxwxxXk', '.kxxwxXk.', '.kxxwxXk.', '..kxwXk..', '...kkk...'],
  };

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 1) { r *= f; g *= f; b *= f; } else { r += (255 - r) * (f - 1); g += (255 - g) * (f - 1); b += (255 - b) * (f - 1); }
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  HD.shade = shade;

  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  HD.mkCanvas = mk;

  function build(rows, extra) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    const [c, x] = mk(w, h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const ch = rows[y][i];
      if (!ch || ch === '.' || ch === ' ') continue;
      const col = (extra && extra[ch]) || PAL[ch];
      if (!col) continue;
      x.fillStyle = col; x.fillRect(i, y, 1, 1);
    }
    return c;
  }

  // white silhouette for hit flashes
  function silhouette(src, color) {
    const [c, x] = mk(src.width, src.height);
    x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color || '#fff'; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  HD.silhouette = silhouette;

  const cache = new Map();
  function flipped(src) { const [c, x] = mk(src.width, src.height); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }

  /* character frames: name, colourIdx (for players), frame 0..2, flip */
  HD.charSprite = function (name, colorIdx, frame, flip, white) {
    const key = name + '|' + colorIdx + '|' + frame + '|' + (flip ? 1 : 0) + (white ? 'w' : '');
    let c = cache.get(key); if (c) return c;
    if (white) { c = silhouette(HD.charSprite(name, colorIdx, frame, flip, false), white === true ? '#ffffff' : white); cache.set(key, c); return c; }
    if (flip) { c = flipped(HD.charSprite(name, colorIdx, frame, false)); cache.set(key, c); return c; }
    let extra = null;
    if (colorIdx >= 0) { const pc = HD.PCOLORS[colorIdx % 4]; extra = { c: pc.c, C: pc.d }; }
    else if (name === 'knight' || name === 'ranger' || name === 'mage') extra = { c: '#888', C: '#555' };
    const legs = LEGS[name] ? LEGS[name][frame % 3] : [];
    c = build(MAPS[name].concat(legs), extra);
    cache.set(key, c); return c;
  };

  HD.sprite = function (name, opts) {
    const key = name + '|' + (opts ? JSON.stringify(opts) : '');
    let c = cache.get(key); if (c) return c;
    if (opts && opts.flip) { c = flipped(HD.sprite(name, Object.assign({}, opts, { flip: false }))); }
    else if (opts && opts.white) { c = silhouette(HD.sprite(name, Object.assign({}, opts, { white: false })), opts.white); }
    else if (name === 'gem') { const col = (opts && opts.col) || '#5ce1e6'; c = build(MAPS.gem, { x: col, X: shade(col, 0.6) }); }
    else if (DRAW[name]) c = DRAW[name](opts || {});
    else c = build(MAPS[name]);
    cache.set(key, c); return c;
  };

  HD.icon = function (shape, color, scale) {
    const key = 'icon|' + shape + '|' + color + '|' + (scale || 1);
    let c = cache.get(key); if (c) return c;
    const base = build(ICONS[shape] || ICONS.orb, { x: color, X: shade(color, 0.6) });
    if (!scale || scale === 1) c = base; else { const [cc, xx] = mk(9 * scale, 9 * scale); xx.drawImage(base, 0, 0, 9 * scale, 9 * scale); c = cc; }
    cache.set(key, c); return c;
  };

  /* ---------- procedural sprites ---------- */
  function disc(x, cx, cy, r, col) { x.fillStyle = col; for (let yy = Math.floor(cy - r); yy <= cy + r; yy++) for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) { if ((xx - cx + 0.5) ** 2 + (yy - cy + 0.5) ** 2 <= r * r) x.fillRect(xx, yy, 1, 1); } }
  function ell(x, cx, cy, rx, ry, col) { x.fillStyle = col; for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++) for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) { if (((xx - cx + 0.5) / rx) ** 2 + ((yy - cy + 0.5) / ry) ** 2 <= 1) x.fillRect(xx, yy, 1, 1); } }
  function outline(c, col) { // adds a 1px outline around opaque pixels
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
    const [o, x] = mk(w, h); x.fillStyle = col || PAL.k;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      if (src[(y * w + i) * 4 + 3] > 0) continue;
      const n = (dx, dy) => { const X = i + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && src[(Y * w + X) * 4 + 3] > 0; };
      if (n(1, 0) || n(-1, 0) || n(0, 1) || n(0, -1)) x.fillRect(i, y, 1, 1);
    }
    x.drawImage(c, 0, 0); return o;
  }

  const DRAW = {
    boneLord() {
      const [c, x] = mk(34, 38);
      // cape
      x.fillStyle = '#3b1f5c'; x.fillRect(5, 14, 24, 20); x.fillStyle = '#2a1442'; for (let i = 0; i < 24; i += 3) x.fillRect(5 + i, 30 + (i % 2), 2, 5);
      // legs
      x.fillStyle = '#ece4cf'; x.fillRect(11, 30, 4, 7); x.fillRect(19, 30, 4, 7); x.fillStyle = '#a99f86'; x.fillRect(11, 35, 5, 2); x.fillRect(19, 35, 5, 2);
      // armour torso
      ell(x, 17, 23, 10, 9, '#4b4f63'); ell(x, 17, 22, 8, 7, '#6c7487');
      x.fillStyle = '#ece4cf'; for (let i = 0; i < 4; i++) x.fillRect(12, 18 + i * 3, 10, 1);
      x.fillStyle = '#17121c'; x.fillRect(16, 17, 2, 12);
      // pauldrons with spikes
      disc(x, 7, 17, 5, '#5b6178'); disc(x, 27, 17, 5, '#5b6178'); disc(x, 7, 16, 3.5, '#8a93a6'); disc(x, 27, 16, 3.5, '#8a93a6');
      x.fillStyle = '#ece4cf'; x.fillRect(3, 10, 2, 4); x.fillRect(29, 10, 2, 4); x.fillRect(6, 9, 2, 4); x.fillRect(26, 9, 2, 4);
      // skull
      ell(x, 17, 9, 7, 7, '#ece4cf'); x.fillStyle = '#ece4cf'; x.fillRect(12, 12, 10, 4);
      x.fillStyle = '#a99f86'; x.fillRect(12, 15, 10, 1);
      x.fillStyle = '#17121c'; x.fillRect(13, 8, 3, 3); x.fillRect(19, 8, 3, 3); x.fillRect(16, 11, 2, 2);
      x.fillStyle = '#ff3b5c'; x.fillRect(14, 9, 1, 1); x.fillRect(20, 9, 1, 1);
      x.fillStyle = '#17121c'; for (let i = 13; i < 22; i += 2) x.fillRect(i, 14, 1, 2);
      // crown
      x.fillStyle = '#f7cf4a'; x.fillRect(11, 2, 13, 3); for (let i = 0; i < 4; i++) x.fillRect(11 + i * 4, 0, 2, 2);
      x.fillStyle = '#d9434f'; x.fillRect(17, 3, 1, 1); x.fillStyle = '#b8862b'; x.fillRect(11, 4, 13, 1);
      return outline(c);
    },
    abyssEye() {
      const [c, x] = mk(36, 36);
      ell(x, 18, 18, 15, 14, '#3a1630'); ell(x, 18, 17, 13, 12, '#5c2149'); ell(x, 15, 13, 6, 4, '#7a2f61');
      ell(x, 18, 18, 9, 8, '#f4efe6'); ell(x, 18, 19, 9, 6, '#e3d6cf');
      for (let i = 0; i < 7; i++) { x.fillStyle = '#d9434f'; x.fillRect(9 + i * 2 + (i % 2), 16 + (i * 3) % 5, 2, 1); }
      return outline(c, '#0d070a');
    },
    slimeKing() {
      const [c, x] = mk(40, 34);
      ell(x, 20, 23, 18, 10, '#2f9a4a'); ell(x, 20, 21, 17, 10, '#6ee07a'); ell(x, 20, 16, 12, 8, '#6ee07a');
      ell(x, 20, 26, 14, 4, '#4fc463');
      ell(x, 14, 12, 4, 3, '#c4ffbc'); x.fillStyle = '#f4ffe9'; x.fillRect(12, 11, 2, 1);
      x.fillStyle = '#2f9a4a'; x.fillRect(5, 29, 3, 3); x.fillRect(32, 29, 3, 2); x.fillRect(20, 31, 2, 2);
      // eyes and grin
      x.fillStyle = '#17121c'; x.fillRect(13, 17, 3, 5); x.fillRect(24, 17, 3, 5);
      x.fillStyle = '#ffffff'; x.fillRect(13, 17, 1, 2); x.fillRect(24, 17, 1, 2);
      x.fillStyle = '#17121c'; x.fillRect(16, 25, 8, 1); x.fillRect(15, 24, 1, 1); x.fillRect(24, 24, 1, 1);
      x.fillStyle = '#c4ffbc'; x.fillRect(18, 25, 1, 1); x.fillRect(21, 25, 1, 1);
      // a little gold crown sunk into the goo
      x.fillStyle = '#f7cf4a'; x.fillRect(13, 4, 14, 4); for (let i = 0; i < 4; i++) x.fillRect(13 + i * 4, 1, 2, 3);
      x.fillStyle = '#b8862b'; x.fillRect(13, 7, 14, 1);
      x.fillStyle = '#d9434f'; x.fillRect(19, 5, 2, 1); x.fillStyle = '#74c0fc'; x.fillRect(15, 5, 1, 1); x.fillRect(24, 5, 1, 1);
      return outline(c);
    },
    warlord() {
      const [c, x] = mk(36, 36);
      // cape
      x.fillStyle = '#8f2433'; x.fillRect(8, 13, 20, 17); x.fillStyle = '#5e1622'; for (let i = 0; i < 20; i += 3) x.fillRect(8 + i, 28 + (i % 2), 2, 4);
      // legs and boots
      x.fillStyle = '#527d2c'; x.fillRect(12, 27, 5, 6); x.fillRect(20, 27, 5, 6);
      x.fillStyle = '#553620'; x.fillRect(11, 32, 7, 3); x.fillRect(19, 32, 7, 3);
      // leather armour with belt
      ell(x, 18, 21, 10, 8, '#553620'); ell(x, 18, 20, 8, 6, '#8a5a34');
      x.fillStyle = '#b8862b'; x.fillRect(10, 23, 17, 2); x.fillStyle = '#f7cf4a'; x.fillRect(17, 23, 3, 2);
      x.fillStyle = '#ece4cf'; x.fillRect(12, 17, 2, 2); x.fillRect(22, 17, 2, 2);
      // big arms
      disc(x, 7, 20, 4, '#86b84f'); disc(x, 29, 20, 4, '#86b84f'); disc(x, 7, 19, 2.5, '#a6d46a'); disc(x, 29, 19, 2.5, '#a6d46a');
      // head, ears, eyes, tusks
      ell(x, 18, 11, 8, 6, '#86b84f');
      x.fillStyle = '#86b84f'; x.fillRect(6, 9, 4, 2); x.fillRect(4, 8, 2, 2); x.fillRect(26, 9, 4, 2); x.fillRect(30, 8, 2, 2);
      x.fillStyle = '#ffe066'; x.fillRect(14, 11, 3, 2); x.fillRect(20, 11, 3, 2); x.fillStyle = '#d9434f'; x.fillRect(15, 11, 1, 2); x.fillRect(21, 11, 1, 2);
      x.fillStyle = '#17121c'; x.fillRect(15, 15, 7, 1); x.fillStyle = '#f4efe6'; x.fillRect(14, 14, 1, 3); x.fillRect(22, 14, 1, 3);
      // horned iron helmet
      ell(x, 18, 6, 8, 4, '#6c7487'); x.fillStyle = '#6c7487'; x.fillRect(10, 6, 17, 2); x.fillStyle = '#b3bccb'; x.fillRect(13, 3, 6, 1); x.fillStyle = '#4b4f63'; x.fillRect(10, 8, 17, 1);
      x.fillStyle = '#ece4cf'; x.fillRect(8, 3, 2, 4); x.fillRect(7, 1, 2, 3); x.fillRect(26, 3, 2, 4); x.fillRect(27, 1, 2, 3);
      // war axe
      x.fillStyle = '#553620'; x.fillRect(31, 7, 2, 21);
      x.fillStyle = '#8a93a6'; x.fillRect(32, 5, 3, 9); x.fillRect(29, 6, 2, 7); x.fillStyle = '#e9eef5'; x.fillRect(34, 6, 1, 7);
      return outline(c);
    },
    wraithQueen() {
      const [c, x] = mk(34, 38);
      // ragged ghostly robe that thins out at the bottom
      for (let y = 15; y < 37; y++) {
        const w = Math.max(2, 11 - Math.floor((y - 15) * 0.42)), o = Math.round(Math.sin(y * 0.55) * 1.5);
        x.fillStyle = y % 4 === 0 ? '#3b2373' : '#4e2f96'; x.fillRect(17 - w + o, y, w * 2, 1);
      }
      x.fillStyle = '#7d4fd6'; for (let i = 0; i < 5; i++) x.fillRect(9 + i * 4, 26 + (i % 2) * 3, 1, 6);
      // shoulders and outstretched arms
      ell(x, 17, 17, 9, 6, '#7d4fd6'); ell(x, 17, 16, 7, 4, '#9a72e6');
      x.fillStyle = '#7d4fd6'; x.fillRect(3, 15, 7, 3); x.fillRect(24, 15, 7, 3);
      x.fillStyle = '#e2b6ff'; x.fillRect(2, 16, 2, 3); x.fillRect(30, 16, 2, 3); x.fillRect(1, 18, 1, 2); x.fillRect(32, 18, 1, 2);
      // hood with a dark face and cold eyes
      ell(x, 17, 9, 7, 7, '#3b2373'); ell(x, 17, 10, 5, 5, '#120b1e');
      x.fillStyle = '#9be7ff'; x.fillRect(14, 9, 2, 2); x.fillRect(19, 9, 2, 2); x.fillStyle = '#ffffff'; x.fillRect(14, 9, 1, 1); x.fillRect(19, 9, 1, 1);
      x.fillStyle = '#9be7ff'; x.fillRect(16, 13, 3, 1);
      // spiked crown of pale bone
      x.fillStyle = '#e2b6ff'; for (let i = 0; i < 5; i++) x.fillRect(11 + i * 3, i % 2 ? 1 : 0, 2, i % 2 ? 3 : 4);
      x.fillStyle = '#b9a3ff'; x.fillRect(11, 3, 14, 1);
      return outline(c, '#120b1e');
    },
    emberGolem() {
      const [c, x] = mk(44, 40);
      // stumpy legs
      x.fillStyle = '#2b252a'; x.fillRect(12, 29, 8, 10); x.fillRect(24, 29, 8, 10);
      x.fillStyle = '#3d353b'; x.fillRect(13, 29, 5, 8); x.fillRect(25, 29, 5, 8);
      // boulder torso
      ell(x, 22, 20, 15, 12, '#2b252a'); ell(x, 22, 19, 13, 10, '#4a4148'); ell(x, 18, 15, 6, 4, '#5c535a');
      // fists
      disc(x, 6, 23, 6, '#2b252a'); disc(x, 38, 23, 6, '#2b252a'); disc(x, 6, 22, 4.5, '#4a4148'); disc(x, 38, 22, 4.5, '#4a4148');
      // small head sunk between the shoulders
      ell(x, 22, 7, 7, 6, '#2b252a'); ell(x, 22, 7, 5, 4, '#4a4148');
      x.fillStyle = '#ffd36b'; x.fillRect(18, 6, 3, 2); x.fillRect(24, 6, 3, 2); x.fillStyle = '#fff6d0'; x.fillRect(19, 6, 1, 1); x.fillRect(25, 6, 1, 1);
      // glowing lava cracks
      x.fillStyle = '#ff7a2f';
      [[14, 13, 1, 4], [15, 16, 3, 1], [18, 17, 1, 5], [28, 12, 1, 3], [28, 14, 3, 1], [30, 15, 1, 6], [22, 25, 1, 4], [3, 21, 4, 1], [37, 24, 4, 1], [13, 33, 1, 3], [29, 32, 1, 3]].forEach(r => x.fillRect(r[0], r[1], r[2], r[3]));
      disc(x, 22, 19, 3, '#ff7a2f'); disc(x, 22, 19, 2, '#ffd36b'); x.fillStyle = '#fff6d0'; x.fillRect(22, 18, 1, 1);
      return outline(c, '#0d070a');
    },
    torch(o) {
      const [c, x] = mk(7, 12); const f = o.f || 0;
      x.fillStyle = '#553620'; x.fillRect(3, 6, 2, 6); x.fillStyle = '#8a5a34'; x.fillRect(2, 6, 4, 2);
      const fl = [[3, 1, 2, 5], [2, 2, 4, 4], [3, 0, 2, 3]][f % 3];
      x.fillStyle = '#ff7a2f'; x.fillRect(fl[0] - 1, fl[1] + 1, fl[2] + 1, fl[3]);
      x.fillStyle = '#ffd36b'; x.fillRect(fl[0], fl[1] + 2, fl[2] - 1, fl[3] - 2);
      x.fillStyle = '#fff6d0'; x.fillRect(3, 3 + (f % 2), 1, 2);
      return c;
    },
    bars() {
      const [c, x] = mk(16, 28);
      x.fillStyle = '#17121c'; x.fillRect(0, 0, 16, 3); x.fillRect(0, 25, 16, 3);
      x.fillStyle = '#6c7487'; x.fillRect(0, 1, 16, 1); x.fillRect(0, 26, 16, 1);
      for (let i = 1; i < 16; i += 4) { x.fillStyle = '#17121c'; x.fillRect(i, 0, 3, 28); x.fillStyle = '#9aa3b6'; x.fillRect(i + 1, 1, 1, 26); }
      x.fillStyle = '#b3bccb'; for (let i = 1; i < 16; i += 4) x.fillRect(i + 1, 2, 1, 1);
      return c;
    },
    stairs() {
      const [c, x] = mk(16, 16);
      x.fillStyle = '#05050a'; x.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 5; i++) { const sh = 70 - i * 13; x.fillStyle = `rgb(${sh},${sh + 4},${sh + 18})`; x.fillRect(1 + i, 2 + i * 3, 14 - i * 2, 2); x.fillStyle = `rgb(${sh - 20},${sh - 18},${sh - 8})`; x.fillRect(1 + i, 4 + i * 3, 14 - i * 2, 1); }
      x.fillStyle = '#17121c'; x.strokeStyle = '#17121c'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
      return c;
    },
    relic(o) {
      const def = HD.RELICS[o.id] || { icon: ['orb', '#fff'] };
      const [c, x] = mk(13, 13);
      disc(x, 6.5, 6.5, 6.5, '#17121c'); disc(x, 6.5, 6.5, 5.5, '#2b2440');
      x.drawImage(HD.icon(def.icon[0], def.icon[1]), 2, 2);
      return c;
    },
    shadow(o) {
      const w = o.w || 10, h = o.h || 4; const [c, x] = mk(w, h);
      ell(x, w / 2, h / 2, w / 2, h / 2, 'rgba(0,0,0,0.35)'); return c;
    },
    bow() { return build(['..kk..', '.kbk..', 'kb.kk.', 'kb..wk', 'kb..wk', 'kb.kk.', '.kbk..', '..kk..']); },
    sword() { return build(['.........kk', '........kwk', '.......kwgk', '......kwgk.', '.....kwgk..', '.kk.kwgk...', '.kykwgk....', '..kygk.....', '.kBkyk.....', 'kBk.kk.....', 'kk.........']); },
    staff() { return build(['....kkk', '...kuuk', '...kuwk', '...kkkk', '..kbk..', '.kbk...', 'kbk....', 'kk.....']); },
    tomb() { return build(['..kkkk..', '.kggggk.', 'kgGGGGgk', 'kgGkkGgk', 'kgGGGGgk', 'kgGkkGgk', 'kgggggGk', 'kkkkkkkk']); },
  };

  // shared with bossart.js, which adds the newer bosses, weapons and item icons
  HD._spr = { DRAW, ICONS, mk, disc, ell, outline, build, PAL, shade, silhouette, flipped };

  /* ---------- tiles (per biome) ---------- */
  HD.buildTiles = function (biome, seed) {
    const R = HD.rng(seed || 7);
    const T = HD.T, tiles = {};
    // floor variants
    tiles.floor = [];
    for (let v = 0; v < 6; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = biome.floor[0]; x.fillRect(0, 0, T, T);
      // stone slabs
      const split = v % 2 ? 8 : 0;
      x.fillStyle = shade(biome.floor[0], 0.84); x.fillRect(0, 0, T, 1); x.fillRect(0, 8, T, 1); x.fillRect(split ? 4 : 10, 1, 1, 7); x.fillRect(split ? 12 : 3, 9, 1, 7);
      for (let i = 0; i < 18; i++) { x.fillStyle = R.chance(0.5) ? biome.floor[1] : biome.floor[2]; x.fillRect(R.int(0, T - 2), R.int(1, T - 2), R.int(1, 2), 1); }
      if (v === 4) { x.fillStyle = biome.moss; for (let i = 0; i < 5; i++) x.fillRect(R.int(2, 12), R.int(2, 12), 2, 1); }
      if (v === 5) { x.fillStyle = biome.line; x.fillRect(5, 3, 1, 3); x.fillRect(6, 5, 2, 1); x.fillRect(8, 6, 1, 4); x.fillRect(9, 9, 2, 1); }
      tiles.floor.push(c);
    }
    // wall top (cap) — what you see on top of a wall block
    tiles.top = [];
    for (let v = 0; v < 3; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = biome.wallTop; x.fillRect(0, 0, T, T);
      x.fillStyle = biome.wallTop2; for (let i = 0; i < 10; i++) x.fillRect(R.int(0, 14), R.int(0, 14), 2, 1);
      x.fillStyle = shade(biome.wallTop, 1.12); x.fillRect(R.int(1, 10), R.int(1, 10), 3, 1);
      tiles.top.push(c);
    }
    // wall face (bricks) — the front side, visible when the tile below is open floor
    tiles.face = [];
    for (let v = 0; v < 3; v++) {
      const [c, x] = mk(T, HD.WALL_H);
      x.fillStyle = biome.face[0]; x.fillRect(0, 0, T, HD.WALL_H);
      x.fillStyle = biome.mortar;
      for (let row = 0; row < 3; row++) { const y = row * 4; x.fillRect(0, y + 3, T, 1); const off = (row + v) % 2 ? 4 : 0; for (let i = off; i < T; i += 8) x.fillRect(i, y, 1, 3); }
      x.fillStyle = biome.face[1]; x.fillRect(0, HD.WALL_H - 2, T, 2);
      x.fillStyle = shade(biome.face[0], 1.25); for (let i = 0; i < 4; i++) x.fillRect(R.int(1, 14), R.int(0, 2) * 4 + 1, 2, 1);
      if (v === 2) { x.fillStyle = biome.moss; x.fillRect(R.int(2, 10), 0, 3, 2); x.fillRect(R.int(2, 12), 2, 1, 3); }
      tiles.face.push(c);
    }
    // edge of the top cap that meets the dark void / floor (gives the block a rim)
    return tiles;
  };
})();
