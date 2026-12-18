/* HOLLOWDEEP — networking transports.
   The host's browser runs the game; other players connect straight to it (peer to peer).
   - PeerTransport: WebRTC data channels through PeerJS (used on GitHub Pages or any normal web host)
   - RoomTransport: Claude artifact "room" (used when this page runs as a Claude artifact, where WebRTC is blocked)
   - BcTransport:   BroadcastChannel between tabs of one browser (for testing on one computer) */
'use strict';
(function () {
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  HD.makeCode = () => { let s = ''; for (let i = 0; i < 5; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; };
  HD.cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const PEER_PREFIX = 'hollowdeep-v1-';
  const params = new URLSearchParams(location.search);

  HD.inArtifact = () => !!(window.claude && typeof window.claude.use === 'function');
  HD.webrtcOK = () => typeof RTCPeerConnection !== 'undefined' && typeof window.Peer !== 'undefined' && !HD.inArtifact();

  function peerOptions() {
    const o = { debug: 1 };
    const sig = params.get('signal'); // optional own signalling server: ?signal=myhost:9000
    if (sig) { const [host, port] = sig.split(':'); o.host = host; o.port = +(port || 443); o.path = params.get('signalpath') || '/'; o.secure = location.protocol === 'https:' && host !== 'localhost'; }
    return o;
  }

  /* ---------------- PeerJS (WebRTC) ---------------- */
  class PeerHost {
    constructor() { this.conns = new Map(); this.kind = 'peer'; }
    start(code) {
      return new Promise((resolve, reject) => {
        let opened = false;
        this.peer = new window.Peer(PEER_PREFIX + code, peerOptions());
        this.peer.on('open', () => { opened = true; resolve(); });
        this.peer.on('error', err => { if (!opened) reject(err); else if (this.onError) this.onError(err); });
        this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* ignore */ } });
        this.peer.on('connection', conn => {
          conn.on('open', () => { this.conns.set(conn.peer, conn); this.onConn && this.onConn(conn.peer); });
          conn.on('data', d => this.onData && this.onData(conn.peer, d));
          const bye = () => { if (this.conns.delete(conn.peer)) this.onClose && this.onClose(conn.peer); };
          conn.on('close', bye); conn.on('error', bye);
        });
      });
    }
    send(id, msg) { const c = this.conns.get(id); if (c && c.open) { try { c.send(msg); } catch (e) { /* closed */ } } }
    broadcast(msg) { for (const id of this.conns.keys()) this.send(id, msg); }
    count() { return this.conns.size; }
    close() { try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } this.conns.clear(); }
  }
  class PeerClient {
    constructor() { this.kind = 'peer'; }
    connect(code) {
      return new Promise((resolve, reject) => {
        let done = false;
        const fail = e => { if (!done) { done = true; reject(e); } else this.onClose && this.onClose(); };
        const timer = setTimeout(() => fail(new Error('timeout')), 20000);
        this.peer = new window.Peer(peerOptions());
        this.peer.on('error', fail);
        this.peer.on('open', () => {
          const conn = this.peer.connect(PEER_PREFIX + code, { serialization: 'json', reliable: true });
          conn.on('open', () => { clearTimeout(timer); done = true; this.conn = conn; resolve(); });
          conn.on('data', d => this.onData && this.onData(d));
          conn.on('close', () => { if (done) this.onClose && this.onClose(); });
          conn.on('error', fail);
        });
      });
    }
    send(msg) { if (this.conn && this.conn.open) { try { this.conn.send(msg); } catch (e) { /* ignore */ } } }
    close() { try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } }
  }

  /* ---------------- BroadcastChannel (same browser, for testing) ---------------- */
  class BcHost {
    constructor() { this.kind = 'bc'; this.peers = new Set(); }
    start(code) {
      this.ch = new BroadcastChannel('hollowdeep-' + code);
      this.ch.onmessage = ev => {
        const m = ev.data; if (!m || m.to !== 'host') return;
        if (m.k === 'hello') { if (!this.peers.has(m.from)) { this.peers.add(m.from); this.ch.postMessage({ to: m.from, k: 'ok' }); this.onConn && this.onConn(m.from); } }
        else if (m.k === 'bye') { if (this.peers.delete(m.from)) this.onClose && this.onClose(m.from); }
        else if (m.k === 'd' && this.peers.has(m.from)) this.onData && this.onData(m.from, m.d);
      };
      return Promise.resolve();
    }
    send(id, msg) { this.ch.postMessage({ to: id, k: 'd', d: msg }); }
    broadcast(msg) { if (this.peers.size) this.ch.postMessage({ to: '*', k: 'd', d: msg }); }
    count() { return this.peers.size; }
    close() { if (this.ch) { this.ch.postMessage({ to: '*', k: 'bye' }); this.ch.close(); } }
  }
  class BcClient {
    constructor() { this.kind = 'bc'; this.me = 'c' + Math.random().toString(36).slice(2, 9); }
    connect(code) {
      return new Promise((resolve, reject) => {
        this.ch = new BroadcastChannel('hollowdeep-' + code);
        const timer = setTimeout(() => reject(new Error('timeout')), 5000);
        this.ch.onmessage = ev => {
          const m = ev.data; if (!m || (m.to !== this.me && m.to !== '*')) return;
          if (m.k === 'ok') { clearTimeout(timer); resolve(); }
          else if (m.k === 'bye') this.onClose && this.onClose();
          else if (m.k === 'd') this.onData && this.onData(m.d);
        };
        this.ch.postMessage({ to: 'host', from: this.me, k: 'hello' });
        addEventListener('beforeunload', () => this.ch.postMessage({ to: 'host', from: this.me, k: 'bye' }));
      });
    }
    send(msg) { this.ch.postMessage({ to: 'host', from: this.me, k: 'd', d: msg }); }
    close() { if (this.ch) { this.ch.postMessage({ to: 'host', from: this.me, k: 'bye' }); this.ch.close(); } }
  }

  /* ---------------- Claude artifact room ---------------- */
  const CHUNK = 3300;
  function chunker(emit) {
    let n = 0;
    return (to, msg) => {
      const s = JSON.stringify(msg);
      if (s.length <= CHUNK) return emit({ to, d: msg });
      const id = (n++ % 1000), parts = Math.ceil(s.length / CHUNK);
      for (let i = 0; i < parts; i++) emit({ to, c: id, i, n: parts, s: s.slice(i * CHUNK, (i + 1) * CHUNK) });
    };
  }
  function assembler() {
    const buf = new Map();
    return (from, data) => {
      if (!data) return null;
      if (data.d !== undefined) return data.d;
      if (data.c === undefined) return null;
      const key = from + ':' + data.c;
      let b = buf.get(key); if (!b) { b = { n: data.n, parts: [], got: 0 }; buf.set(key, b); }
      if (b.parts[data.i] === undefined) { b.parts[data.i] = data.s; b.got++; }
      if (b.got === b.n) { buf.delete(key); try { return JSON.parse(b.parts.join('')); } catch (e) { return null; } }
      if (buf.size > 40) buf.delete(buf.keys().next().value);
      return null;
    };
  }
  class RoomHost {
    constructor() { this.kind = 'room'; this.peers = new Set(); }
    async start(code) {
      const room = await window.claude.use('room');
      if (!room) throw new Error('room-unavailable');
      this.r = await room.join('hd-' + code.toLowerCase());
      const asm = assembler();
      this.emit = chunker(d => this.r.emit('h', d).catch(() => { }));
      this.r.on('c', m => {
        if (m.sameTab) return;
        const msg = asm(m.peer, m.data); if (!msg) return;
        if (!this.peers.has(m.peer)) { this.peers.add(m.peer); this.onConn && this.onConn(m.peer); }
        this.onData && this.onData(m.peer, msg);
      });
      this.r.onPeers(ch => { for (const p of ch.left) if (this.peers.delete(p.peer)) this.onClose && this.onClose(p.peer); });
    }
    send(id, msg) { this.emit && this.emit(id, msg); }
    broadcast(msg) { if (this.peers.size) this.emit('*', msg); }
    count() { return this.peers.size; }
    close() { try { this.r && this.r.leave(); } catch (e) { /* ignore */ } }
  }
  class RoomClient {
    constructor() { this.kind = 'room'; }
    async connect(code) {
      const room = await window.claude.use('room');
      if (!room) throw new Error('room-unavailable');
      this.r = await room.join('hd-' + code.toLowerCase());
      const asm = assembler();
      this.emit = chunker(d => this.r.emit('c', d).catch(() => { }));
      this.me = null;
      const findMe = () => { const me = this.r.peers().find(p => p.sameTab); if (me) this.me = me.peer; };
      findMe();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), 15000);
        let ok = false;
        this.r.onPeers(ch => { findMe(); for (const p of ch.left) if (p.peer === this.host) this.onClose && this.onClose(); });
        this.r.on('h', m => {
          if (m.sameTab) return;
          const to = m.data && m.data.to; if (to !== '*' && to !== this.me) return;
          const msg = asm(m.peer, m.data); if (!msg) return;
          this.host = m.peer;
          if (!ok) { ok = true; clearTimeout(timer); resolve(); }
          this.onData && this.onData(msg);
        });
        const hello = () => { if (!ok) { this.send({ t: 'knock' }); setTimeout(hello, 1500); } };
        setTimeout(hello, 300);
      });
    }
    send(msg) { this.emit && this.emit('host', msg); }
    close() { try { this.r && this.r.leave(); } catch (e) { /* ignore */ } }
  }

  HD.makeHostTransport = function () {
    const n = params.get('net');
    if (n === 'bc') return new BcHost();
    if (HD.inArtifact()) return new RoomHost();
    if (HD.webrtcOK()) return new PeerHost();
    return null;
  };
  HD.makeClientTransport = function () {
    const n = params.get('net');
    if (n === 'bc') return new BcClient();
    if (HD.inArtifact()) return new RoomClient();
    if (HD.webrtcOK()) return new PeerClient();
    return null;
  };

  HD.ARTIFACT_URL = 'https://claude.ai/artifact/P5edDQBfRJW1W2aoAmjWDd'; // filled in after publishing (used for the QR code inside the Claude artifact)
  HD.joinUrl = function (code) {
    if (HD.inArtifact()) return (HD.ARTIFACT_URL || '') + '#join-' + code;
    const u = new URL(location.href);
    u.hash = ''; u.search = '';
    const keep = new URLSearchParams();
    ['net', 'signal', 'signalpath'].forEach(k => { if (params.get(k)) keep.set(k, params.get(k)); });
    keep.set('join', code);
    return u.origin + u.pathname + '?' + keep.toString();
  };
  HD.joinCodeFromUrl = function () {
    const j = params.get('join'); if (j) return HD.cleanCode(j);
    const h = location.hash.match(/^#join-([A-Za-z0-9]{5})$/); if (h) return HD.cleanCode(h[1]);
    return '';
  };

  /* QR code as a crisp canvas */
  HD.qrCanvas = function (text, px) {
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), quiet = 3, size = (n + quiet * 2) * px;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = '#111';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) x.fillRect((col + quiet) * px, (r + quiet) * px, px, px);
    return c;
  };
})();
