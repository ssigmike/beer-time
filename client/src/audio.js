// Beer Time – all music and sound effects, synthesised live with the Web Audio API (no audio files).
// Two original polkas (base game + bonus) and a set of realistic-ish beer hall effects.
// Works with a normal AudioContext or an OfflineAudioContext (for testing / rendering).

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export class BeerAudio {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.ready = false;
    this.music = null;
    this.musicVolume = 0.55;
    this.sfxVolume = 0.9;
    this.muted = false;
  }

  // Must be called from a user gesture in browsers (autoplay rules). Never throws: if the
  // browser refuses audio, the game simply stays silent.
  init() {
    if (this.failed) return this;
    try { return this.setup(); } catch (e) { this.failed = true; this.ready = false; console.warn('Audio unavailable:', e && e.message); return this; }
  }

  setup() {
    if (this.ready) {
      if (this.ctx.state === 'suspended' && typeof OfflineAudioContext !== 'undefined' && !(this.ctx instanceof OfflineAudioContext)) this.ctx.resume().catch(() => {});
      return this;
    }
    const C = (this.ctx ??= new (window.AudioContext || window.webkitAudioContext)());
    this.master = C.createGain();
    this.master.gain.value = 0.9;
    const comp = C.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp).connect(C.destination);
    this.musicBus = C.createGain(); this.musicBus.gain.value = this.musicVolume;
    this.sfxBus = C.createGain(); this.sfxBus.gain.value = this.sfxVolume;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // small beer hall room reverb
    this.reverb = C.createConvolver();
    this.reverb.buffer = this.impulse(1.3, 3.2);
    const wet = C.createGain(); wet.gain.value = 0.22;
    this.reverb.connect(wet).connect(this.master);
    this.musicSend = C.createGain(); this.musicSend.gain.value = 0.35; this.musicBus.connect(this.musicSend).connect(this.reverb);
    this.sfxSend = C.createGain(); this.sfxSend.gain.value = 0.25; this.sfxBus.connect(this.sfxSend).connect(this.reverb);
    // shared white noise
    const n = C.sampleRate * 2;
    this.noiseBuf = C.createBuffer(1, n, C.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
    this.ready = true;
    return this;
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  setMuted(m) { this.muted = m; this.master?.gain.setTargetAtTime(m ? 0 : 0.9, this.now, 0.05); }
  setMusicVolume(v) { this.musicVolume = v; this.musicBus?.gain.setTargetAtTime(v, this.now, 0.05); }
  setSfxVolume(v) { this.sfxVolume = v; this.sfxBus?.gain.setTargetAtTime(v, this.now, 0.05); }

  impulse(sec, decay) {
    const C = this.ctx, len = Math.floor(C.sampleRate * sec), b = C.createBuffer(2, len, C.sampleRate);
    let s = 777;
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 2147483648 - 1) * Math.exp((-decay * i) / C.sampleRate); }
    }
    return b;
  }

  // ------------------------------------------------------------ building blocks
  gain(t, dest, peak, a, d, curve = 'exp') {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    else g.gain.linearRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest);
    return g;
  }
  osc(type, f, t, dur, dest) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  noise(t, dur, dest, rate = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = rate;
    src.connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return src;
  }
  filter(type, f, q, dest) {
    const b = this.ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    b.connect(dest);
    return b;
  }
  vibrato(o, t, depthCents = 8, rate = 5.5, delay = 0.12) {
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    lfo.frequency.value = rate;
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depthCents, t + delay + 0.1);
    lfo.connect(lg).connect(o.detune);
    lfo.start(t); lfo.stop(t + 4);
  }

  // ------------------------------------------------------------ instruments
  tuba(t, m, dur, dest) {
    const f = mtof(m), g = this.gain(t, dest, 0.5, 0.012, Math.max(0.12, dur * 0.85));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(950, t); lp.frequency.exponentialRampToValueAtTime(320, t + 0.15);
    lp.connect(g);
    const o1 = this.osc('sawtooth', f * 0.97, t, dur, lp);
    o1.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    this.osc('sine', f, t, dur, g).frequency.setValueAtTime(f, t);
  }
  // accordion "pah": musette (two detuned reeds) per note
  pah(t, notes, dur, dest, level = 0.07) {
    const g = this.gain(t, dest, level, 0.008, dur);
    const lp = this.filter('lowpass', 2400, 0.6, g);
    for (const m of notes) for (const det of [-9, 9]) {
      const o = this.osc('sawtooth', mtof(m), t, dur, lp);
      o.detune.value = det;
    }
  }
  lead(t, m, dur, dest, voice) {
    const f = mtof(m);
    if (voice === 'trumpet') {
      const g = this.gain(t, dest, 0.16, 0.02, dur + 0.05, 'lin');
      g.gain.setValueAtTime(0.16, t + dur * 0.8);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 1.5;
      lp.frequency.setValueAtTime(800, t); lp.frequency.linearRampToValueAtTime(4200, t + 0.04); lp.frequency.exponentialRampToValueAtTime(1900, t + 0.25);
      lp.connect(g);
      const o = this.osc('sawtooth', f, t, dur + 0.05, lp);
      this.vibrato(o, t, 10, 6);
    } else {
      // clarinet: odd harmonics (square) softened
      const g = this.gain(t, dest, 0.15, 0.03, dur + 0.08, 'lin');
      g.gain.setValueAtTime(0.15, t + dur * 0.75);
      const lp = this.filter('lowpass', 1900, 0.8, g);
      const o = this.osc('square', f, t, dur + 0.1, lp);
      this.vibrato(o, t, 7, 5.2);
      this.osc('triangle', f * 2, t, dur, this.gain(t, g, 0.25, 0.02, dur));
    }
  }
  glock(t, m, dest) {
    const f = mtof(m);
    this.osc('sine', f, t, 0.9, this.gain(t, dest, 0.07, 0.002, 0.8));
    this.osc('sine', f * 4.07, t, 0.3, this.gain(t, dest, 0.02, 0.002, 0.25));
  }
  kick(t, dest, level = 0.55) {
    const g = this.gain(t, dest, level, 0.002, 0.16);
    const o = this.osc('sine', 110, t, 0.18, g);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  }
  snare(t, dest, level = 0.16) {
    this.noise(t, 0.14, this.filter('bandpass', 1900, 0.7, this.gain(t, dest, level, 0.002, 0.12)));
    this.osc('triangle', 200, t, 0.06, this.gain(t, dest, level * 0.5, 0.002, 0.05));
  }
  cymbal(t, dest, len = 0.22, level = 0.07) {
    this.noise(t, len, this.filter('highpass', 7000, 0.5, this.gain(t, dest, level, 0.002, len)));
  }

  // ------------------------------------------------------------ music
  // songs: bars of [chord, melody eighths]; melody entries: midi | '_' (tie) | 0 (rest)
  static SONGS = {
    base: {
      bpm: 116, voice: 'clarinet',
      chords: {
        Bb: { root: 46, fifth: 41, pah: [58, 62, 65] },
        F7: { root: 41, fifth: 36, pah: [57, 60, 63] },
        Eb: { root: 39, fifth: 46, pah: [55, 58, 63] },
      },
      bars: [
        ['Bb', [77, 74, 70, 74]], ['Bb', [77, '_', 77, 79]], ['F7', [75, 72, 69, 72]], ['F7', [75, '_', 75, 77]],
        ['F7', [79, 75, 72, 75]], ['F7', [77, 75, 74, 72]], ['Bb', [74, 77, 82, 77]], ['Bb', [74, '_', 70, 0]],
        ['Bb', [77, 74, 70, 74]], ['Bb', [77, 79, 81, 82]], ['Eb', [79, 75, 70, 75]], ['Eb', [79, 77, 75, 74]],
        ['Bb', [74, 77, 82, 74]], ['F7', [72, 75, 77, 81]], ['Bb', [82, 77, 74, 77]], ['Bb', [82, '_', 0, 0]],
      ],
    },
    bonus: {
      bpm: 150, voice: 'trumpet',
      chords: {
        F: { root: 41, fifth: 48, pah: [57, 60, 65] },
        C7: { root: 36, fifth: 43, pah: [58, 60, 64] },
        Bb: { root: 46, fifth: 41, pah: [58, 62, 65] },
      },
      bars: [
        ['F', [72, 69, 65, 69]], ['F', [72, 74, 72, 69]], ['C7', [70, 67, 64, 67]], ['C7', [70, 72, 70, 67]],
        ['C7', [76, 72, 67, 72]], ['C7', [76, 77, 76, 72]], ['F', [81, 77, 72, 77]], ['F', [81, '_', 77, 0]],
        ['F', [72, 69, 65, 69]], ['F', [72, 77, 81, 84]], ['Bb', [86, 82, 77, 82]], ['Bb', [86, 84, 82, 81]],
        ['F', [81, 77, 72, 81]], ['C7', [79, 76, 72, 76]], ['F', [77, 81, 84, 81]], ['F', [77, '_', 0, 0]],
      ],
    },
  };

  // Schedule one bar of a song at time t. pass: 0 = first time through, 1 = variation.
  scheduleBar(song, barIndex, t, dest, pass = 0) {
    const spb = 60 / song.bpm, e = spb / 2;
    const [chordName, mel] = song.bars[barIndex];
    const ch = song.chords[chordName];
    // oom-pah: bass on the beats, chord on the off-beats
    this.tuba(t, ch.root, e * 0.9, dest);
    this.tuba(t + spb, ch.fifth, e * 0.9, dest);
    this.kick(t, dest, 0.35); this.kick(t + spb, dest, 0.3);
    for (const k of [1, 3]) {
      this.pah(t + k * e, ch.pah, e * 0.55, dest);
      this.snare(t + k * e, dest, song.bpm > 130 ? 0.12 : 0.08);
      this.cymbal(t + k * e, dest, 0.12, 0.045);
    }
    if (barIndex === 0) this.cymbal(t, dest, 1.2, 0.09);
    if (barIndex === song.bars.length - 1) for (let i = 0; i < 4; i++) this.snare(t + spb + (i * e) / 2, dest, 0.06 + i * 0.03);
    // melody (ties extend the previous note)
    for (let i = 0; i < 4; i++) {
      const m = mel[i];
      if (!m || m === '_') continue;
      let len = 1;
      while (i + len < 4 && mel[i + len] === '_') len++;
      const note = pass ? m : m;
      this.lead(t + i * e, note, e * len * 0.92, dest, song.voice);
      if (pass === 1) this.glock(t + i * e, note + 12, dest);
    }
  }

  playMusic(name) {
    this.init();
    if (!this.ready || this.music?.name === name) return;
    this.stopMusic(0.4);
    const song = BeerAudio.SONGS[name];
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.0001, this.now);
    bus.gain.exponentialRampToValueAtTime(1, this.now + 0.6);
    bus.connect(this.musicBus);
    const m = { name, song, bus, bar: 0, pass: 0, next: this.now + 0.1, timer: null };
    const tick = () => {
      while (m.next < this.now + 0.25) {
        this.scheduleBar(song, m.bar, m.next, bus, m.pass);
        m.next += (60 / song.bpm) * 2;
        m.bar++;
        if (m.bar >= song.bars.length) { m.bar = 0; m.pass = (m.pass + 1) % 2; }
      }
    };
    tick();
    m.timer = setInterval(tick, 40);
    this.music = m;
  }
  stopMusic(fade = 0.5) {
    const m = this.music;
    if (!m) return;
    clearInterval(m.timer);
    m.bus.gain.setTargetAtTime(0.0001, this.now, fade / 3);
    setTimeout(() => m.bus.disconnect(), (fade + 1.5) * 1000);
    this.music = null;
  }
  // render a whole song pass into any context (used for offline checks)
  renderSong(name, startTime = 0, passes = 2) {
    const song = BeerAudio.SONGS[name], bar = (60 / song.bpm) * 2;
    let t = startTime;
    for (let p = 0; p < passes; p++) for (let b = 0; b < song.bars.length; b++) { this.scheduleBar(song, b, t, this.musicBus, p); t += bar; }
    return t;
  }

  // ------------------------------------------------------------ sound effects
  // Every effect takes an optional start time; returns nothing.
  // Plays only after init() was called from a user gesture; silently ignored before that.
  sfx(name, t = this.now, ...args) { if (!this.ready) return; return this[`fx_${name}`]?.(t, ...args); }

  fx_click(t) {
    const d = this.sfxBus;
    this.noise(t, 0.03, this.filter('bandpass', 3200, 1.5, this.gain(t, d, 0.6, 0.001, 0.03)));
    this.osc('sine', 1400, t, 0.03, this.gain(t, d, 0.12, 0.001, 0.03));
  }
  // spin: wooden knock on the table
  fx_spin(t) {
    const d = this.sfxBus;
    this.osc('sine', 170, t, 0.12, this.gain(t, d, 0.6, 0.002, 0.1)).frequency.exponentialRampToValueAtTime(90, t + 0.1);
    this.noise(t, 0.05, this.filter('bandpass', 900, 2, this.gain(t, d, 0.35, 0.001, 0.05)));
  }
  // symbols landing: soft thuds per column
  fx_land(t, cols = 6) {
    for (let c = 0; c < cols; c++) {
      const tt = t + c * 0.06;
      this.osc('sine', 140 + c * 6, tt, 0.08, this.gain(tt, this.sfxBus, 0.18, 0.002, 0.07)).frequency.exponentialRampToValueAtTime(80, tt + 0.07);
    }
  }
  // a bubble pop (pitch rises quickly)
  fx_pop(t, pitch = 1) {
    const d = this.sfxBus, f0 = (380 + Math.random() * 160) * pitch;
    const o = this.osc('sine', f0, t, 0.08, this.gain(t, d, 0.3, 0.002, 0.07));
    o.frequency.exponentialRampToValueAtTime(f0 * 3.4, t + 0.05);
    this.noise(t, 0.02, this.filter('highpass', 5000, 0.7, this.gain(t, d, 0.05, 0.001, 0.02)));
  }
  // many pops for a winning cluster
  fx_pops(t, n = 8) { for (let i = 0; i < n; i++) this.fx_pop(t + i * 0.035 + Math.random() * 0.02, 0.85 + Math.random() * 0.4); }
  // glass clink (two steins touching): inharmonic partials
  fx_clink(t, level = 0.22) {
    const d = this.sfxBus;
    for (const [dt, base] of [[0, 2100 + Math.random() * 200], [0.018, 2550 + Math.random() * 200]])
      for (const [k, a, dec] of [[1, 1, 0.7], [2.32, 0.45, 0.45], [4.25, 0.25, 0.25], [6.63, 0.12, 0.15]])
        this.osc('sine', base * k, t + dt, dec, this.gain(t + dt, d, level * a, 0.001, dec));
  }
  // foam fizz: crackling high noise
  fx_fizz(t, dur = 1.2, level = 0.12) {
    const g = this.gain(t, this.sfxBus, level, 0.05, dur, 'lin');
    this.noise(t, dur, this.filter('highpass', 4200, 0.6, g), 1.3);
    for (let i = 0; i < 30; i++) {
      const tt = t + Math.random() * dur;
      this.noise(tt, 0.004, this.filter('highpass', 6000, 0.5, this.gain(tt, this.sfxBus, 0.12 * Math.random(), 0.0005, 0.004)));
    }
  }
  // pouring beer (mini mug / tap): gurgling band noise rising as the glass fills
  fx_pour(t, dur = 0.9, level = 0.3) {
    const g = this.gain(t, this.sfxBus, level, 0.06, dur, 'lin');
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 3;
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1500, t + dur);
    const am = this.ctx.createGain(); am.gain.value = 0.6;
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    lfo.frequency.value = 11; lg.gain.value = 0.4;
    lfo.connect(lg).connect(am.gain); lfo.start(t); lfo.stop(t + dur + 0.1);
    this.noise(t, dur, bp); bp.connect(am).connect(g);
    // the tap hiss at the start
    this.noise(t, 0.25, this.filter('highpass', 3000, 0.7, this.gain(t, this.sfxBus, 0.08, 0.01, 0.25)));
    this.fx_fizz(t + dur * 0.7, 0.8, 0.06);
  }
  // bottle cap opening: pop + pssht
  fx_cap(t) {
    const d = this.sfxBus;
    this.osc('sine', 340, t, 0.06, this.gain(t, d, 0.4, 0.001, 0.05)).frequency.exponentialRampToValueAtTime(140, t + 0.05);
    this.noise(t, 0.01, this.filter('bandpass', 2500, 1, this.gain(t, d, 0.3, 0.0005, 0.01)));
    const g = this.gain(t + 0.01, d, 0.16, 0.01, 0.45);
    this.noise(t + 0.01, 0.45, this.filter('highpass', 2800, 0.7, g));
  }
  // golden cap collected: metallic ting
  fx_ting(t, pitch = 1) {
    const d = this.sfxBus;
    for (const [k, a] of [[1, 1], [2.76, 0.4], [5.4, 0.2]]) this.osc('sine', 1900 * pitch * k, t, 0.4, this.gain(t, d, 0.12 * a, 0.001, 0.4));
  }
  // Foam Meter level up: quick rising arpeggio, higher with the level
  fx_meter(t, level = 1) {
    const base = 72 + Math.min(level, 15);
    [0, 4, 7, 12].forEach((iv, i) => this.osc('triangle', mtof(base + iv), t + i * 0.045, 0.14, this.gain(t + i * 0.045, this.sfxBus, 0.1, 0.004, 0.13)));
    this.fx_fizz(t, 0.4, 0.05);
  }
  // cuckoo for each clock that lands
  fx_cuckoo(t) {
    const d = this.sfxBus;
    for (const [dt, f, len] of [[0, 690, 0.13], [0.2, 548, 0.26]]) {
      const g = this.gain(t + dt, d, 0.28, 0.015, len);
      const lp = this.filter('lowpass', 1600, 0.7, g);
      this.osc('triangle', f, t + dt, len, lp);
      this.osc('sine', f * 2, t + dt, len, this.gain(t + dt, lp, 0.15, 0.01, len));
    }
  }
  // Last Call hand bell, rung n times
  fx_bell(t, n = 3) {
    const d = this.sfxBus;
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.28;
      for (const [k, a, dec] of [[1, 1, 1.6], [2.0, 0.5, 1.1], [2.76, 0.35, 0.8], [5.4, 0.2, 0.4], [8.9, 0.08, 0.2]])
        this.osc('sine', 880 * k, tt, dec, this.gain(tt, d, 0.14 * a, 0.001, dec));
      this.noise(tt, 0.01, this.filter('highpass', 4000, 0.7, this.gain(tt, d, 0.15, 0.0005, 0.01)));
    }
  }
  // brass fanfare stinger
  fx_fanfare(t, key = 70) {
    const notes = [[0, 0, 0.12], [0.13, 4, 0.12], [0.26, 7, 0.12], [0.39, 12, 0.5]];
    for (const [dt, iv, len] of notes) {
      this.lead(t + dt, key + iv, len, this.sfxBus, 'trumpet');
      this.lead(t + dt, key + iv - 12, len, this.sfxBus, 'trumpet');
    }
    this.cymbal(t + 0.39, this.sfxBus, 1.2, 0.1);
    this.kick(t + 0.39, this.sfxBus, 0.5);
  }
  // crowd cheer: formant-filtered noise with wobbling amplitudes + a couple of whistles
  fx_cheer(t, dur = 2.6, level = 0.22) {
    const d = this.sfxBus;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(level, t + 0.35);
    env.gain.setValueAtTime(level, t + dur * 0.6);
    env.gain.linearRampToValueAtTime(0.0001, t + dur);
    env.connect(d);
    for (const [f, q] of [[350, 2], [700, 3], [1200, 3], [2400, 2.5]]) {
      const am = this.ctx.createGain(); am.gain.value = 0.5;
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      lfo.frequency.value = 3 + Math.random() * 5; lg.gain.value = 0.45;
      lfo.connect(lg).connect(am.gain); lfo.start(t); lfo.stop(t + dur + 0.1);
      am.connect(env);
      this.noise(t, dur, this.filter('bandpass', f, q, am));
    }
    for (let i = 0; i < 2; i++) {
      const tt = t + 0.4 + i * 0.7, g = this.gain(tt, d, 0.05, 0.02, 0.5, 'lin');
      const o = this.osc('sine', 1600, tt, 0.5, g);
      o.frequency.linearRampToValueAtTime(2600, tt + 0.25); o.frequency.linearRampToValueAtTime(2200, tt + 0.5);
    }
  }
  // win count-up ticks
  fx_ticks(t, dur = 2, rate = 18) {
    for (let i = 0; i < dur * rate; i++) {
      const tt = t + i / rate;
      this.osc('square', 2600, tt, 0.012, this.filter('bandpass', 2600, 4, this.gain(tt, this.sfxBus, 0.04, 0.001, 0.012)));
    }
  }

  // ------------------------------------------------------------ game moments
  winSmall(t = this.now, n = 8) { if (!this.ready) return; this.fx_pops(t, n); this.fx_clink(t + 0.12, 0.16); }
  beerTime(t = this.now) { if (!this.ready) return; this.fx_cuckoo(t); this.fx_cuckoo(t + 0.5); this.fx_cuckoo(t + 1.0); this.fx_fanfare(t + 1.5, 70); this.fx_cheer(t + 1.6, 2.2, 0.16); }
  lastCall(t = this.now) { if (!this.ready) return; this.fx_bell(t, 3); }
  bigWin(t = this.now) { if (!this.ready) return; this.fx_fanfare(t, 70); this.fx_pour(t + 0.2, 1.6, 0.35); this.fx_cheer(t + 0.4, 3, 0.24); this.fx_ticks(t + 0.5, 2.4); this.fx_clink(t + 2.9, 0.25); }
}
