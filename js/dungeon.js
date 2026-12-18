/* HOLLOWDEEP — deterministic dungeon generation (same seed = same floor on every peer) */
'use strict';
(function () {
  const VOID = 0, FLOOR = 1, WALL = 2;
  HD.TILE = { VOID, FLOOR, WALL };

  HD.genFloor = function (seed, floor, loop) {
    const R = HD.rng((seed ^ (floor * 2654435761) ^ ((loop || 0) * 40503)) >>> 0);
    if (HD.BOSS_RUSH) return genArena(R, floor, loop);
    const W = 76, H = 76;
    const tiles = new Uint8Array(W * H);
    const deco = new Uint8Array(W * H);
    const boss = floor % 3 === 0;
    const rooms = [];
    const target = boss ? 7 : 8 + Math.min(3, Math.floor(floor / 2));

    const overlaps = (a, m) => rooms.some(b => a.x - m < b.x + b.w && a.x + a.w + m > b.x && a.y - m < b.y + b.h && a.y + a.h + m > b.y);
    // one big arena first (boss room on boss floors, a big hall otherwise)
    {
      const w = boss ? 21 : 15, h = boss ? 17 : 11;
      const r = { x: R.int(6, W - w - 6), y: R.int(6, H - h - 6), w, h, big: true };
      rooms.push(r);
    }
    for (let a = 0; a < 900 && rooms.length < target; a++) {
      const w = R.int(9, 15), h = R.int(7, 11);
      const r = { x: R.int(3, W - w - 4), y: R.int(4, H - h - 4), w, h };
      if (!overlaps(r, 5)) rooms.push(r);
    }
    rooms.forEach((r, i) => { r.i = i; r.cx = Math.floor(r.x + r.w / 2); r.cy = Math.floor(r.y + r.h / 2); r.doors = []; r.type = 'combat'; r.state = 0; /*0 idle 1 fighting 2 cleared*/ });

    const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[y * W + x] = v; };
    for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set(x, y, FLOOR);

    // minimum spanning tree over room centres + a few loops
    const edges = [];
    const inTree = new Set([0]);
    while (inTree.size < rooms.length) {
      let best = null;
      for (const i of inTree) for (let j = 0; j < rooms.length; j++) {
        if (inTree.has(j)) continue;
        const d = HD.dist2(rooms[i].cx, rooms[i].cy, rooms[j].cx, rooms[j].cy);
        if (!best || d < best.d) best = { i, j, d };
      }
      edges.push([best.i, best.j]); inTree.add(best.j);
    }
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
      if (edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) continue;
      if (HD.dist(rooms[i].cx, rooms[i].cy, rooms[j].cx, rooms[j].cy) < 26 && R.chance(0.18)) edges.push([i, j]);
    }
    const carve = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(x + dx, y + dy, FLOOR); };
    const adj = rooms.map(() => []);
    for (const [i, j] of edges) {
      adj[i].push(j); adj[j].push(i);
      const a = rooms[i], b = rooms[j];
      let x = a.cx, y = a.cy;
      const horizFirst = R.chance(0.5);
      if (horizFirst) { while (x !== b.cx) { carve(x, y); x += Math.sign(b.cx - x); } while (y !== b.cy) { carve(x, y); y += Math.sign(b.cy - y); } }
      else { while (y !== b.cy) { carve(x, y); y += Math.sign(b.cy - y); } while (x !== b.cx) { carve(x, y); x += Math.sign(b.cx - x); } }
      carve(x, y);
    }

    // pillars for cover in roomy combat rooms (placed before walls so they get faces)
    for (const r of rooms) {
      if (r.big && boss) continue;
      if (r.w >= 12 && r.h >= 9 && R.chance(0.55)) {
        const px = [r.x + 3, r.x + r.w - 5], py = [r.y + 2, r.y + r.h - 4];
        for (const X of px) for (const Y of py) { set(X, Y, WALL); set(X + 1, Y, WALL); }
      }
    }

    // walls around everything walkable
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (tiles[y * W + x] !== VOID) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        if (tiles[Y * W + X] === FLOOR) { near = true; break; }
      }
      if (near) tiles[y * W + x] = WALL;
    }

    // doors: floor cells on the ring just outside each room
    const doorOf = new Int16Array(W * H).fill(-1);
    for (const r of rooms) {
      const ring = [];
      for (let x = r.x - 1; x <= r.x + r.w; x++) { ring.push([x, r.y - 1]); ring.push([x, r.y + r.h]); }
      for (let y = r.y; y < r.y + r.h; y++) { ring.push([r.x - 1, y]); ring.push([r.x + r.w, y]); }
      for (const [x, y] of ring) if (tiles[y * W + x] === FLOOR && doorOf[y * W + x] === -1) { r.doors.push(y * W + x); doorOf[y * W + x] = r.i; }
    }

    // room roles
    const bfs = (from) => { const d = rooms.map(() => 1e9); d[from] = 0; const q = [from]; while (q.length) { const c = q.shift(); for (const n of adj[c]) if (d[n] > d[c] + 1) { d[n] = d[c] + 1; q.push(n); } } return d; };
    let start, exit;
    if (boss) {
      exit = 0; const d = bfs(0); start = d.indexOf(Math.max(...d.filter(v => v < 1e9)));
      rooms[exit].type = 'boss';
    } else {
      start = R.int(1, rooms.length - 1);
      const d = bfs(start); let far = -1;
      d.forEach((v, i) => { if (v < 1e9 && (far < 0 || v > d[far])) far = i; });
      exit = far; rooms[exit].type = 'exit';
    }
    rooms[start].type = 'start'; rooms[start].state = 2;
    const others = rooms.filter(r => r.type === 'combat');
    if (others.length > 2) { const t = R.pick(others); t.type = 'treasure'; t.state = 2; }
    if (!boss && others.length > 4 && R.chance(0.5)) { const pool = rooms.filter(r => r.type === 'combat'); const t = R.pick(pool); t.type = 'shrine'; t.state = 2; }

    // decorations: floor variants + torches on wall faces
    const torches = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (tiles[i] === FLOOR) { const v = R(); deco[i] = v < 0.035 ? 4 : v < 0.07 ? 5 : R.int(0, 3); }
      else if (tiles[i] === WALL) {
        deco[i] = R.int(0, 2);
        if (tiles[i + W] === FLOOR && doorOf[i + W] === -1 && R.chance(0.09)) {
          const near = torches.some(t => Math.abs(t.tx - x) + Math.abs(t.ty - y) < 5);
          if (!near) torches.push({ tx: x, ty: y });
        }
      }
    }

    const ex = rooms[exit];
    return {
      W, H, tiles, deco, rooms, start, exit, boss, floor, loop: loop || 0, torches, doorOf,
      stairs: { tx: ex.cx, ty: ex.cy },
      block: new Uint8Array(W * H), // 1 where a locked door's bars are
      seen: new Uint8Array(W * H),
    };
  };

  /* ---- boss rush: one closed arena per floor, players at the bottom, boss in the middle ---- */
  function genArena(R, floor, loop) {
    const W = 48, H = 40;
    const tiles = new Uint8Array(W * H), deco = new Uint8Array(W * H);
    const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[y * W + x] = v; };
    const rw = 27, rh = 21, rx = Math.floor((W - rw) / 2), ry = Math.floor((H - rh) / 2);
    const r = { x: rx, y: ry, w: rw, h: rh, big: true, i: 0, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2), doors: [], type: 'boss', state: 0 };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set(x, y, FLOOR);
    // cut the four corners so the arena reads as a round pit
    for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w - 1, r.y, -1, 1], [r.x, r.y + r.h - 1, 1, -1], [r.x + r.w - 1, r.y + r.h - 1, -1, -1]]) {
      for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) set(cx + sx * j, cy + sy * k, VOID);
    }
    // pillars to hide behind (layout changes a little per floor)
    const layout = (floor + (loop || 0)) % 3;
    const pil = layout === 0 ? [[-8, -5], [7, -5], [-8, 5], [7, 5]]
      : layout === 1 ? [[-10, -1], [9, -1], [-4, -6], [3, -6], [-4, 5], [3, 5]]
      : [[-9, -6], [8, -6], [-9, 6], [8, 6], [-1, -8]];
    for (const [ox, oy] of pil) { set(r.cx + ox, r.cy + oy, WALL); set(r.cx + ox + 1, r.cy + oy, WALL); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (tiles[y * W + x] !== VOID) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        if (tiles[Y * W + X] === FLOOR) { near = true; break; }
      }
      if (near) tiles[y * W + x] = WALL;
    }
    const torches = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (tiles[i] === FLOOR) { const v = R(); deco[i] = v < 0.05 ? 4 : v < 0.1 ? 5 : R.int(0, 3); }
      else if (tiles[i] === WALL) {
        deco[i] = R.int(0, 2);
        if (tiles[i + W] === FLOOR && (x - r.cx) % 4 === 0) torches.push({ tx: x, ty: y });
      }
    }
    return {
      W, H, tiles, deco, rooms: [r], start: 0, exit: 0, boss: true, arena: true, floor, loop: loop || 0, torches,
      doorOf: new Int16Array(W * H).fill(-1),
      stairs: { tx: r.cx, ty: r.cy }, spawn: { tx: r.cx, ty: r.y + r.h - 4 },
      block: new Uint8Array(W * H), seen: new Uint8Array(W * H),
    };
  }

  /* ---- collision helpers shared by host simulation and client prediction ---- */
  HD.solid = function (map, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) return true;
    const i = ty * map.W + tx;
    return map.tiles[i] !== FLOOR || map.block[i] === 1;
  };
  HD.hitsWall = function (map, x, y, r) {
    const T = HD.T;
    const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T), y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!HD.solid(map, tx, ty)) continue;
      const cx = HD.clamp(x, tx * T, tx * T + T), cy = HD.clamp(y, ty * T, ty * T + T);
      if ((cx - x) ** 2 + (cy - y) ** 2 < r * r) return true;
    }
    return false;
  };
  // moves a circle with wall sliding; returns bitmask 1=x blocked, 2=y blocked
  HD.moveCircle = function (map, e, dx, dy, r) {
    let hit = 0;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2.5));
    const sx = dx / steps, sy = dy / steps;
    for (let s = 0; s < steps; s++) {
      if (sx) { e.x += sx; if (HD.hitsWall(map, e.x, e.y, r)) { e.x -= sx; hit |= 1; } }
      if (sy) { e.y += sy; if (HD.hitsWall(map, e.x, e.y, r)) { e.y -= sy; hit |= 2; } }
    }
    return hit;
  };
  // line of sight between two points (coarse, tile based)
  HD.los = function (map, ax, ay, bx, by) {
    const d = HD.dist(ax, ay, bx, by), n = Math.ceil(d / 6);
    for (let i = 1; i < n; i++) { const t = i / n; if (HD.solid(map, Math.floor(HD.lerp(ax, bx, t) / HD.T), Math.floor(HD.lerp(ay, by, t) / HD.T))) return false; }
    return true;
  };
  HD.roomAt = function (map, x, y) {
    const tx = Math.floor(x / HD.T), ty = Math.floor(y / HD.T);
    for (const r of map.rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r;
    return null;
  };
  HD.setRoomLocked = function (map, r, locked) {
    for (const i of r.doors) map.block[i] = locked ? 1 : 0;
  };
})();
