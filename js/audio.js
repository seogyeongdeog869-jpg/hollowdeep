/* HOLLOWDEEP — all sound is synthesized with WebAudio (no audio files) */
'use strict';
(function () {
  let ac = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  const st = { sfx: true, music: true, vol: 0.7 };
  try { const s = JSON.parse(localStorage.getItem('hd-audio') || 'null'); if (s) Object.assign(st, s); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('hd-audio', JSON.stringify(st)); } catch (e) { /* ignore */ } };
  const lastPlay = {};

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = st.vol; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = st.sfx ? 0.55 : 0; sfxBus.connect(comp);
    musBus = ac.createGain(); musBus.gain.value = st.music ? 0.22 : 0; musBus.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startMusic();
  }

  function tone(freq, dur, type, vol, slide, when, bus) {
    if (!ac) return; const t = ac.currentTime + (when || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, q, when, type, bus) {
    if (!ac) return; const t = ac.currentTime + (when || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.5 + Math.random();
    const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function limit(name, gap) { const now = performance.now(); if (lastPlay[name] && now - lastPlay[name] < gap) return false; lastPlay[name] = now; return true; }

  const SFX = {
    swing() { if (!limit('swing', 50)) return; noise(0.09, 0.18, 2500, 0.7, 0, 'highpass'); tone(320, 0.06, 'triangle', 0.06, 180); },
    shoot() { if (!limit('shoot', 45)) return; tone(880, 0.07, 'square', 0.05, 440); noise(0.04, 0.05, 4000, 1); },
    bolt() { if (!limit('bolt', 50)) return; tone(660, 0.12, 'sine', 0.09, 1320); tone(990, 0.1, 'triangle', 0.04, 1980, 0.01); },
    eshoot() { if (!limit('eshoot', 70)) return; tone(300, 0.1, 'sawtooth', 0.04, 160); },
    hit() { if (!limit('hit', 35)) return; noise(0.06, 0.2, 900, 1.5); tone(180, 0.05, 'square', 0.06, 90); },
    crit() { if (!limit('crit', 60)) return; noise(0.08, 0.25, 1800, 2); tone(1200, 0.08, 'square', 0.07, 600); },
    kill() { if (!limit('kill', 40)) return; noise(0.14, 0.2, 500, 0.8, 0, 'lowpass'); tone(220, 0.12, 'triangle', 0.08, 70); },
    hurt() { if (!limit('hurt', 90)) return; tone(160, 0.2, 'sawtooth', 0.14, 60); noise(0.15, 0.2, 400, 1); },
    gem() { if (!limit('gem', 30)) return; tone(1320 + Math.random() * 200, 0.07, 'sine', 0.07, 1800); },
    coin() { if (!limit('coin', 40)) return; tone(1568, 0.05, 'square', 0.04); tone(2093, 0.08, 'square', 0.04, 0, 0.05); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, 0, i * 0.06)); },
    chest() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'square', 0.05, 0, i * 0.07)); },
    relic() { [659, 830, 987, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, 0, i * 0.09)); },
    level() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'square', 0.06, 0, i * 0.06)); },
    dash() { if (!limit('dash', 60)) return; noise(0.16, 0.18, 1400, 0.6, 0, 'bandpass'); },
    charge() { tone(110, 0.3, 'sawtooth', 0.1, 330); noise(0.25, 0.15, 800, 0.5); },
    nova() { noise(0.4, 0.2, 3000, 0.5, 0, 'highpass'); tone(1760, 0.35, 'sine', 0.08, 440); },
    boom() { if (!limit('boom', 60)) return; noise(0.5, 0.35, 220, 0.6, 0, 'lowpass'); tone(90, 0.4, 'sine', 0.25, 35); },
    zap() { if (!limit('zap', 60)) return; noise(0.12, 0.15, 5000, 3); tone(1800, 0.1, 'sawtooth', 0.04, 300); },
    door() { tone(90, 0.25, 'square', 0.1, 60); noise(0.25, 0.2, 300, 1); },
    doorOpen() { tone(140, 0.2, 'triangle', 0.08, 280); noise(0.2, 0.1, 600, 1); },
    stairs() { [262, 330, 392, 523].forEach((f, i) => tone(f, 0.4, 'sine', 0.08, 0, i * 0.12)); },
    banner() { tone(196, 0.8, 'sawtooth', 0.05, 0); tone(147, 0.9, 'sine', 0.1, 0); },
    bossRoar() { noise(1.0, 0.3, 160, 0.8, 0, 'lowpass'); tone(70, 1.0, 'sawtooth', 0.15, 40); },
    summon() { if (!limit('summon', 120)) return; tone(220, 0.4, 'sine', 0.06, 440); },
    tp() { tone(500, 0.2, 'sine', 0.06, 1500); },
    down() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, 0, i * 0.12)); },
    revive() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'sine', 0.08, 0, i * 0.07)); },
    over() { [330, 294, 262, 196, 147].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, 0, i * 0.22)); },
    win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'square', 0.06, 0, i * 0.12)); },
    click() { tone(880, 0.04, 'square', 0.04); },
    join() { tone(660, 0.1, 'sine', 0.08); tone(990, 0.15, 'sine', 0.08, 0, 0.08); },
    warn() { if (!limit('warn', 150)) return; tone(440, 0.12, 'square', 0.04, 0); },
    beamWarn() { if (!limit('beamWarn', 200)) return; tone(220, 0.5, 'sawtooth', 0.035, 330); tone(223, 0.5, 'sine', 0.05, 333); },
    beam() { if (!limit('beam', 120)) return; noise(0.35, 0.22, 2600, 0.8, 0, 'bandpass'); tone(160, 0.35, 'sawtooth', 0.1, 120); },
    loot() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, 0, i * 0.06)); tone(2093, 0.3, 'sine', 0.03, 0, 0.24); },
    equip() { noise(0.08, 0.15, 3200, 2, 0, 'bandpass'); tone(523, 0.08, 'square', 0.05, 0); tone(784, 0.12, 'square', 0.05, 0, 0.07); },
    heart() { tone(55, 0.14, 'sine', 0.35, 38); tone(52, 0.12, 'sine', 0.25, 36, 0.16); },
    bigHit() { noise(0.3, 0.35, 300, 0.7, 0, 'lowpass'); tone(110, 0.3, 'square', 0.12, 45); tone(70, 0.4, 'sine', 0.25, 30); },
    rage() { noise(1.2, 0.32, 260, 0.9, 0, 'lowpass'); tone(82, 1.2, 'sawtooth', 0.16, 41); tone(123, 1.0, 'sawtooth', 0.08, 62, 0.1); [330, 311, 294].forEach((f, i) => tone(f, 0.25, 'square', 0.05, 0, 0.2 + i * 0.18)); },
    echo() { if (!limit('echo', 200)) return; tone(520, 0.12, 'triangle', 0.05, 260); },
    // final boss
    voidRumble() { noise(2.2, 0.28, 90, 0.7, 0, 'lowpass'); tone(41, 2.2, 'sine', 0.3, 33); },
    voidRise() { noise(1.8, 0.2, 600, 0.5, 0, 'bandpass'); tone(55, 1.8, 'sawtooth', 0.1, 110); tone(220, 1.6, 'sine', 0.05, 880, 0.2); },
    voidName() { noise(0.9, 0.35, 180, 0.7, 0, 'lowpass'); tone(49, 1.2, 'sawtooth', 0.2, 37); tone(98, 1.0, 'square', 0.08, 73); [587, 554, 466].forEach((f, i) => tone(f, 0.5, 'triangle', 0.06, 0, 0.1 + i * 0.16)); },
    voidPhase() { noise(0.8, 0.3, 240, 0.8, 0, 'lowpass'); tone(62, 0.9, 'sawtooth', 0.16, 31); tone(1244, 0.5, 'sine', 0.05, 311, 0.05); },
    voidShatter() { noise(2.5, 0.3, 3000, 0.4, 0, 'highpass'); noise(1.5, 0.3, 200, 0.6, 0, 'lowpass'); [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.9, 'sine', 0.05, 0, 0.3 + i * 0.25)); tone(55, 2.0, 'sine', 0.25, 27); },
    buy() { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.08, 'square', 0.04, 0, i * 0.05)); },
  };

  /* ---- little generative music: drone + slow arpeggio in a minor mode ---- */
  let musTimer = null, step = 0, musMode = 'calm', hbT = 0;
  const SCALE = [0, 2, 3, 5, 7, 8, 10];
  function startMusic() {
    if (musTimer) return;
    const base = 110;
    musTimer = setInterval(() => {
      if (!ac || !st.music) return;
      const beat = step % 16;
      if (musMode === 'cine') { // cutscene: only a low drone and a slow heartbeat drum
        if (beat === 0) for (const m of [0.5, 0.75]) { const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 98 * m; fl.type = 'lowpass'; fl.frequency.value = 340; const t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2); o.connect(fl); fl.connect(g); g.connect(musBus); o.start(t); o.stop(t + 4.3); }
        if (beat % 8 === 0) { const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.35); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.42); }
        step++; return;
      }
      if (musMode === 'final' || musMode === 'final3') { finalMusic(beat, musMode === 'final3'); step++; return; }
      const tense = musMode !== 'calm', hot = musMode === 'boss2' || musMode === 'rage', rage = musMode === 'rage';
      if (beat === 0) { // drone chord
        const root = [0, -4, -2, -5][Math.floor(step / 16) % 4];
        const f = base * Math.pow(2, root / 12);
        for (const m of [1, 1.5, 2]) {
          const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f * m * (musMode === 'fight' || musMode === 'calm' ? 1 : 0.5) * (rage ? Math.pow(2, 1 / 12) : 1); fl.type = 'lowpass'; fl.frequency.value = rage ? 1800 : hot ? 1300 : tense ? 900 : 500;
          const t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
          o.connect(fl); fl.connect(g); g.connect(musBus); o.start(t); o.stop(t + 4.3);
        }
      }
      const every = tense ? 1 : 2;
      if (beat % every === 0) {
        const deg = SCALE[(step * 3 + Math.floor(step / 7)) % SCALE.length] + (beat % 8 === 0 ? 12 : 0);
        tone(base * 2 * Math.pow(2, deg / 12) * (hot && beat % 4 === 2 ? 2 : 1), tense ? 0.18 : 0.4, rage ? 'sawtooth' : 'triangle', tense ? 0.05 : 0.04, 0, 0, musBus);
      }
      if (hot && beat % 2 === 1) noise(0.04, rage ? 0.09 : 0.06, 7000, 1, 0, 'highpass', musBus);   // hi-hat: phase 2 and rage get busier
      if (tense && beat % (rage ? 1 : hot ? 2 : 4) === 0) { const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.22); }
      step++;
    }, 250);
  }

  /* the final boss's own theme: a darker scale, a marching bass and a kick that never lets up; phase 3 goes up a step and doubles the drums */
  const FSCALE = [0, 1, 4, 5, 7, 8, 11];
  function finalMusic(beat, p3) {
    const base = 98 * (p3 ? Math.pow(2, 1 / 12) : 1), bar = Math.floor(step / 16) % 4, root = [0, -1, -4, -5][bar];
    if (beat === 0) for (const m of [0.5, 0.75, 1]) {
      const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = base * Math.pow(2, root / 12) * m; fl.type = 'lowpass'; fl.frequency.value = p3 ? 2000 : 1400;
      const t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.065, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.1);
      o.connect(fl); fl.connect(g); g.connect(musBus); o.start(t); o.stop(t + 4.2);
    }
    if (beat % 2 === 0) tone(base * 0.5 * Math.pow(2, (root + (beat % 8 === 6 ? 7 : 0)) / 12), 0.2, 'square', 0.07, 0, 0, musBus);   // marching bass
    const deg = FSCALE[(step * 5 + bar) % FSCALE.length] + (beat % 4 === 0 ? 12 : 0);
    tone(base * 2 * Math.pow(2, (deg + root) / 12), 0.14, p3 ? 'sawtooth' : 'square', 0.045, 0, 0, musBus);
    if (beat % 4 === 2) tone(base * 4 * Math.pow(2, (FSCALE[(bar + 2) % 7] + root) / 12), 0.3, 'triangle', 0.035, 0, 0, musBus);
    if (beat % (p3 ? 1 : 2) === 0) { const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.14); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.2); }
    if (beat % 4 === 2) noise(0.12, 0.12, 1800, 0.8, 0, 'bandpass', musBus);   // snare
    noise(0.03, p3 ? 0.08 : 0.05, 8000, 1, 0, 'highpass', musBus);
  }

  HD.Audio = {
    init, st,
    play(n) { if (ac && st.sfx && SFX[n]) SFX[n](); },
    setMode(m) { musMode = m; },
    // heartbeat while a local player is low on health; f = lowest health fraction (1 = full)
    heartbeat(f) {
      if (!ac || !st.sfx || f >= 0.35 || f <= 0) { hbT = 0; return; }
      const now = ac.currentTime; if (now < hbT) return;
      SFX.heart(); hbT = now + 0.45 + 1.6 * f;
    },
    toggleSfx() { st.sfx = !st.sfx; if (sfxBus) sfxBus.gain.value = st.sfx ? 0.55 : 0; save(); return st.sfx; },
    toggleMusic() { st.music = !st.music; if (musBus) musBus.gain.value = st.music ? 0.22 : 0; save(); return st.music; },
    // map simulation events to sounds. local = set of local player ids
    onFx(e, local) {
      if (!ac) return; const P = n => this.play(n);
      switch (e[0]) {
        case 'p': { const k = e[2]; if (k === 0) P('shoot'); else if (k === 1) P('bolt'); else if (e[8] === 1) P('eshoot'); break; }
        case 'sl': P('swing'); break;
        case 'd': if (e[5]) P('hurt'); else P(e[4] ? 'crit' : 'hit'); break;
        case 'k': P(HD.ENEMIES[HD.ENEMY_KEYS[e[3]]].boss ? 'boom' : 'kill'); break;
        case 'pk': P(['gem', 'gem', 'gem', 'coin', 'heal', 'chest', 'relic', 'chest', 'heal', 'equip', 'buy'][e[3]] || 'gem'); break;
        case 'bw': P('beamWarn'); break;
        case 'bf': P('beam'); break;
        case 'gi': if (!local || local.has(e[1])) P('loot'); break;
        case 'lv': P('level'); break;
        case 'sn': if (e[1] === 'dash') P('dash'); else if (e[1] === 'charge') P('charge'); else if (e[1] === 'boom') P('boom'); else if (e[1] === 'equip') P('equip'); else if (e[1] === 'tp') P('tp'); else if (e[1] === 'echo') P('echo'); break;
        case 'nv': P('nova'); break;
        case 'bm': P('boom'); break;
        case 'lt': P('zap'); break;
        case 'dr': P(e[2] ? 'door' : 'doorOpen'); break;
        case 'st': P('stairs'); break;
        case 'bn': P('banner'); break;
        case 'bs': P('bossRoar'); break;
        case 'ph': if (e[2] && (!local || local.has(e[1]))) P('bigHit'); break;
        case 'rg': P('rage'); break;
        case 'sp': P('summon'); break;
        case 'tp': P('tp'); break;
        case 'dn': P('down'); break;
        case 'rv': P('revive'); break;
        case 'go': P('over'); break;
        case 'win': P('win'); break;
        case 'zw': P('warn'); break;
      }
    },
  };
})();
