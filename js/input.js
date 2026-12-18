/* HOLLOWDEEP — input devices: keyboard+mouse, second keyboard player, gamepads, touch twin-sticks */
'use strict';
(function () {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since last poll (for latching)
  const mouse = { x: 0, y: 0, l: false, r: false, moved: false };
  let canvas = null;

  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; });
  addEventListener('mousedown', e => { if (e.target !== canvas) return; if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); });

  function take(code) { if (pressed.has(code)) { pressed.delete(code); return true; } return false; }

  /* ---------- device kinds ---------- */
  // each device returns {mx, my, a, aimed, fire, skill, dash, card} where card = 0..2 or -1
  class KBM {
    constructor() { this.kind = 'kbm'; this.label = '키보드 + 마우스'; this.lastA = 0; }
    poll(ctx) {
      let mx = 0, my = 0;
      if (keys.has('KeyA') || (!ctx.kb2Active && keys.has('ArrowLeft'))) mx -= 1;
      if (keys.has('KeyD') || (!ctx.kb2Active && keys.has('ArrowRight'))) mx += 1;
      if (keys.has('KeyW') || (!ctx.kb2Active && keys.has('ArrowUp'))) my -= 1;
      if (keys.has('KeyS') || (!ctx.kb2Active && keys.has('ArrowDown'))) my += 1;
      [mx, my] = HD.norm(mx, my);
      let a = this.lastA, aimed = false;
      if (ctx.screenPos) {
        const [sx, sy] = ctx.screenPos;
        const dx = mouse.x - sx, dy = mouse.y - sy;
        if (dx * dx + dy * dy > 16) { a = Math.atan2(dy, dx); aimed = true; }
      }
      this.lastA = a;
      const fire = mouse.l || keys.has('KeyJ');
      const skill = mouse.r || keys.has('KeyE') || keys.has('KeyQ') || keys.has('KeyK');
      const dash = take('Space') || take('ShiftLeft') || take('KeyL');
      let card = -1; if (take('Digit1')) card = 0; else if (take('Digit2')) card = 1; else if (take('Digit3')) card = 2;
      const bag = take('KeyI') || take('Tab');
      return { mx, my, a, aimed, fire, skill, dash, card, bag, auto: keys.has('KeyJ') && !mouse.l };
    }
  }
  class KB2 {
    constructor() { this.kind = 'kb2'; this.label = '키보드 오른쪽 (방향키)'; this.lastA = 0; }
    poll() {
      let mx = 0, my = 0;
      if (keys.has('ArrowLeft')) mx -= 1; if (keys.has('ArrowRight')) mx += 1;
      if (keys.has('ArrowUp')) my -= 1; if (keys.has('ArrowDown')) my += 1;
      [mx, my] = HD.norm(mx, my);
      if (mx || my) this.lastA = Math.atan2(my, mx);
      const fire = keys.has('Period') || keys.has('Numpad0');
      const skill = keys.has('Slash') || keys.has('NumpadDecimal');
      const dash = take('ShiftRight') || take('NumpadEnter') || take('Enter');
      let card = -1; if (take('Digit7') || take('Numpad7')) card = 0; else if (take('Digit8') || take('Numpad8')) card = 1; else if (take('Digit9') || take('Numpad9')) card = 2;
      const bag = take('Backslash') || take('NumpadAdd');
      return { mx, my, a: this.lastA, aimed: false, fire, skill, dash, card, bag, auto: true };
    }
  }
  class Pad {
    constructor(index) { this.kind = 'pad'; this.index = index; this.label = '게임패드 ' + (index + 1); this.lastA = 0; this.prev = {}; }
    poll() {
      const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[this.index];
      const out = { mx: 0, my: 0, a: this.lastA, aimed: false, fire: false, skill: false, dash: false, card: -1, auto: true };
      if (!gp) return out;
      const dz = v => Math.abs(v) < 0.2 ? 0 : v;
      let mx = dz(gp.axes[0] || 0), my = dz(gp.axes[1] || 0);
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      out.mx = mx; out.my = my;
      const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0;
      const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
      const edge = i => { const v = btn(i); const was = this.prev[i]; this.prev[i] = v; return v && !was; };
      if (Math.hypot(ax, ay) > 0.35) { this.lastA = Math.atan2(ay, ax); out.aimed = true; out.fire = true; out.auto = false; }
      else if (l > 0.1) this.lastA = Math.atan2(my, mx);
      out.a = this.lastA;
      if (btn(7) || btn(5) && false) out.fire = true;
      if (btn(7)) out.fire = true;
      out.skill = btn(2) || btn(4) || btn(6);
      const eA = edge(0), eB = edge(1), eX = edge(2), eY = edge(3), eL = edge(14), eR = edge(15), eU = edge(12), eD = edge(13);
      out.dash = eA || edge(5);
      if (eL) out.card = 0; else if (eU || eD) out.card = 1; else if (eR) out.card = 2;
      else if (eY) out.card = 1;
      out.start = edge(9);
      out.bag = edge(8);
      out.nav = { l: eL, r: eR, u: eU, d: eD, a: eA, b: eB, x: eX };
      return out;
    }
  }
  class Touch {
    constructor(root) {
      this.kind = 'touch'; this.label = '터치'; this.lastA = 0; this.auto = true;
      this.move = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; this.aim = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
      this.dashQ = false; this.skillHeld = false; this.root = root; this.build();
    }
    build() {
      const r = this.root; r.innerHTML = '';
      const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; r.appendChild(d); return d; };
      this.stickL = mk('stick left', '<div class="knob"></div>'); this.stickR = mk('stick right', '<div class="knob"></div>');
      this.bDash = mk('tbtn dash', '<span>대시</span>'); this.bSkill = mk('tbtn skill', '<span>스킬</span>'); this.bAuto = mk('tbtn auto on', '<span>자동<br>공격</span>');
      const zoneL = mk('tzone left'), zoneR = mk('tzone right');
      const start = (st, el) => e => {
        for (const t of e.changedTouches) { if (st.id !== null) break; st.id = t.identifier; st.ox = t.clientX; st.oy = t.clientY; st.x = t.clientX; st.y = t.clientY; el.style.left = (t.clientX - 55) + 'px'; el.style.top = (t.clientY - 55) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; el.classList.add('active'); }
        e.preventDefault();
      };
      const move = st => e => { for (const t of e.changedTouches) if (t.identifier === st.id) { st.x = t.clientX; st.y = t.clientY; } e.preventDefault(); };
      const end = (st, el) => e => { for (const t of e.changedTouches) if (t.identifier === st.id) { st.id = null; el.classList.remove('active'); el.style.cssText = ''; el.querySelector('.knob').style.transform = ''; } };
      zoneL.addEventListener('touchstart', start(this.move, this.stickL), { passive: false });
      zoneR.addEventListener('touchstart', start(this.aim, this.stickR), { passive: false });
      for (const z of [zoneL, zoneR]) { z.addEventListener('touchmove', move(z === zoneL ? this.move : this.aim), { passive: false }); z.addEventListener('touchend', end(z === zoneL ? this.move : this.aim, z === zoneL ? this.stickL : this.stickR)); z.addEventListener('touchcancel', end(z === zoneL ? this.move : this.aim, z === zoneL ? this.stickL : this.stickR)); }
      const tap = (el, fn, up) => { el.addEventListener('touchstart', e => { fn(); el.classList.add('down'); e.preventDefault(); e.stopPropagation(); }, { passive: false }); el.addEventListener('touchend', e => { el.classList.remove('down'); if (up) up(); e.preventDefault(); }, { passive: false }); };
      tap(this.bDash, () => { this.dashQ = true; });
      tap(this.bSkill, () => { this.skillHeld = true; }, () => { this.skillHeld = false; });
      tap(this.bAuto, () => { this.auto = !this.auto; this.bAuto.classList.toggle('on', this.auto); });
    }
    stickVec(st, el) {
      if (st.id === null) return [0, 0, 0];
      let dx = st.x - st.ox, dy = st.y - st.oy; const l = Math.hypot(dx, dy), max = 45;
      if (l > max) { dx = dx / l * max; dy = dy / l * max; }
      el.querySelector('.knob').style.transform = `translate(${dx}px, ${dy}px)`;
      const m = Math.min(1, l / max); return l > 4 ? [dx / Math.max(l, 1e-6) * m, dy / Math.max(l, 1e-6) * m, m] : [0, 0, 0];
    }
    poll() {
      const [mx, my] = this.stickVec(this.move, this.stickL);
      const [ax, ay, am] = this.stickVec(this.aim, this.stickR);
      let aimed = false, fire = false;
      if (am > 0.25) { this.lastA = Math.atan2(ay, ax); aimed = true; fire = true; }
      else if (mx || my) this.lastA = Math.atan2(my, mx);
      const dash = this.dashQ; this.dashQ = false;
      return { mx, my, a: this.lastA, aimed, fire, skill: this.skillHeld, dash, card: -1, auto: this.auto && !aimed };
    }
    show(v) { this.root.style.display = v ? 'block' : 'none'; }
  }

  HD.Input = {
    keys, mouse, take,
    setCanvas(c) { canvas = c; },
    KBM, KB2, Pad, Touch,
    isTouch: () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
    pads() { const g = navigator.getGamepads ? navigator.getGamepads() : []; const out = []; for (let i = 0; i < g.length; i++) if (g[i]) out.push(i); return out; },
    endFrame() { pressed.clear(); },
  };
})();
