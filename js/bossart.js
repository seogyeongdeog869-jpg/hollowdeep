/* HOLLOWDEEP — original pixel art for the 14 newer bosses, every weapon, gear icons and the merchant.
   Drawn with code at startup (no image files). */
'use strict';
(function () {
  const { DRAW, ICONS, mk, disc, ell, outline, build } = HD._spr;
  const R = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const L = (x, c, x0, y0, x1, y1, t) => { // thick pixel line
    x.fillStyle = c; t = t || 1;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const px = Math.round(x0 + (x1 - x0) * i / n - (t - 1) / 2), py = Math.round(y0 + (y1 - y0) * i / n - (t - 1) / 2); x.fillRect(px, py, t, t); }
  };
  const K = '#17121c';

  Object.assign(DRAW, {
    /* 2 — spore lord: a towering toadstool with a sleepy, glowing face */
    sporeLord() {
      const [c, x] = mk(38, 38);
      // stalk and frilly skirt
      ell(x, 19, 28, 8, 9, '#d8c9a8'); ell(x, 19, 28, 6, 8, '#efe4c8');
      for (let i = 0; i < 7; i++) R(x, '#b9a785', 12 + i * 2, 21 + (i % 2), 1, 3);
      R(x, '#8a7a5a', 12, 35, 15, 2);
      // little root feet
      ell(x, 11, 35, 4, 2, '#b9a785'); ell(x, 27, 35, 4, 2, '#b9a785');
      // face on the stalk
      R(x, K, 15, 26, 3, 2); R(x, K, 21, 26, 3, 2); R(x, '#c3f75a', 16, 26, 1, 1); R(x, '#c3f75a', 22, 26, 1, 1);
      R(x, '#8a5a34', 18, 30, 3, 1);
      // huge cap
      ell(x, 19, 14, 18, 10, '#5b1f4a'); ell(x, 19, 13, 17, 9, '#9c2f6e'); ell(x, 15, 9, 9, 4, '#c0478c');
      R(x, '#5b1f4a', 2, 18, 35, 2);
      // gills under the cap
      for (let i = 4; i < 35; i += 2) R(x, '#e7c6a0', i, 20, 1, 2);
      // pale spots
      [[9, 11, 3], [19, 7, 2.5], [28, 12, 3], [14, 16, 2], [24, 17, 1.8], [33, 16, 1.5]].forEach(d => { disc(x, d[0], d[1], d[2], '#f6e3f2'); disc(x, d[0] - 0.5, d[1] - 0.5, d[2] * 0.5, '#ffffff'); });
      return outline(c, '#120a10');
    },
    /* 4 — stone turtle: mossy hexagon shell, a beaked head and stubby legs */
    stoneTurtle() {
      const [c, x] = mk(46, 34);
      // legs
      [[8, 26], [36, 26], [12, 30], [32, 30]].forEach(p => { ell(x, p[0], p[1], 4, 3, '#6b7f5a'); ell(x, p[0], p[1] - 1, 3, 2, '#8aa070'); });
      // head with beak
      ell(x, 40, 17, 6, 5, '#6b7f5a'); ell(x, 40, 16, 5, 4, '#8aa070'); R(x, '#d9b75a', 44, 17, 2, 2); R(x, K, 41, 14, 2, 2); R(x, '#fff6d0', 41, 14, 1, 1);
      // shell
      ell(x, 21, 18, 18, 13, '#3d4636'); ell(x, 21, 17, 17, 12, '#6a7563'); ell(x, 21, 15, 14, 9, '#848f7b');
      // hex plates
      const hex = (cx, cy) => { R(x, '#4f594a', cx - 3, cy - 4, 6, 1); R(x, '#4f594a', cx - 3, cy + 3, 6, 1); R(x, '#4f594a', cx - 4, cy - 3, 1, 6); R(x, '#4f594a', cx + 3, cy - 3, 1, 6); R(x, '#9aa68f', cx - 2, cy - 3, 3, 1); };
      hex(21, 14); hex(13, 17); hex(29, 17); hex(17, 23); hex(25, 23);
      // moss and a pebble ridge
      R(x, '#6fbf4f', 8, 10, 5, 2); R(x, '#6fbf4f', 30, 8, 4, 2); R(x, '#4f9a3a', 9, 12, 2, 1); R(x, '#c9d1c0', 20, 5, 3, 2);
      R(x, '#3d4636', 4, 27, 35, 2);
      return outline(c, '#11140f');
    },
    stoneTurtleShell() { // tucked in, rolling
      const [c, x] = mk(34, 30);
      ell(x, 17, 16, 16, 13, '#3d4636'); ell(x, 17, 15, 15, 12, '#6a7563'); ell(x, 17, 13, 12, 9, '#848f7b');
      for (let i = 0; i < 4; i++) { R(x, '#4f594a', 6 + i * 7, 6, 1, 18); }
      R(x, '#4f594a', 4, 15, 26, 1); R(x, '#6fbf4f', 9, 8, 4, 2); R(x, '#c9d1c0', 16, 4, 3, 2);
      return outline(c, '#11140f');
    },
    /* 5 — bat queen: wide leathery wings, a tiny crown, ruby eyes */
    batQueen() {
      const [c, x] = mk(48, 32);
      // wings with finger bones
      for (const s of [-1, 1]) {
        for (let i = 0; i < 18; i++) { const w = i < 4 ? 3 : 12 - Math.abs(i - 10); const xx = 24 + s * (5 + i); R(x, i % 4 === 3 ? '#2e1e3e' : '#4a2f63', s > 0 ? xx : xx - 0, 8 + Math.floor(i * 0.25), 1, Math.max(4, w)); }
        L(x, '#6d4d8c', 24 + s * 5, 10, 24 + s * 22, 5); L(x, '#6d4d8c', 24 + s * 9, 11, 24 + s * 18, 20); L(x, '#6d4d8c', 24 + s * 14, 9, 24 + s * 23, 16);
        R(x, '#2e1e3e', s > 0 ? 38 : 4, 20, 6, 2);
      }
      // body
      ell(x, 24, 16, 6, 8, '#2e1e3e'); ell(x, 24, 15, 5, 7, '#4a2f63'); R(x, '#6d4d8c', 22, 17, 4, 5);
      // head, ears, crown, eyes, fangs
      ell(x, 24, 8, 5, 4, '#4a2f63'); R(x, '#4a2f63', 19, 2, 2, 5); R(x, '#4a2f63', 27, 2, 2, 5); R(x, '#e88fb5', 20, 3, 1, 3); R(x, '#e88fb5', 27, 3, 1, 3);
      R(x, '#f7cf4a', 21, 1, 6, 2); R(x, '#f7cf4a', 21, 0, 1, 1); R(x, '#f7cf4a', 23, 0, 2, 1); R(x, '#f7cf4a', 26, 0, 1, 1);
      R(x, '#ff3b5c', 21, 8, 2, 2); R(x, '#ff3b5c', 25, 8, 2, 2); R(x, '#fff', 21, 8, 1, 1); R(x, '#fff', 25, 8, 1, 1);
      R(x, '#f4efe6', 22, 11, 1, 2); R(x, '#f4efe6', 25, 11, 1, 2);
      // feet
      R(x, '#2e1e3e', 21, 24, 2, 3); R(x, '#2e1e3e', 25, 24, 2, 3);
      return outline(c, '#0f0a14');
    },
    /* 7 — spider queen: round abdomen with a glowing mark, eight jointed legs, a cluster of eyes */
    spiderQueen() {
      const [c, x] = mk(48, 36);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const bx = 24 + s * 6, by = 16 + i * 3, kx = 24 + s * (14 + i * 2), ky = 6 + i * 4, fx = 24 + s * (20 + (i % 2) * 2), fy = 26 + i * 2;
        L(x, '#2a1d33', bx, by, kx, ky, 2); L(x, '#2a1d33', kx, ky, fx, fy, 2); R(x, '#7c3aed', kx, ky, 1, 1);
      }
      // abdomen
      ell(x, 24, 24, 11, 9, '#1d1424'); ell(x, 24, 23, 10, 8, '#33223f'); ell(x, 21, 19, 4, 3, '#4b3560');
      R(x, '#e03131', 23, 21, 3, 2); R(x, '#e03131', 22, 23, 5, 1); R(x, '#e03131', 23, 24, 3, 2); R(x, '#ff8787', 24, 22, 1, 1);
      // head with eyes and fangs
      ell(x, 24, 11, 7, 5, '#1d1424'); ell(x, 24, 10, 6, 4, '#33223f');
      [[21, 9], [27, 9], [23, 8], [25, 8], [22, 11], [26, 11]].forEach((p, i) => R(x, i < 2 ? '#c3f75a' : '#ff6b6b', p[0], p[1], 1, 1));
      R(x, '#f4efe6', 22, 14, 1, 3); R(x, '#f4efe6', 26, 14, 1, 3);
      // little crown of spikes
      R(x, '#c3f75a', 20, 5, 1, 2); R(x, '#c3f75a', 24, 4, 1, 2); R(x, '#c3f75a', 28, 5, 1, 2);
      return outline(c, '#0b070e');
    },
    /* 8 — frost witch: long white hair, icy crown, a crystal-tipped staff */
    frostWitch() {
      const [c, x] = mk(34, 42);
      // robe
      for (let y = 16; y < 41; y++) { const w = 6 + Math.floor((y - 16) * 0.42); R(x, y % 5 === 0 ? '#3b6fb6' : '#4c8ad8', 16 - w, y, w * 2, 1); }
      R(x, '#bfe3ff', 6, 39, 20, 2); for (let i = 0; i < 5; i++) R(x, '#dff3ff', 7 + i * 4, 37, 2, 2);
      R(x, '#9fd0ff', 15, 18, 2, 20);
      // hair falling down the back
      R(x, '#eef6ff', 8, 8, 3, 20); R(x, '#eef6ff', 21, 8, 3, 20); R(x, '#c9def2', 9, 20, 1, 8); R(x, '#c9def2', 22, 20, 1, 8);
      // face
      ell(x, 16, 10, 5, 6, '#f6e7e1'); R(x, '#eef6ff', 10, 4, 12, 4);
      R(x, '#4dabf7', 13, 10, 2, 2); R(x, '#4dabf7', 18, 10, 2, 2); R(x, '#fff', 13, 10, 1, 1); R(x, '#fff', 18, 10, 1, 1); R(x, '#c0647e', 15, 14, 3, 1);
      // ice crown
      [[10, 3, 4], [13, 1, 5], [16, 0, 6], [19, 1, 5], [22, 3, 4]].forEach(s => { R(x, '#9be7ff', s[0], s[1], 2, s[2]); R(x, '#ffffff', s[0], s[1], 1, 2); });
      // staff with crystal
      R(x, '#7a6650', 29, 12, 2, 29); ell(x, 30, 8, 3, 5, '#74c0fc'); R(x, '#e7f5ff', 29, 5, 1, 4); R(x, '#339af0', 31, 9, 1, 3);
      // hand
      R(x, '#f6e7e1', 27, 21, 3, 3);
      return outline(c, '#0c1626');
    },
    /* 10 — clockwork knight: brass armour, a turning gear in the chest, a wind-up key on the back */
    clockKnight() {
      const [c, x] = mk(38, 42);
      // wind-up key behind
      R(x, '#b8862b', 17, 0, 4, 8); ell(x, 14, 3, 3, 3, '#f7cf4a'); ell(x, 24, 3, 3, 3, '#f7cf4a'); R(x, '#b8862b', 13, 3, 2, 1); R(x, '#b8862b', 23, 3, 2, 1);
      // legs
      R(x, '#7a5a20', 12, 30, 5, 10); R(x, '#7a5a20', 21, 30, 5, 10); R(x, '#c99a3a', 13, 30, 3, 8); R(x, '#c99a3a', 22, 30, 3, 8);
      R(x, '#4b3a1a', 11, 39, 7, 2); R(x, '#4b3a1a', 20, 39, 7, 2);
      // torso
      ell(x, 19, 22, 11, 10, '#7a5a20'); ell(x, 19, 21, 10, 9, '#c99a3a'); ell(x, 16, 17, 5, 3, '#e6bf62');
      // chest gear
      disc(x, 19, 23, 5, '#4b3a1a'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; R(x, '#4b3a1a', Math.round(19 + Math.cos(a) * 6) - 1, Math.round(23 + Math.sin(a) * 6) - 1, 2, 2); }
      disc(x, 19, 23, 3.5, '#d9d0b8'); disc(x, 19, 23, 1.5, '#4b3a1a');
      // shoulder plates
      ell(x, 7, 17, 5, 4, '#7a5a20'); ell(x, 31, 17, 5, 4, '#7a5a20'); ell(x, 7, 16, 4, 3, '#e6bf62'); ell(x, 31, 16, 4, 3, '#e6bf62');
      R(x, '#c99a3a', 4, 20, 4, 8); R(x, '#c99a3a', 30, 20, 4, 8);
      // helmet with glowing visor
      ell(x, 19, 9, 7, 6, '#7a5a20'); ell(x, 19, 8, 6, 5, '#c99a3a'); R(x, K, 14, 9, 10, 2); R(x, '#4cf5ff', 15, 9, 8, 1); R(x, '#e6bf62', 18, 3, 2, 3);
      // rivets
      [[11, 22], [27, 22], [19, 14], [12, 27], [26, 27]].forEach(p => R(x, '#fff1c2', p[0], p[1], 1, 1));
      return outline(c, '#140f06');
    },
    /* 12 — swamp hydra: three heads on long necks rising out of murky water */
    swampHydra() {
      const [c, x] = mk(48, 42);
      // body in the water
      ell(x, 24, 33, 16, 7, '#24513f'); ell(x, 24, 32, 15, 6, '#2f7a5b');
      for (let i = 0; i < 6; i++) R(x, '#7fd6a3', 12 + i * 4, 31 + (i % 2), 2, 1);
      // three necks and heads
      const heads = [[10, 10], [24, 5], [38, 10]];
      heads.forEach((h, i) => {
        const bx = 18 + i * 6;
        for (let t = 0; t <= 10; t++) { const f = t / 10; const nx = Math.round(bx + (h[0] - bx) * f + Math.sin(f * 3 + i) * 2), ny = Math.round(30 + (h[1] + 6 - 30) * f); ell(x, nx, ny, 3, 2, '#2f7a5b'); R(x, '#a8e6a1', nx - 1, ny + 1, 2, 1); }
        ell(x, h[0], h[1] + 3, 6, 4, '#24513f'); ell(x, h[0], h[1] + 2, 5, 3, '#3f9c72');
        R(x, '#ffd43b', h[0] - 3, h[1] + 1, 2, 1); R(x, '#ffd43b', h[0] + 2, h[1] + 1, 2, 1); R(x, K, h[0] - 2, h[1] + 1, 1, 1); R(x, K, h[0] + 3, h[1] + 1, 1, 1);
        R(x, '#f4efe6', h[0] - 3, h[1] + 5, 1, 1); R(x, '#f4efe6', h[0] + 3, h[1] + 5, 1, 1);
        R(x, '#1b3a2d', h[0] - 1, h[1] - 2, 3, 2);
      });
      // murky water line
      R(x, '#1e4f5c', 4, 38, 40, 3); for (let i = 0; i < 10; i++) R(x, '#5fb3c4', 5 + i * 4, 38, 2, 1);
      return outline(c, '#081410');
    },
    /* 13 — shadow assassin: a lean hooded figure with a trailing red scarf and twin blades */
    shadowAssassin() {
      const [c, x] = mk(32, 38);
      // scarf tails
      L(x, '#c92a2a', 12, 12, 2, 18, 2); L(x, '#e03131', 12, 13, 4, 22, 2);
      // legs
      R(x, '#1e1b2b', 12, 27, 3, 9); R(x, '#1e1b2b', 18, 27, 3, 9); R(x, '#33304a', 13, 27, 1, 7); R(x, '#33304a', 19, 27, 1, 7);
      // body
      ell(x, 16, 21, 7, 8, '#1e1b2b'); ell(x, 16, 20, 6, 7, '#2d2a40'); R(x, '#45405f', 14, 16, 4, 8);
      R(x, '#c92a2a', 10, 13, 12, 3); R(x, '#ff6b6b', 11, 13, 4, 1);
      // hood and mask
      ell(x, 16, 8, 6, 6, '#1e1b2b'); ell(x, 16, 9, 5, 4, '#0b0a12'); R(x, '#fff', 13, 8, 2, 1); R(x, '#fff', 18, 8, 2, 1); R(x, '#ff3b5c', 14, 8, 1, 1); R(x, '#ff3b5c', 19, 8, 1, 1);
      // daggers held low
      L(x, '#d9dee8', 5, 18, 2, 28, 1); R(x, '#553620', 5, 17, 2, 2); L(x, '#d9dee8', 27, 18, 30, 28, 1); R(x, '#553620', 25, 17, 2, 2);
      R(x, '#2d2a40', 6, 16, 4, 4); R(x, '#2d2a40', 22, 16, 4, 4);
      return outline(c, '#05040a');
    },
    /* 14 — storm spirit: a churning cloud with crackling arms and bright eyes */
    stormSpirit() {
      const [c, x] = mk(40, 38);
      // cloud body made of puffs
      [[12, 14, 8], [26, 12, 9], [20, 9, 8], [10, 21, 6], [30, 21, 6], [20, 20, 9]].forEach(p => disc(x, p[0], p[1], p[2], '#4a5470'));
      [[12, 13, 6.5], [26, 11, 7.5], [20, 8, 6.5], [20, 19, 7.5]].forEach(p => disc(x, p[0], p[1], p[2], '#6b7899'));
      [[17, 6, 3], [25, 8, 3], [11, 11, 2.5]].forEach(p => disc(x, p[0], p[1], p[2], '#9aa8c8'));
      // trailing wisp
      ell(x, 20, 30, 5, 3, '#4a5470'); ell(x, 20, 34, 3, 2, '#4a5470'); R(x, '#6b7899', 19, 36, 2, 2);
      // eyes and mouth
      R(x, '#fff4a8', 15, 14, 3, 3); R(x, '#fff4a8', 23, 14, 3, 3); R(x, '#ffffff', 16, 15, 1, 1); R(x, '#ffffff', 24, 15, 1, 1);
      R(x, '#1b1f2e', 17, 20, 6, 2); R(x, '#fff4a8', 18, 20, 1, 1); R(x, '#fff4a8', 21, 21, 1, 1);
      // lightning arms
      const bolt = (pts) => { for (let i = 0; i < pts.length - 1; i++) L(x, '#ffe066', pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1); };
      bolt([[5, 20], [2, 24], [5, 25], [1, 31]]); bolt([[35, 20], [38, 24], [35, 25], [39, 31]]);
      bolt([[20, 25], [18, 29], [21, 29], [19, 33]]);
      return outline(c, '#0e1018');
    },
    /* 15 — blood knight: crimson plate, horned helm, a huge notched greatsword */
    bloodKnight() {
      const [c, x] = mk(38, 42);
      // greatsword behind
      R(x, '#5c0f16', 30, 2, 5, 30); R(x, '#a51d2a', 31, 2, 3, 28); R(x, '#ff8787', 32, 3, 1, 25); R(x, '#5c0f16', 30, 9, 2, 2); R(x, '#5c0f16', 33, 17, 2, 2);
      R(x, '#3a2a20', 28, 32, 9, 2); R(x, '#553620', 31, 34, 3, 5);
      // legs
      R(x, '#4a0d14', 12, 30, 5, 10); R(x, '#4a0d14', 21, 30, 5, 10); R(x, '#8f1d2a', 13, 30, 3, 8); R(x, '#8f1d2a', 22, 30, 3, 8); R(x, K, 11, 39, 7, 2); R(x, K, 20, 39, 7, 2);
      // torso
      ell(x, 19, 22, 11, 10, '#4a0d14'); ell(x, 19, 21, 10, 9, '#8f1d2a'); ell(x, 16, 17, 5, 3, '#c2303f');
      R(x, '#2b070c', 18, 15, 2, 14); R(x, '#f7cf4a', 13, 26, 13, 2); R(x, '#ff4d6d', 18, 26, 3, 2);
      // pauldrons with spikes
      ell(x, 7, 17, 5, 4, '#4a0d14'); ell(x, 31, 17, 5, 4, '#4a0d14'); ell(x, 7, 16, 4, 3, '#c2303f'); ell(x, 31, 16, 4, 3, '#c2303f');
      R(x, '#e9ecef', 3, 11, 2, 4); R(x, '#e9ecef', 33, 11, 2, 4);
      R(x, '#8f1d2a', 4, 20, 4, 8); R(x, '#8f1d2a', 30, 20, 4, 8);
      // horned helm with burning eye slit
      ell(x, 19, 9, 7, 6, '#4a0d14'); ell(x, 19, 8, 6, 5, '#8f1d2a'); R(x, K, 14, 9, 10, 2); R(x, '#ff922b', 15, 9, 3, 1); R(x, '#ff922b', 21, 9, 3, 1);
      L(x, '#e9ecef', 13, 6, 9, 1, 2); L(x, '#e9ecef', 25, 6, 29, 1, 2);
      return outline(c, '#120306');
    },
    /* 16 — crystal giant: a hulking body of jutting crystal shards */
    crystalGiant() {
      const [c, x] = mk(46, 44);
      const shard = (px, py, w, h, c1, c2) => { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round(w * (1 - Math.abs(i - h * 0.6) / h))); R(x, c1, px - (ww >> 1), py + i, ww, 1); R(x, c2, px - (ww >> 1), py + i, Math.max(1, ww >> 2), 1); } };
      // legs
      shard(15, 30, 9, 13, '#5c3fa8', '#b39ddb'); shard(31, 30, 9, 13, '#5c3fa8', '#b39ddb');
      // torso
      ell(x, 23, 22, 15, 12, '#3d2a73'); ell(x, 23, 21, 14, 11, '#6e4fc4'); ell(x, 19, 16, 6, 4, '#9b82e6');
      // arms
      shard(5, 14, 9, 20, '#4a339a', '#a78bfa'); shard(41, 14, 9, 20, '#4a339a', '#a78bfa');
      // back crystals
      shard(12, 2, 6, 14, '#4ee6ff', '#e3fbff'); shard(23, 0, 7, 14, '#62f0e0', '#e3fbff'); shard(34, 3, 6, 12, '#4ee6ff', '#e3fbff');
      // face
      R(x, '#1b1236', 17, 18, 12, 6); R(x, '#4ee6ff', 18, 19, 3, 2); R(x, '#4ee6ff', 25, 19, 3, 2); R(x, '#ffffff', 19, 19, 1, 1); R(x, '#ffffff', 26, 19, 1, 1);
      // glowing core
      disc(x, 23, 28, 3, '#4ee6ff'); disc(x, 23, 28, 1.5, '#ffffff');
      return outline(c, '#0b0716');
    },
    /* 17 — lich king: a skeletal sorcerer in tattered teal robes holding a soul lantern */
    lichKing() {
      const [c, x] = mk(36, 42);
      // tattered robe
      for (let y = 16; y < 41; y++) { const w = 7 + Math.floor((y - 16) * 0.38); const o = y > 34 ? ((y * 7) % 3) - 1 : 0; R(x, y % 4 === 0 ? '#0f5249' : '#166e62', 17 - w + o, y, w * 2, 1); }
      for (let i = 0; i < 6; i++) R(x, '#0b3b34', 7 + i * 4, 34 + (i % 2) * 2, 2, 6);
      R(x, '#c9a227', 16, 17, 2, 20);
      // bony hands
      R(x, '#ece4cf', 5, 22, 3, 3); R(x, '#ece4cf', 28, 22, 3, 3);
      // soul lantern
      R(x, '#4b3a1a', 30, 18, 1, 5); R(x, '#4b3a1a', 28, 23, 6, 1); ell(x, 31, 27, 3, 4, '#2ee6c5'); R(x, '#d4fff6', 30, 26, 2, 2); R(x, '#4b3a1a', 28, 31, 6, 1);
      // shoulders + collar
      ell(x, 17, 17, 9, 4, '#0f5249'); R(x, '#c9a227', 9, 15, 17, 1);
      // skull
      ell(x, 17, 9, 6, 6, '#ece4cf'); R(x, '#ece4cf', 13, 12, 9, 3); R(x, K, 14, 8, 3, 3); R(x, K, 18, 8, 3, 3); R(x, '#2ee6c5', 15, 9, 1, 1); R(x, '#2ee6c5', 19, 9, 1, 1);
      R(x, K, 17, 11, 1, 2); for (let i = 14; i < 21; i += 2) R(x, K, i, 13, 1, 2);
      // jagged crown
      R(x, '#c9a227', 11, 3, 13, 2); for (let i = 0; i < 5; i++) R(x, '#c9a227', 11 + i * 3, i % 2 ? 0 : 1, 1, 3); R(x, '#2ee6c5', 17, 3, 1, 1);
      return outline(c, '#04110f');
    },
    /* 10 — the final boss, Nox the Void King: a faceless king in black plate, a torn cape full of stars,
       a broken horned crown and a sword made of nothing */
    voidKing() {
      const [c, x] = mk(48, 56);
      // torn cape flaring out behind, with a few stars caught in it
      for (let y = 14; y < 55; y++) {
        const w = 9 + Math.floor((y - 14) * 0.42), tear = y > 46 ? ((y * 5) % 4) : 0;
        R(x, y % 5 === 0 ? '#120a1f' : '#1b1030', 24 - w + tear, y, w * 2 - tear * 2, 1);
      }
      for (let i = 0; i < 7; i++) R(x, '#0b0614', 8 + i * 5, 48 + (i % 3), 2, 7 - (i % 3));
      [[13, 30], [33, 26], [17, 44], [31, 41], [24, 50], [10, 40], [38, 47]].forEach(p => R(x, '#e9d5ff', p[0], p[1], 1, 1));
      R(x, '#7b2cbf', 12, 40, 1, 1); R(x, '#7b2cbf', 35, 35, 1, 1);
      // legs in dark greaves
      R(x, '#120d1a', 17, 40, 5, 13); R(x, '#120d1a', 26, 40, 5, 13); R(x, '#2a2238', 18, 40, 3, 11); R(x, '#2a2238', 27, 40, 3, 11);
      R(x, '#6b3fa0', 18, 46, 3, 1); R(x, '#6b3fa0', 27, 46, 3, 1); R(x, K, 16, 52, 7, 2); R(x, K, 25, 52, 7, 2);
      // plate armour torso with a glowing void core
      ell(x, 24, 31, 11, 11, '#120d1a'); ell(x, 24, 30, 10, 10, '#262036'); ell(x, 21, 26, 5, 3, '#3b3150');
      R(x, '#6b3fa0', 15, 37, 18, 2); R(x, '#4b2a73', 23, 22, 2, 14);
      disc(x, 24, 31, 3.2, '#3c096c'); disc(x, 24, 31, 2.2, '#9d4edd'); disc(x, 24, 31, 1.1, '#f3e8ff');
      // heavy pauldrons with violet trim
      ell(x, 11, 24, 6, 5, '#120d1a'); ell(x, 37, 24, 6, 5, '#120d1a'); ell(x, 11, 23, 5, 4, '#2f2742'); ell(x, 37, 23, 5, 4, '#2f2742');
      R(x, '#9d4edd', 6, 26, 10, 1); R(x, '#9d4edd', 32, 26, 10, 1);
      // left arm holds a small void orb, right arm grips the sword
      R(x, '#1d1629', 7, 27, 4, 10); R(x, '#1d1629', 37, 27, 4, 9);
      disc(x, 8, 39, 3, '#3c096c'); disc(x, 8, 39, 2, '#c77dff'); R(x, '#ffffff', 7, 38, 1, 1);
      // the sword: a long blade of black glass with a violet edge, held point-down
      R(x, '#0a0612', 41, 2, 4, 36); R(x, '#5a189a', 41, 3, 1, 34); R(x, '#c77dff', 44, 3, 1, 34); R(x, '#e0aaff', 42, 6, 1, 4); R(x, '#e0aaff', 43, 18, 1, 3);
      R(x, '#2f2742', 38, 37, 10, 2); R(x, '#9d4edd', 38, 37, 1, 2); R(x, '#9d4edd', 47, 37, 1, 2); R(x, '#1d1629', 42, 39, 2, 5); disc(x, 43, 45, 1.4, '#c77dff');
      // faceless helm: two eyes and a thin glow
      ell(x, 24, 15, 7, 7, '#0e0a15'); ell(x, 24, 14, 6, 6, '#221c30'); R(x, K, 19, 14, 11, 4);
      R(x, '#e0aaff', 20, 15, 3, 1); R(x, '#e0aaff', 26, 15, 3, 1); R(x, '#ffffff', 21, 15, 1, 1); R(x, '#ffffff', 27, 15, 1, 1);
      R(x, '#6b3fa0', 23, 18, 2, 3);
      // broken crown with long curved horns and a floating shard
      R(x, '#3c2a54', 17, 7, 15, 2); for (let i = 0; i < 4; i++) R(x, '#6b3fa0', 18 + i * 4, i % 2 ? 4 : 5, 2, 3);
      L(x, '#1d1629', 17, 8, 11, 3, 2); L(x, '#1d1629', 11, 3, 9, -1, 2); L(x, '#1d1629', 31, 8, 37, 3, 2); L(x, '#1d1629', 37, 3, 39, -1, 2);
      R(x, '#9d4edd', 12, 4, 1, 1); R(x, '#9d4edd', 36, 4, 1, 1);
      disc(x, 24, 1.6, 1.4, '#e0aaff');
      return outline(c, '#05020a');
    },
    /* 18 — abyss dragon: horned head, spread wings, ember-lit chest */
    abyssDragon() {
      const [c, x] = mk(56, 42);
      // wings
      for (const s of [-1, 1]) {
        for (let i = 0; i < 20; i++) { const h = Math.max(3, 16 - Math.abs(i - 7)); R(x, i % 5 === 4 ? '#1d1426' : '#33203f', 28 + s * (6 + i) - (s < 0 ? 0 : 0), 8 + Math.floor(i * 0.3), 1, h); }
        L(x, '#5a3a6e', 28 + s * 6, 9, 28 + s * 25, 4, 1); L(x, '#5a3a6e', 28 + s * 12, 8, 28 + s * 22, 22, 1); L(x, '#5a3a6e', 28 + s * 18, 7, 28 + s * 26, 16, 1);
      }
      // tail
      L(x, '#2a1a33', 28, 34, 44, 38, 3); R(x, '#ff7a2f', 45, 37, 3, 2);
      // legs
      R(x, '#2a1a33', 20, 32, 5, 8); R(x, '#2a1a33', 31, 32, 5, 8); R(x, '#ece4cf', 19, 39, 2, 1); R(x, '#ece4cf', 34, 39, 2, 1);
      // body + glowing belly
      ell(x, 28, 26, 11, 9, '#2a1a33'); ell(x, 28, 25, 10, 8, '#45285a'); ell(x, 28, 28, 6, 5, '#b8481d'); ell(x, 28, 28, 4, 3, '#ff9f43');
      for (let i = 0; i < 3; i++) R(x, '#7a2b10', 24, 26 + i * 2, 9, 1);
      // neck and head
      ell(x, 28, 15, 5, 5, '#45285a'); ell(x, 28, 9, 7, 5, '#2a1a33'); ell(x, 28, 8, 6, 4, '#45285a'); R(x, '#45285a', 25, 11, 7, 3);
      R(x, '#ff7a2f', 24, 8, 2, 2); R(x, '#ff7a2f', 31, 8, 2, 2); R(x, '#fff3bf', 24, 8, 1, 1); R(x, '#fff3bf', 31, 8, 1, 1);
      R(x, K, 26, 13, 5, 1); R(x, '#ff9f43', 27, 14, 3, 1);
      L(x, '#ece4cf', 23, 5, 19, 0, 2); L(x, '#ece4cf', 33, 5, 37, 0, 2);
      return outline(c, '#0a060d');
    },
    /* 19 — chronomancer: a robe with a clock face, an hourglass staff, floating time sigils */
    chronomancer() {
      const [c, x] = mk(36, 42);
      // robe
      for (let y = 16; y < 41; y++) { const w = 6 + Math.floor((y - 16) * 0.42); R(x, y % 6 === 0 ? '#2b2f6b' : '#3b4196', 16 - w, y, w * 2, 1); }
      R(x, '#f7cf4a', 6, 39, 20, 1); for (let i = 0; i < 6; i++) R(x, '#f7cf4a', 7 + i * 3, 36 + (i % 2), 1, 1);
      // clock face on the chest
      disc(x, 16, 25, 5, '#f7cf4a'); disc(x, 16, 25, 4, '#fff8e1'); R(x, K, 16, 21, 1, 4); R(x, K, 16, 25, 3, 1);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; R(x, '#b8862b', Math.round(16 + Math.cos(a) * 3.5), Math.round(25 + Math.sin(a) * 3.5), 1, 1); }
      // hood
      ell(x, 16, 9, 6, 7, '#2b2f6b'); ell(x, 16, 10, 4, 4, '#0d0e22'); R(x, '#f7cf4a', 14, 9, 1, 2); R(x, '#f7cf4a', 18, 9, 1, 2);
      R(x, '#f7cf4a', 10, 4, 12, 1); R(x, '#f7cf4a', 15, 1, 2, 3);
      // hourglass staff
      R(x, '#7a5a20', 29, 6, 2, 34); R(x, '#f7cf4a', 26, 2, 8, 1); R(x, '#f7cf4a', 26, 12, 8, 1);
      R(x, '#bfe3ff', 27, 3, 6, 2); R(x, '#bfe3ff', 28, 5, 4, 1); R(x, '#bfe3ff', 29, 6, 2, 1); R(x, '#bfe3ff', 28, 8, 4, 1); R(x, '#bfe3ff', 27, 9, 6, 3);
      R(x, '#f2c94c', 28, 10, 4, 2); R(x, '#f2c94c', 29, 7, 1, 2);
      R(x, '#f6e7e1', 26, 21, 3, 3);
      return outline(c, '#07081a');
    },
    /* merchant: a hooded travelling peddler with a big backpack and a lantern */
    merchant() {
      const [c, x] = mk(24, 28);
      R(x, '#8a5a34', 2, 6, 10, 14); R(x, '#553620', 2, 6, 10, 2); R(x, '#f7cf4a', 5, 10, 4, 3); R(x, '#b8862b', 3, 15, 8, 1);
      ell(x, 15, 19, 6, 7, '#3f6b52'); ell(x, 15, 18, 5, 6, '#4f8a68'); R(x, '#2f4f3c', 10, 24, 11, 3);
      ell(x, 15, 8, 5, 5, '#3f6b52'); ell(x, 15, 9, 3, 3, '#f0c39b'); R(x, K, 14, 9, 1, 1); R(x, K, 17, 9, 1, 1); R(x, '#ece4cf', 14, 11, 4, 2);
      R(x, '#553620', 21, 14, 1, 4); R(x, '#ffd36b', 20, 18, 3, 3); R(x, '#fff6d0', 21, 19, 1, 1);
      return outline(c);
    },
  });

  /* ---------- weapons held in the hand (all point up-right at 45°) ---------- */
  Object.assign(DRAW, {
    w_sword() { return DRAW.sword(); },
    w_spear() { return build(['............kk', '...........kwk', '..........kwgk', '.........kgk..', '........kbk...', '.......kbk....', '......kbk.....', '.....kbk......', '....kbk.......', '...kbk........', '..kbk.........', '.kbk..........', 'kbk...........', 'kk............']); },
    w_dagger() { return build(['......kk', '.....kwk', '....kwgk', '...kwgk.', '.kkkgk..', '.kykk...', 'kBk.....', 'kk......']); },
    w_hammer() { return build(['....kkkkk', '...kgwggk', '..kgggggk', '..kGgggGk', '...kGGGk.', '..kbk....', '.kbk.....', 'kbk......', 'kk.......']); },
    w_bow() { return DRAW.bow(); },
    w_crossbow() { return build(['k......k', 'bk....kb', '.bk..kb.', '..bBBb..', '..kwwk..', '..kbbk..', '..kbbk..', '..kBBk..']); },
    w_repeater() { return build(['k..kk..k', 'bkkggkkb', '.bkggkb.', '..bBBb..', '..kwwk..', '..kbbk..', '..kBBk..', '..kkkk..']); },
    w_staff() { return DRAW.staff(); },
    w_tome() { return build(['kkkkkkk', 'kpPPPPk', 'kpPyPPk', 'kpyyyPk', 'kpPyPPk', 'kpPPPPk', 'kwwwwwk', 'kkkkkkk']); },
    w_thunder() { return build(['....kkk', '...kyyk', '...kywk', '...kkkk', '..kgk..', '.kgk...', 'kgk....', 'kk.....']); },
  });

  /* ---------- 9x9 icons for weapons and gear (x = main colour, X = its shade, w = shine) ---------- */
  Object.assign(ICONS, {
    sword: ['.......kk', '......kwk', '.....kwxk', '....kwxk.', '.k.kwxk..', '.kkwxk...', '..kxk....', '.kXkk....', 'kXk......'],
    spear: ['.....kkkk', '......kwk', '.....kwxk', '....kxkk.', '...kXk...', '..kXk....', '.kXk.....', 'kXk......', 'kk.......'],
    dagger: ['.........', '......kk.', '.....kwk.', '....kwxk.', '...kwxk..', '..kkxk...', '.kXkk....', '.kk......', '.........'],
    hammer: ['..kkkkk..', '.kxwxxxk.', '.kxxxxXk.', '..kkXkk..', '....kXk..', '....kXk..', '....kXk..', '....kXk..', '....kkk..'],
    bow: ['...kk....', '..kXk....', '.kX.kk...', '.kX..wk..', 'kX...wk..', '.kX..wk..', '.kX.kk...', '..kXk....', '...kk....'],
    crossbow: ['k.......k', 'Xk.....kX', '.Xk...kX.', '..XxxxX..', '...kwk...', '...kXk...', '...kXk...', '...kXk...', '...kkk...'],
    repeater: ['k.kkkkk.k', 'Xkxwxxxk.', '.XkxxxkX.', '..XxxxX..', '...kwk...', '...kXk...', '...kXk...', '...kkk...', '.........'],
    staff: ['.....kkk.', '....kxwxk', '....kxxxk', '....kkXk.', '...kXk...', '..kXk....', '.kXk.....', 'kXk......', 'kk.......'],
    tome: ['.kkkkkkk.', '.kxxxxxXk', '.kxxwxxXk', '.kxwwwxXk', '.kxxwxxXk', '.kxxxxxXk', '.kwwwwwwk', '.kkkkkkkk', '.........'],
    thunder: ['......kk.', '.....kxk.', '....kxk..', '...kxxkk.', '..kkwxxk.', '...kxxk..', '..kxk....', '.kxk.....', '.kk......'],
    armorL: ['.kk...kk.', 'kxxk.kxxk', 'kxxxkxxxk', '.kxxwxxk.', '.kxxxxxk.', '.kXxxxXk.', '.kxxxxxk.', '.kXXXXXk.', '.kkkkkkk.'],
    armorC: ['.kk...kk.', 'kxwkkkwxk', 'kxkxkxkxk', '.kxkxkxk.', '.kkxkxkk.', '.kxkxkxk.', '.kkxkxkk.', '.kXXXXXk.', '.kkkkkkk.'],
    armorP: ['kkk...kkk', 'kwxkkkxxk', 'kxxxwxxXk', '.kxxwxxk.', '.kxxwxXk.', '.kxxxxXk.', '.kkxxxkk.', '.kXXkXXk.', '.kkk.kkk.'],
    armorR: ['...kkk...', '..kxwxk..', '.kxxxxxk.', '.kxxwxxk.', 'kxxxwxxxk', 'kxxxwxxXk', 'kxxxwxXXk', 'kXXXwXXXk', 'kkkkkkkkk'],
    armorS: ['...kkk...', '..kXxXk..', '.kXkkkXk.', '.kxxxxxk.', 'kxxxxxxxk', 'kxXxxxXxk', 'kXkxxxkXk', 'kk.kXk.kk', '...kkk...'],
    ring: ['...kkk...', '..kwxxk..', '...kxk...', '..kkkkk..', '.kxk.kxk.', 'kxk...kXk', 'kxk...kXk', '.kXk.kXk.', '..kkkkk..'],
    charm: ['....k....', '...kxk...', '..kxwxk..', '.kxwxxxk.', 'kxxxxxxXk', '.kxxxxXk.', '..kxxXk..', '...kXk...', '....k....'],
    amulet: ['k.......k', '.k.....k.', '..k...k..', '...kkk...', '..kxwxk..', '.kxwxxxk.', '.kxxxxXk.', '..kxXXk..', '...kkk...'],
    pendant: ['..k...k..', '...k.k...', '....k....', '.kk...kk.', 'kxwk.kxxk', 'kxxxkxxXk', '.kxxxxXk.', '..kxxXk..', '...kkk...'],
    earring: ['...kk....', '..k..k...', '..k..k...', '...kk....', '...kxk...', '..kxwxk..', '..kxxXk..', '...kXk...', '....k....'],
    fang: ['.kkkkkkk.', 'kxxxxxxxk', '.kxwkkxk.', '.kxk..kk.', '..kxk....', '..kxk....', '...kxk...', '....kk...', '.........'],
    bag: ['...kkk...', '..k...k..', '.kkkkkkk.', 'kxxxxxxxk', 'kxwxxxxXk', 'kxxxkxxXk', 'kxxxxxxXk', 'kXXXXXXXk', '.kkkkkkk.'],
  });

  /* item icon at a given pixel size, coloured by rarity (weapons) or by kind (gear) */
  const ICON_COL = { sword: '#ced4da', spear: '#ced4da', dagger: '#e9ecef', hammer: '#adb5bd', bow: '#c08552', crossbow: '#b07a4a', repeater: '#a0896a', staff: '#74c0fc', tome: '#9775fa', thunder: '#ffd43b',
    armorL: '#b07a4a', armorC: '#adb5bd', armorP: '#dee2e6', armorR: '#7950f2', armorS: '#495057', ring: '#ffd43b', charm: '#69db7c', amulet: '#4dabf7', pendant: '#ff6b6b', earring: '#ffe066', fang: '#f1f3f5', bag: '#c08552' };
  HD.itemIcon = function (k, scale) {
    const b = HD.itemBase(k); const ic = b ? b.icon : k;
    return HD.icon(ic, ICON_COL[ic] || '#ffffff', scale || 1);
  };
  HD.itemIconURL = (function () {
    const m = new Map();
    return function (k, scale) { const key = k + '|' + (scale || 4); let u = m.get(key); if (!u) { u = HD.itemIcon(k, scale || 4).toDataURL(); m.set(key, u); } return u; };
  })();
})();
