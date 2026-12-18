/* HOLLOWDEEP — screens, lobby, host/client game loops */
'use strict';
(function () {
  const $ = s => document.querySelector(s);
  const A = HD.Audio, I = HD.Input;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const canvas = $('#game'); I.setCanvas(canvas);
  const R = new HD.Renderer(canvas);
  const params = new URLSearchParams(location.search);

  /* ---------------- state ---------------- */
  const S = {
    mode: 'title',       // title | lobby | join | game
    role: null,          // host | client
    net: null, netOk: false, netMsg: '', code: '',
    sim: null, players: new Map(), // host: id -> {id,name,cls,color,local,dev,peer}
    peerToId: new Map(), nextId: 0,
    started: false, outbox: [], sendT: 0, metaT: 0,
    acc: 0, paused: false, menuOpen: false,
    myId: -1, seq: 0, dashLatch: false, lastInput: null, lobby: null,
    overShownAt: 0, winShown: false, hudT: 0, cardsKey: '', joinCode: HD.joinCodeFromUrl(),
    lastSeen: new Map(), wdTick: 0, lastHost: 0,
  };
  // keep-alive: both sides ping once a second (setInterval keeps running in background tabs),
  // so a closed tab or dropped phone is noticed within 15 s even when the transport stays silent.
  setInterval(() => {
    if (!S.net) return;
    try {
      if (S.role === 'host') { if (S.net.count()) S.net.broadcast({ t: 'pg' }); }
      else if (S.role === 'client' && S.myId >= 0) {
        S.net.send({ t: 'pg' });
        if (S.lastHost && performance.now() - S.lastHost > 15000) { toast('호스트와 연결이 끊겼어요', 4000); leave(true); }
      }
    } catch (e) { /* transport closing */ }
  }, 1000);
  let world = null;

  const prefs = { name: '', cls: 'knight' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('hd-prefs') || '{}')); } catch (e) { /* storage unavailable */ }
  if (!prefs.name) prefs.name = '모험가' + (100 + Math.floor(Math.random() * 900));
  const savePrefs = () => { try { localStorage.setItem('hd-prefs', JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

  const SNAP_DT = () => (S.net && S.net.kind === 'room') ? 1 / 12 : 1 / 20;
  const INPUT_EVERY = () => (S.net && S.net.kind === 'room') ? 4 : 1;

  /* ---------------- screens ---------------- */
  const screens = ['#title', '#lobby', '#hud', '#over', '#menu', '#invite', '#help', '#victory'];
  function show(id, on) { const el = $(id); if (el) el.classList.toggle('hidden', !on); }
  function setMode(m) {
    S.mode = m;
    show('#title', m === 'title'); show('#lobby', m === 'lobby'); show('#hud', m === 'game');
    if (m !== 'game') { show('#over', false); show('#menu', false); show('#cards', false); show('#victory', false); }
    touch.show(m === 'game' && touchDevice);
    document.body.classList.toggle('ingame', m === 'game');
  }
  function toast(msg, ms) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), ms || 2600); setTimeout(() => t.remove(), (ms || 2600) + 500);
  }

  /* ---------------- devices ---------------- */
  const touchDevice = I.isTouch() && window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const touch = new I.Touch($('#touch'));
  touch.show(false);
  class Combo { // first local player: keyboard+mouse plus the first free gamepad
    constructor() { this.kind = 'combo'; this.label = touchDevice ? '터치' : '키보드+마우스 / 패드'; this.kbm = new I.KBM(); this.pad = null; this.lastA = 0; }
    poll(ctx) {
      if (touchDevice) return touch.poll();
      const o = this.kbm.poll(ctx);
      const used = usedPads();
      const free = I.pads().find(i => !used.has(i));
      if (free !== undefined) { if (!this.pad || this.pad.index !== free) this.pad = new I.Pad(free); const g = this.pad.poll(); if (Math.abs(g.mx) + Math.abs(g.my) > 0.1) { o.mx = g.mx; o.my = g.my; } if (g.aimed) { o.a = g.a; o.aimed = true; o.auto = false; } else if (g.fire || g.skill || g.dash || Math.abs(g.mx) + Math.abs(g.my) > 0.1) { if (!I.mouse.l) { o.auto = true; o.a = g.a; } } o.fire = o.fire || g.fire; o.skill = o.skill || g.skill; o.dash = o.dash || g.dash; if (g.card >= 0) o.card = g.card; o.start = g.start; }
      return o;
    }
  }
  function usedPads() { const s = new Set(); for (const p of S.players.values()) if (p.local && p.dev && p.dev.kind === 'pad') s.add(p.dev.index); return s; }
  const myDev = new Combo();

  /* ---------------- title ---------------- */
  function buildTitle() {
    $('#nameInput').value = prefs.name;
    const box = $('#classPick'); box.innerHTML = '';
    for (const k of HD.CLASS_KEYS) {
      const c = HD.CLASSES[k];
      const el = document.createElement('button'); el.className = 'classCard' + (prefs.cls === k ? ' sel' : ''); el.dataset.cls = k;
      const cv = document.createElement('canvas'); cv.width = 48; cv.height = 64; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(HD.charSprite(k, 0, 0, false), 0, 0, 48, 64);
      el.appendChild(cv);
      el.insertAdjacentHTML('beforeend', `<b>${c.name}</b><small>${esc(c.desc)}</small><div class="stats"><span>체력 ${c.hp}</span><span>속도 ${c.spd}</span></div>`);
      el.onclick = () => { prefs.cls = k; savePrefs(); A.play('click'); buildTitle(); };
      box.appendChild(el);
    }
    $('#joinCode').value = S.joinCode || '';
    $('#joinHint').classList.toggle('hidden', !S.joinCode);
    if (S.joinCode) $('#joinHint').textContent = `방 ${S.joinCode}에 초대받았어요. 직업을 고르고 '참가하기'를 눌러 주세요.`;
    $('#btnJoin').classList.toggle('primary', !!S.joinCode); $('#btnHost').classList.toggle('primary', !S.joinCode);
    $('#sfxBtn').textContent = '효과음 ' + (A.st.sfx ? '켬' : '끔'); $('#musBtn').textContent = '음악 ' + (A.st.music ? '켬' : '끔');
    $('#netNote').textContent = HD.inArtifact() ? 'Claude 안에서는 같은 조직 사람끼리 온라인 협동이 돼요. P2P(WebRTC) 버전은 GitHub Pages 주소에서 열어 주세요.' : (HD.webrtcOK() || params.get('net') ? '온라인 협동: P2P(WebRTC). 방을 만들면 QR이 떠요.' : '이 브라우저는 WebRTC가 안 돼서 같은 화면 협동만 할 수 있어요.');
  }
  $('#nameInput').addEventListener('input', e => { prefs.name = e.target.value.slice(0, 12) || prefs.name; savePrefs(); });
  $('#btnHost').onclick = () => { A.init(); A.play('click'); hostLobby(); };
  $('#btnJoin').onclick = () => { A.init(); A.play('click'); const c = HD.cleanCode($('#joinCode').value); if (c.length !== 5) { toast('5글자 방 코드를 입력해 주세요'); $('#joinCode').focus(); return; } joinGame(c); };
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#sfxBtn').onclick = () => { A.init(); A.toggleSfx(); buildTitle(); };
  $('#musBtn').onclick = () => { A.init(); A.toggleMusic(); buildTitle(); };
  $('#helpBtn').onclick = () => { A.init(); show('#help', true); };
  $('#helpClose').onclick = () => show('#help', false);

  function demoWorld() {
    world = new HD.World(); world.demo = true; world.instant = true;
    world.setFloor((Math.random() * 1e9) >>> 0, 1 + Math.floor(Math.random() * 2) * 3, 0);
    R.setWorld(world); R.focus = [];
  }

  /* ---------------- host ---------------- */
  function newColor() { const used = new Set([...S.players.values()].map(p => p.color)); for (let i = 0; i < 4; i++) if (!used.has(i)) return i; return -1; }
  function addLocal(dev, name, cls) {
    const color = newColor(); if (color < 0) { toast('최대 4명까지 함께할 수 있어요'); return null; }
    const id = S.nextId++;
    const p = { id, name, cls, color, local: true, dev };
    S.players.set(id, p); S.sim.addPlayer(id, name, cls, color);
    return p;
  }
  function hostLobby() {
    cleanupNet();
    S.role = 'host'; S.started = false; S.players.clear(); S.peerToId.clear(); S.nextId = 0; S.outbox = [];
    S.sim = new HD.Sim((Math.random() * 4294967295) >>> 0);
    S.sim.onFloor = (floor, loop) => {
      S.sim.events.length = 0; S.outbox.length = 0;
      world.setFloor(S.sim.seed, floor, loop);
      if (S.net) S.net.broadcast({ t: 'f', seed: S.sim.seed, floor, loop });
    };
    addLocal(myDev, prefs.name, prefs.cls);
    world = new HD.World(); world.instant = true; R.setWorld(world);
    setMode('lobby');
    startNet(0);
    renderLobby();
  }
  function startNet(attempt) {
    S.code = HD.makeCode(); S.netOk = false; S.netMsg = '온라인 방을 여는 중…';
    renderLobby();
    const t = HD.makeHostTransport();
    if (!t) { S.netMsg = '이 브라우저에서는 온라인 연결을 쓸 수 없어요. 같은 화면 협동은 가능해요.'; renderLobby(); return; }
    S.net = t;
    t.onConn = peer => { /* wait for hello */ void peer; };
    t.onData = (peer, m) => hostOnData(peer, m);
    t.onClose = peer => hostOnClose(peer);
    t.onError = err => { console.warn('net', err); };
    t.start(S.code).then(() => { if (S.net !== t) return; S.netOk = true; S.netMsg = ''; renderLobby(); })
      .catch(err => {
        if (S.net !== t) return;
        const type = err && err.type;
        if (type === 'unavailable-id' && attempt < 3) { t.close(); startNet(attempt + 1); return; }
        S.netOk = false;
        S.netMsg = type === 'network' || type === 'server-error' || type === 'socket-error' ? '연결 중개 서버에 닿지 못했어요. 인터넷 연결을 확인해 주세요. (같은 화면 협동은 가능)' : '온라인 방을 열지 못했어요 (' + (type || (err && err.message) || '알 수 없음') + ')';
        renderLobby();
      });
  }
  function lobbyMsg() { return { t: 'lobby', code: S.code, started: S.started, pl: [...S.players.values()].map(p => ({ id: p.id, name: p.name, cls: p.cls, color: p.color, local: !!p.local })) }; }
  function broadcastLobby() { if (S.net) S.net.broadcast(lobbyMsg()); }
  function hostOnData(peer, m) {
    if (!m || typeof m !== 'object') return;
    S.lastSeen.set(peer, performance.now());
    const id = S.peerToId.get(peer);
    if (m.t === 'hello') {
      if (id !== undefined) return;
      if (m.v !== HD.VERSION) { S.net.send(peer, { t: 'ver', v: HD.VERSION }); return; }
      const color = newColor(); if (color < 0) { S.net.send(peer, { t: 'full' }); return; }
      const nid = S.nextId++;
      const name = String(m.name || '모험가').slice(0, 12), cls = HD.CLASSES[m.cls] ? m.cls : 'knight';
      S.players.set(nid, { id: nid, name, cls, color, local: false, peer });
      S.peerToId.set(peer, nid);
      const p = S.sim.addPlayer(nid, name, cls, color);
      S.net.send(peer, { t: 'welcome', id: nid, started: S.started });
      if (S.started) {
        S.net.send(peer, { t: 'f', seed: S.sim.seed, floor: S.sim.floor, loop: S.sim.loop });
        p.inv = 2; S.sim.metaDirty = true;
      }
      toast(name + ' 님이 들어왔어요'); A.play('join');
      broadcastLobby(); renderLobby();
      return;
    }
    if (id === undefined) return;
    const pl = S.sim.player(id); if (!pl) return;
    if (m.t === 'i') {
      const inp = pl.input;
      inp.mx = HD.clamp(+m.mx || 0, -1, 1); inp.my = HD.clamp(+m.my || 0, -1, 1); inp.a = +m.a || 0;
      inp.fire = !!m.f; inp.skill = !!m.s; if (m.d) inp.dash = true; inp.seq = m.q | 0;
    } else if (m.t === 'pk') S.sim.pick(id, m.i | 0);
    else if (m.t === 'cl' && !S.started && HD.CLASSES[m.cls]) { const pp = S.players.get(id); pp.cls = m.cls; pl.cls = m.cls; S.sim.recompute(pl); broadcastLobby(); renderLobby(); }
  }
  function hostOnClose(peer) {
    const id = S.peerToId.get(peer); if (id === undefined) return;
    const p = S.players.get(id);
    S.peerToId.delete(peer); S.lastSeen.delete(peer); S.players.delete(id); S.sim.removePlayer(id);
    toast((p ? p.name : '플레이어') + ' 님이 나갔어요');
    broadcastLobby(); renderLobby();
  }
  function hostStart() {
    S.started = true; S.sim.startRun();
    // practice: ?boss=1..6 starts the run at that boss (cards for the skipped bosses are handed out)
    const pb = HD.BOSS_RUSH ? parseInt(params.get('boss'), 10) : 0;
    if (pb >= 2 && pb <= 6) { S.sim.startFloor(pb, 0); for (const p of S.sim.players) { p.pending = 1 + 2 * (pb - 1); S.sim.makeOffers(p); } S.sim.metaDirty = true; }
    S.sim.events.length = 0;
    if (!HD.BOSS_RUSH) S.sim.ev('bn', '1층', HD.biomeFor(1).name);
    if (S.net) { S.net.broadcast({ t: 'go' }); }
    broadcastLobby();
    R.focus = [...S.players.values()].filter(p => p.local).map(p => p.id);
    S.overShownAt = 0; S.winShown = false; S.cardsKey = null;
    setMode('game'); A.setMode('calm');
  }

  function renderLobby() {
    if (S.mode !== 'lobby') return;
    const host = S.role === 'host';
    const pls = host ? [...S.players.values()] : (S.lobby ? S.lobby.pl : []);
    $('#lobbyTitle').textContent = host ? '방을 만들었어요' : '방에 들어왔어요';
    $('#lobbyCode').textContent = host ? (S.code || '-----') : (S.lobby ? S.lobby.code : '');
    const qrBox = $('#qrBox'); qrBox.innerHTML = '';
    const url = host && S.code ? HD.joinUrl(S.code) : '';
    if (host && S.netOk && url && !/^#/.test(url)) {
      qrBox.appendChild(HD.qrCanvas(url, 5));
      $('#joinUrl').textContent = url; $('#joinUrlRow').classList.remove('hidden');
    } else $('#joinUrlRow').classList.add('hidden');
    if (host && S.netOk && HD.inArtifact() && !HD.ARTIFACT_URL) qrBox.innerHTML = '<p class="muted">코드를 알려 주세요</p>';
    $('#netStatus').textContent = host ? (S.netOk ? (S.net && S.net.kind === 'room' ? '같은 조직 사람이 이 페이지에서 코드를 넣으면 들어와요' : '휴대폰 카메라로 QR을 찍으면 바로 들어와요') : S.netMsg) : '호스트가 시작하기를 기다리고 있어요…';
    $('#netStatus').classList.toggle('warn', host && !S.netOk && !!S.netMsg && !/여는 중/.test(S.netMsg));
    $('#qrSide').classList.toggle('hidden', !host);
    const list = $('#playerList'); list.innerHTML = '';
    for (const p of pls) {
      const row = document.createElement('div'); row.className = 'prow';
      const pc = HD.PCOLORS[p.color % 4];
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 32; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(HD.charSprite(p.cls, p.color, 0, false), 0, 0, 24, 32);
      row.appendChild(cv);
      const mine = host ? p.local : p.id === S.myId;
      const devLabel = host && p.local && p.dev ? p.dev.label : (host ? '온라인' : (p.id === S.myId ? '나' : p.local ? '호스트 화면' : '온라인'));
      row.insertAdjacentHTML('beforeend', `<div class="pinfo"><b style="color:${pc.c}">${esc(p.name)}</b><small>${esc(devLabel)}</small></div>`);
      const chips = document.createElement('div'); chips.className = 'chips';
      for (const k of HD.CLASS_KEYS) {
        const b = document.createElement('button'); b.textContent = HD.CLASSES[k].name; b.className = 'chip' + (p.cls === k ? ' on' : ''); b.disabled = !mine;
        b.onclick = () => {
          A.play('click');
          if (host) { const pp = S.players.get(p.id); pp.cls = k; const sp = S.sim.player(p.id); sp.cls = k; S.sim.recompute(sp); if (p.id === 0) { prefs.cls = k; savePrefs(); } broadcastLobby(); renderLobby(); }
          else { prefs.cls = k; savePrefs(); S.net.send({ t: 'cl', cls: k }); }
        };
        chips.appendChild(b);
      }
      row.appendChild(chips);
      if (host && p.local && p.id !== 0) { const rm = document.createElement('button'); rm.className = 'chip rm'; rm.textContent = '빼기'; rm.onclick = () => { S.players.delete(p.id); S.sim.removePlayer(p.id); broadcastLobby(); renderLobby(); }; row.appendChild(rm); }
      list.appendChild(row);
    }
    $('#lobbyHostBtns').classList.toggle('hidden', !host);
    $('#btnAddKb2').disabled = !host || [...S.players.values()].some(p => p.dev && p.dev.kind === 'kb2') || pls.length >= 4;
    $('#lobbyCount').textContent = `${pls.length} / 4명`;
  }
  $('#btnStart').onclick = () => { A.init(); A.play('click'); hostStart(); };
  $('#btnAddKb2').onclick = () => { A.play('click'); addLocal(new I.KB2(), '플레이어' + (S.players.size + 1), 'ranger'); broadcastLobby(); renderLobby(); };
  $('#btnLobbyBack').onclick = () => { A.play('click'); leave(); };
  $('#btnCopy').onclick = () => { const u = $('#joinUrl').textContent; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('주소를 복사했어요'), () => toast('복사가 안 돼요. 주소를 길게 눌러 복사해 주세요')); };

  /* ---------------- client ---------------- */
  function joinGame(code) {
    cleanupNet();
    S.role = 'client'; S.code = code; S.started = false; S.myId = -1; S.lobby = null; S.seq = 0;
    const t = HD.makeClientTransport();
    if (!t) { toast('이 브라우저는 온라인 참가를 지원하지 않아요'); return; }
    S.net = t;
    $('#btnJoin').disabled = true; $('#btnJoin').textContent = '연결 중…';
    t.onData = m => clientOnData(m);
    t.onClose = () => { if (S.role === 'client') { toast('호스트와 연결이 끊겼어요', 4000); leave(true); } };
    t.connect(code).then(() => {
      t.send({ t: 'hello', name: prefs.name, cls: prefs.cls, v: HD.VERSION });
    }).catch(err => {
      const type = err && err.type;
      toast(type === 'peer-unavailable' ? `방 ${code}을(를) 찾지 못했어요. 코드를 확인하거나 호스트가 방을 열어 두었는지 확인해 주세요.` : (err && err.message === 'timeout') ? '연결 시간이 초과됐어요. 같은 와이파이가 아니면 방화벽 때문에 막힐 수도 있어요.' : '연결하지 못했어요 (' + (type || (err && err.message) || '오류') + ')', 5000);
      cleanupNet(); S.role = null;
    }).finally(() => { $('#btnJoin').disabled = false; $('#btnJoin').textContent = '참가하기'; });
  }
  function clientOnData(m) {
    if (!m || typeof m !== 'object') return;
    S.lastHost = performance.now();
    switch (m.t) {
      case 'welcome':
        S.myId = m.id; world = new HD.World(); world.initPred(m.id); R.setWorld(world); R.focus = [m.id];
        if (m.started) { S.started = true; setMode('game'); } else setMode('lobby');
        A.play('join'); renderLobby();
        break;
      case 'lobby': S.lobby = m; renderLobby(); break;
      case 'go': S.started = true; S.overShownAt = 0; S.winShown = false; S.cardsKey = null; setMode('game'); break;
      case 'f': if (world) { world.setFloor(m.seed, m.floor, m.loop); if (S.mode !== 'game') setMode('game'); S.started = true; } break;
      case 'm': if (world) world.applyMeta(m); break;
      case 's': if (world && world.map) world.applySnap(m); break;
      case 'full': toast('방이 꽉 찼어요 (최대 4명)', 4000); leave(true); break;
      case 'ver': toast('호스트와 게임 버전이 달라요. 새로고침해 주세요.', 5000); leave(true); break;
      case 'bye': toast('호스트가 방을 닫았어요', 4000); leave(true); break;
    }
  }

  function cleanupNet() { if (S.net) { try { if (S.role === 'host') S.net.broadcast({ t: 'bye' }); } catch (e) { /* ignore */ } setTimeout(((n) => () => n.close())(S.net), 120); } S.net = null; S.netOk = false; }
  function leave(silent) {
    cleanupNet(); S.role = null; S.sim = null; S.players.clear(); S.lastSeen.clear(); S.peerToId.clear(); S.lastHost = 0; S.started = false; S.paused = false; S.menuOpen = false;
    show('#menu', false); show('#over', false); show('#invite', false);
    if (location.search.indexOf('join=') >= 0 || /#join-/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + (params.get('net') ? '?net=' + params.get('net') : '')); } catch (e) { /* ignore */ } }
    S.joinCode = '';
    demoWorld(); buildTitle(); setMode('title'); A.setMode('calm');
    void silent;
  }

  /* ---------------- input helpers ---------------- */
  function nearestEnemy(p, range) {
    let best = null, bd = range * range;
    for (const e of world.enemies.values()) {
      const d = HD.dist2(p.x, p.y, e.x, e.y);
      if (d < bd && HD.los(world.map, p.x, p.y - 4, e.x, e.y - 4)) { bd = d; best = e; }
    }
    return best;
  }
  function readDevice(dev, pid) {
    const p = world.players.get(pid);
    const ctx = { kb2Active: [...S.players.values()].some(q => q.local && q.dev && q.dev.kind === 'kb2') };
    if (p) { const [sx, sy] = R.toScreen(p.x, p.y - 6); ctx.screenPos = [sx / R.dpr, sy / R.dpr]; }
    const o = dev.poll(ctx);
    if (p && !o.aimed && o.auto) {
      const cls = p.cls || 'knight';
      const t = nearestEnemy(p, cls === 'knight' ? 60 : 175);
      if (t) { o.a = Math.atan2(t.y - p.y, t.x - p.x); if (dev === myDev && touchDevice && touch.auto && (cls !== 'knight' || HD.dist2(t.x, t.y, p.x, p.y) < 46 * 46)) o.fire = true; }
    }
    return o;
  }
  function pickCard(pid, idx) {
    const pm = world.meta.get(pid); if (!pm || !pm.pending || !pm.offers[idx]) return;
    A.play('click');
    if (S.role === 'host') S.sim.pick(pid, idx); else S.net.send({ t: 'pk', i: idx });
    pm.pending = 0; S.cardsKey = null;
  }

  /* ---------------- per tick ---------------- */
  function hostTick() {
    for (const lp of S.players.values()) {
      if (!lp.local) continue;
      const sp = S.sim.player(lp.id); if (!sp) continue;
      const o = readDevice(lp.dev, lp.id);
      const inp = sp.input; inp.mx = o.mx; inp.my = o.my; inp.a = o.a; inp.fire = o.fire; inp.skill = o.skill; if (o.dash) inp.dash = true; inp.seq++;
      if (o.card >= 0) pickCard(lp.id, o.card);
      if (o.start) toggleMenu();
    }
    if (S.net && ++S.wdTick % 60 === 0) {
      const now = performance.now();
      for (const [peer, t] of S.lastSeen) if (now - t > 15000 && S.peerToId.has(peer)) { try { S.net.send(peer, { t: 'bye' }); } catch (e) {} hostOnClose(peer); }
    }
    const anyRemote = [...S.players.values()].some(p => !p.local);
    const pendingLocal = !anyRemote && [...world.meta.values()].some(m => m.pending > 0);
    S.paused = !anyRemote && (S.menuOpen || pendingLocal);
    if (!S.paused) S.sim.step(HD.TICK);
  }
  function clientTick(n) {
    const o = readDevice(myDev, S.myId);
    S.seq++;
    const inp = { mx: o.mx, my: o.my, a: o.a, fire: o.fire, skill: o.skill, dash: o.dash, seq: S.seq };
    if (o.dash) S.dashLatch = true;
    world.predictTick(inp, HD.TICK);
    if (o.card >= 0) pickCard(S.myId, o.card);
    if (o.start) toggleMenu();
    if (n % INPUT_EVERY() === 0) {
      S.net.send({ t: 'i', mx: +o.mx.toFixed(2), my: +o.my.toFixed(2), a: +o.a.toFixed(3), f: o.fire ? 1 : 0, s: o.skill ? 1 : 0, d: S.dashLatch ? 1 : 0, q: S.seq });
      S.dashLatch = false;
    }
  }

  /* ---------------- HUD ---------------- */
  function fmtTime(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function updateHud() {
    const w = world; if (!w || !w.map) return;
    $('#hFloor').textContent = (w.loop ? `심연 ${w.loop + 1}회차 · ` : '') + (HD.BOSS_RUSH ? `보스 ${((w.floor - 1) % 6) + 1}/6` : `${w.floor}층`);
    const need = HD.xpNeed(w.level);
    $('#hLevel').textContent = 'Lv ' + w.level;
    $('#hXp').style.width = Math.min(100, w.xp / need * 100) + '%';
    $('#hGold').textContent = w.gold; $('#hKills').textContent = w.kills; $('#hTime').textContent = fmtTime(w.runTime);
    // local player panels
    const ids = R.focus;
    const box = $('#hPlayers');
    if (box.childElementCount !== ids.length) { box.innerHTML = ids.map(id => `<div class="pp" data-id="${id}"><div class="ppTop"><b></b><span class="hpTxt"></span></div><div class="bar hp"><i></i></div><div class="ppBot"><span class="dash"></span><span class="skill"><i></i><em>스킬</em></span></div></div>`).join(''); }
    ids.forEach((id, k) => {
      const el = box.children[k]; const p = w.players.get(id), pm = w.meta.get(id); if (!p || !pm) return;
      const pc = HD.PCOLORS[pm.color % 4];
      el.style.borderColor = pc.c;
      el.querySelector('b').textContent = pm.name + ' · ' + HD.CLASSES[pm.cls].name; el.querySelector('b').style.color = pc.c;
      const hp = Math.max(0, Math.ceil(p.hp)), max = pm.st.maxHp;
      el.querySelector('.hpTxt').textContent = p.downed ? '쓰러짐' : `${hp} / ${max}`;
      el.querySelector('.hp i').style.width = (p.downed ? 0 : HD.clamp(hp / max, 0, 1) * 100) + '%';
      const dc = (w.pred && w.pred.id === id && w.pred.st) ? w.pred.dashCharges : p.dashCharges;
      el.querySelector('.dash').innerHTML = '대시 ' + Array.from({ length: pm.st.dashMax }, (_, i) => `<i class="${i < dc ? 'on' : ''}"></i>`).join('');
      const cdf = pm.st.cd ? HD.clamp(p.skillT / pm.st.cd, 0, 1) : 0;
      const sk = el.querySelector('.skill'); sk.classList.toggle('ready', cdf <= 0); sk.querySelector('i').style.width = ((1 - cdf) * 100) + '%';
      sk.querySelector('em').textContent = HD.CLASSES[pm.cls].skillName || '스킬';
    });
    // teammates (not local)
    const mates = [...w.players.values()].filter(p => ids.indexOf(p.id) < 0);
    $('#hMates').innerHTML = mates.map(p => { const pm = w.meta.get(p.id); if (!pm) return ''; const pc = HD.PCOLORS[pm.color % 4]; const f = p.downed ? 0 : HD.clamp(p.hp / pm.st.maxHp, 0, 1); return `<div class="mate"><b style="color:${pc.c}">${esc(pm.name)}</b><div class="bar"><i style="width:${f * 100}%"></i></div>${p.downed ? '<small>쓰러짐 · 옆에 서서 살려 주세요</small>' : ''}</div>`; }).join('');
    // boss
    if (w.boss) { show('#bossBar', true); $('#bossName').textContent = HD.ENEMIES[HD.ENEMY_KEYS[w.boss[2]]].name; $('#bossHp').style.width = HD.clamp(w.boss[0] / w.boss[1], 0, 1) * 100 + '%'; } else show('#bossBar', false);
    // hints
    let hint = '';
    if (w.stairsOpen) { const alive = [...w.players.values()].filter(p => !p.downed).length; hint = w.players.size > 1 ? `계단이 열렸어요! 모두 계단 위에 모이면 내려가요 (${w.gather}/${alive})` : '계단이 열렸어요! 계단 위에 서면 내려가요'; }
    else if (w.rlKey) hint = HD.BOSS_RUSH ? (w.boss ? '' : '보스가 깨어나고 있어요…') : '문이 잠겼어요! 적을 모두 쓰러뜨리세요';
    const me = w.players.get(ids[0]); if (me && me.downed) hint = w.players.size > 1 ? '쓰러졌어요… 동료가 옆에 서 있으면 살아나요' : hint;
    $('#hHint').textContent = hint; $('#hHint').classList.toggle('hidden', !hint);
    $('#btnInvite').classList.toggle('hidden', !(S.role === 'host' && S.netOk));
    $('#pausedTag').classList.add('hidden'); // pause reason is shown inside the card panel
    A.setMode(w.boss ? 'boss' : w.rlKey ? 'fight' : 'calm');
  }
  function updateCards() {
    const w = world; const ids = R.focus;
    const pend = ids.map(id => w.meta.get(id)).filter(pm => pm && pm.pending > 0 && pm.offers && pm.offers.length);
    const key = pend.map(pm => pm.id + ':' + pm.offers.join(',') + ':' + pm.pending).join('|');
    if (key === S.cardsKey) return; S.cardsKey = key;
    const box = $('#cards');
    if (!pend.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.classList.remove('hidden');
    box.innerHTML = pend.map(pm => {
      const pc = HD.PCOLORS[pm.color % 4];
      const lp = S.role === 'host' ? S.players.get(pm.id) : null;
      const keyset = lp && lp.dev && lp.dev.kind === 'kb2' ? ['7', '8', '9'] : lp && lp.dev && lp.dev.kind === 'pad' ? ['◀', '▲', '▶'] : touchDevice ? ['', '', ''] : ['1', '2', '3'];
      return `<div class="cardSet" style="--pc:${pc.c}"><h3><b style="color:${pc.c}">${esc(pm.name)}</b> 레벨 업! 강화를 하나 고르세요${pm.pending > 1 ? ` <small>(${pm.pending}개 남음)</small>` : ''}</h3><div class="cardRow">` +
        pm.offers.map((k, i) => { const u = HD.UPGRADES[k]; const lv = (pm.ups[k] || 0); return `<button class="ucard" data-pid="${pm.id}" data-i="${i}"><canvas data-icon="${u.icon[0]}" data-col="${u.icon[1]}" width="36" height="36"></canvas><b>${esc(u.name)}</b><small>${esc(u.desc)}</small><em>${lv ? 'Lv ' + lv + ' → ' + (lv + 1) : '새 강화'}</em>${keyset[i] ? `<kbd>${keyset[i]}</kbd>` : ''}</button>`; }).join('') +
        '</div></div>';
    }).join('') + ([...S.players.values()].some(p => !p.local) || S.role === 'client'
      ? '<p class="cardNote">온라인 중에는 고르는 동안에도 게임이 계속돼요!</p>'
      : '<p class="cardNote paused">⏸ 잠깐 멈췄어요 · 강화를 고르면 이어서 진행돼요</p>');
    box.querySelectorAll('canvas[data-icon]').forEach(c => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(HD.icon(c.dataset.icon, c.dataset.col, 4), 0, 0); });
    box.querySelectorAll('.ucard').forEach(b => b.onclick = () => pickCard(+b.dataset.pid, +b.dataset.i));
  }
  function updateOver() {
    const w = world;
    if (w.won && !S.winShown) { S.winShown = true; show('#victory', true); A.play('win'); }
    if (!w.over) { if (!$('#over').classList.contains('hidden')) show('#over', false); S.overShownAt = 0; return; }
    if (!S.overShownAt) { S.overShownAt = performance.now(); return; }
    if (performance.now() - S.overShownAt < 1500 || !$('#over').classList.contains('hidden')) return;
    const rows = [...w.meta.values()].map(pm => { const pc = HD.PCOLORS[pm.color % 4]; const ups = Object.entries(pm.ups).map(([k, v]) => HD.UPGRADES[k].name + (v > 1 ? '×' + v : '')).join(', ') || '-'; const rel = pm.relics.map(r => HD.RELICS[r].name).join(', ') || '-'; return `<tr><td style="color:${pc.c}">${esc(pm.name)}</td><td>${HD.CLASSES[pm.cls].name}</td><td>${pm.kills || 0}</td><td>${Math.round(pm.dmg || 0)}</td><td class="small">${esc(ups)}</td><td class="small">${esc(rel)}</td></tr>`; }).join('');
    $('#overStats').innerHTML = `<div class="sumRow"><div><b>${(w.loop ? `심연 ${w.loop + 1}회차 ` : '') + (HD.BOSS_RUSH ? `보스 ${((w.floor - 1) % 6) + 1}/6` : w.floor + '층')}</b><small>도달</small></div><div><b>Lv ${w.level}</b><small>팀 레벨</small></div><div><b>${w.kills}</b><small>처치</small></div><div><b>${w.gold}</b><small>골드</small></div><div><b>${fmtTime(w.runTime)}</b><small>시간</small></div></div><table><thead><tr><th>이름</th><th>직업</th><th>처치</th><th>피해량</th><th>강화</th><th>유물</th></tr></thead><tbody>${rows}</tbody></table>`;
    $('#btnRetry').classList.toggle('hidden', S.role !== 'host');
    $('#overWait').classList.toggle('hidden', S.role === 'host');
    show('#over', true);
  }
  $('#btnRetry').onclick = () => { A.play('click'); show('#over', false); hostStart(); };
  $('#btnOverLeave').onclick = () => { A.play('click'); leave(); };
  $('#btnVictoryClose').onclick = () => { A.play('click'); show('#victory', false); };

  /* ---------------- menu / invite ---------------- */
  function toggleMenu(force) {
    if (S.mode !== 'game') return;
    S.menuOpen = force !== undefined ? force : !S.menuOpen;
    show('#menu', S.menuOpen);
    if (S.menuOpen) {
      const anyRemote = S.role === 'client' || [...S.players.values()].some(p => !p.local);
      $('#menuNote').textContent = anyRemote ? '온라인 협동 중에는 게임이 멈추지 않아요' : '게임을 잠시 멈췄어요';
      $('#mSfx').textContent = '효과음 ' + (A.st.sfx ? '켬' : '끔'); $('#mMus').textContent = '음악 ' + (A.st.music ? '켬' : '끔');
      $('#mInvite').classList.toggle('hidden', !(S.role === 'host' && S.netOk));
    }
  }
  $('#btnMenu').onclick = () => toggleMenu();
  $('#mResume').onclick = () => toggleMenu(false);
  $('#mSfx').onclick = () => { A.toggleSfx(); toggleMenu(true); };
  $('#mMus').onclick = () => { A.toggleMusic(); toggleMenu(true); };
  $('#mLeave').onclick = () => { toggleMenu(false); leave(); };
  function openInvite() {
    const url = HD.joinUrl(S.code); const box = $('#inviteQr'); box.innerHTML = '';
    if (!/^#/.test(url)) box.appendChild(HD.qrCanvas(url, 5));
    $('#inviteCode').textContent = S.code; $('#inviteUrl').textContent = /^#/.test(url) ? '' : url;
    show('#invite', true);
  }
  $('#mInvite').onclick = () => { toggleMenu(false); openInvite(); };
  $('#btnInvite').onclick = openInvite;
  $('#inviteClose').onclick = () => show('#invite', false);
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('#invite').classList.contains('hidden')) show('#invite', false); else if (!$('#help').classList.contains('hidden')) show('#help', false); else toggleMenu(); }
    if (e.code === 'KeyM' && S.mode === 'game') { R.showMini = !R.showMini; }
  });

  /* ---------------- lobby gamepad join ---------------- */
  const padPrev = {};
  function lobbyPads() {
    if (S.mode !== 'lobby' || S.role !== 'host') return;
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const used = usedPads();
    for (let i = 0; i < gps.length; i++) {
      const g = gps[i]; if (!g) continue;
      const a = !!(g.buttons[0] && g.buttons[0].pressed), st = !!(g.buttons[9] && g.buttons[9].pressed);
      if (a && !padPrev[i] && !used.has(i) && S.players.size < 4 && I.pads().length > 1) { addLocal(new I.Pad(i), '플레이어' + (S.players.size + 1), 'mage'); broadcastLobby(); renderLobby(); A.play('join'); }
      if (st && !padPrev['s' + i]) hostStart();
      padPrev[i] = a; padPrev['s' + i] = st;
    }
  }

  /* ---------------- main loop ---------------- */
  let last = performance.now(), tickN = 0;
  function frame(now) {
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (S.mode === 'game' && world && world.map) {
      S.acc += dt; let ticks = 0;
      while (S.acc >= HD.TICK && ticks < 6) {
        S.acc -= HD.TICK; ticks++; tickN++;
        if (S.role === 'host') hostTick(); else if (S.role === 'client') clientTick(tickN);
      }
      if (ticks) I.endFrame();
      if (S.acc > HD.TICK * 6) S.acc = 0;
      if (S.role === 'host') {
        const evs = S.sim.events.splice(0);
        const snap = S.sim.snapshot();
        world.applySnap(snap); world.applyEvents(evs);
        for (const e of evs) S.outbox.push(e);
        if (S.sim.metaDirty) { S.sim.metaDirty = false; const m = S.sim.meta(); world.applyMeta(m); if (S.net) S.net.broadcast(m); }
        S.sendT += dt;
        if (S.sendT >= SNAP_DT()) {
          S.sendT = 0;
          if (S.net && S.net.count && S.net.count() > 0) { snap.ev = S.outbox; S.net.broadcast(snap); }
          S.outbox = [];
        }
      }
    } else if (S.mode === 'lobby') { lobbyPads(); I.endFrame(); }
    else I.endFrame();

    if (world) {
      world.update(dt);
      const local = new Set(R.focus);
      for (const e of world.fx) { R.onFx(e); A.onFx(e, local); }
      world.fx.length = 0;
      R.update(dt);
    }
    R.draw();
    if (S.mode === 'game' && world && world.map) {
      S.hudT += dt; if (S.hudT > 0.08) { S.hudT = 0; updateHud(); updateCards(); updateOver(); }
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- boot ---------------- */
  window.addEventListener('pointerdown', () => A.init(), { once: true });
  window.addEventListener('keydown', () => A.init(), { once: true });
  demoWorld(); buildTitle(); setMode('title');
  $('#ver').textContent = 'v' + HD.VERSION;
  requestAnimationFrame(frame);
  // hot reload support inside Claude artifacts
  try { if (window.claude && window.claude.hot) window.claude.hot.ready && window.claude.hot.ready(); } catch (e) { /* ignore */ }
  HD.debug = { S, R, get world() { return world; }, hostLobby, hostStart, joinGame, leave };
})();
