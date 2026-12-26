// Toàn bộ âm thanh được tổng hợp bằng Web Audio API (không dùng file).
let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let noise: AudioBuffer;
let soundOn = true;
let musicOn = true;
let timer: number | undefined;
let nextBeat = 0;
let beat = 0;

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const hz = (semi: number, base = 261.63) => base * 2 ** (semi / 12);

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.35;
  musicBus.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

function tone(freq: number, opts: { at?: number; dur?: number; vol?: number; type?: OscillatorType; to?: number; bus?: AudioNode; attack?: number } = {}) {
  const c = ctx!;
  const t = opts.at ?? c.currentTime;
  const dur = opts.dur ?? 0.15;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.2, t + (opts.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(opts.bus ?? master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(dur: number, from: number, to: number, vol: number, q = 1.2) {
  const c = ctx!;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur);
}

const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]];

function scheduleMusic() {
  const c = ctx!;
  const step = 0.42;
  while (nextBeat < c.currentTime + 0.6) {
    const chord = CHORDS[Math.floor(beat / 8) % CHORDS.length];
    if (beat % 8 === 0) for (const n of chord) tone(hz(n, 196), { at: nextBeat, dur: 3.1, vol: 0.07, type: 'triangle', bus: musicBus, attack: 0.5 });
    if (beat % 4 === 0) tone(hz(chord[0], 98), { at: nextBeat, dur: 0.9, vol: 0.12, bus: musicBus });
    if (beat % 2 === 1 && (beat * 7) % 11 < 6) tone(hz(chord[(beat * 3) % 4] + 12), { at: nextBeat, dur: 0.6, vol: 0.06, bus: musicBus });
    nextBeat += step;
    beat++;
  }
}

function syncMusic() {
  const want = musicOn && ctx !== null && !document.hidden;
  if (want && timer === undefined) {
    nextBeat = ctx!.currentTime + 0.1;
    timer = window.setInterval(scheduleMusic, 200);
  } else if (!want && timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
  }
}

function play(fn: () => void) {
  if (!soundOn || !ctx) return;
  fn();
}

export const audio = {
  /** gọi trong một thao tác chạm: iOS chỉ cho phát sau cử chỉ người dùng */
  unlock() {
    const c = ensure();
    if (c && c.state !== 'running') void c.resume();
    syncMusic();
  },
  configure(sound: boolean, music: boolean) {
    soundOn = sound;
    musicOn = music;
    syncMusic();
  },
  visibility() {
    if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
    syncMusic();
  },
  pop: (layer: number) => play(() => {
    const f = 380 + layer * 110;
    tone(f, { to: f * 1.9, dur: 0.11, vol: 0.25 });
    hiss(0.05, 2400, 1600, 0.05);
  }),
  park: () => play(() => tone(240, { to: 180, dur: 0.14, vol: 0.2, type: 'triangle' })),
  knock: () => play(() => {
    tone(180, { to: 90, dur: 0.09, vol: 0.35, type: 'square' });
    hiss(0.05, 700, 300, 0.12, 3);
  }),
  wood: () => play(() => {
    hiss(0.32, 420, 900, 0.28, 2.5);
    tone(110, { at: ctx!.currentTime + 0.28, dur: 0.1, vol: 0.25, type: 'triangle' });
  }),
  curtain: () => play(() => hiss(0.45, 2600, 900, 0.14, 0.6)),
  lid: () => play(() => {
    tone(520, { to: 780, dur: 0.07, vol: 0.18, type: 'triangle' });
    hiss(0.2, 1500, 3000, 0.08);
  }),
  combo: (n: number) => play(() => {
    const root = PENTA[Math.min(n, PENTA.length - 1)];
    [0, 7].forEach((i, k) => tone(hz(root + i, 523), { at: ctx!.currentTime + k * 0.04, dur: 0.22, vol: 0.08 }));
  }),
  chime: () => play(() => [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(n, 659), { at: ctx!.currentTime + i * 0.07, dur: 0.7, vol: 0.14 }))),
  fever: () => play(() => {
    for (let i = 0; i < 10; i++) tone(hz(PENTA[i], 784), { at: ctx!.currentTime + i * 0.035, dur: 0.25, vol: 0.07 });
  }),
  win: () => play(() => [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => tone(hz(n, 392), { at: ctx!.currentTime + i * 0.12, dur: 0.6, vol: 0.14, type: 'triangle' }))),
  lose: () => play(() => [7, 3, 0, -5].forEach((n, i) => tone(hz(n, 294), { at: ctx!.currentTime + i * 0.16, dur: 0.45, vol: 0.14, type: 'triangle' }))),
  boing: () => play(() => {
    tone(220, { to: 520, dur: 0.12, vol: 0.14 });
    tone(520, { at: ctx!.currentTime + 0.11, to: 360, dur: 0.1, vol: 0.08 });
  }),
  sparkle: () => play(() => [0, 4, 9, 12].forEach((n, i) => tone(hz(n, 1046), { at: ctx!.currentTime + i * 0.05, dur: 0.22, vol: 0.07 }))),
  rustle: () => play(() => {
    hiss(0.12, 3200, 1800, 0.16, 0.8);
    window.setTimeout(() => hiss(0.14, 2200, 4200, 0.12, 0.9), 90);
  }),
  unlatch: () => play(() => {
    tone(1400, { dur: 0.04, vol: 0.12, type: 'square' });
    tone(880, { at: ctx!.currentTime + 0.07, to: 1320, dur: 0.16, vol: 0.16, type: 'triangle' });
  }),
  twang: () => play(() => {
    tone(196, { to: 247, dur: 0.22, vol: 0.2, type: 'sawtooth' });
    tone(392, { at: ctx!.currentTime + 0.03, to: 330, dur: 0.25, vol: 0.1 });
  }),
  heartbeat: () => play(() => {
    for (const at of [0, 0.18, 0.75, 0.93]) tone(78, { at: ctx!.currentTime + at, to: 48, dur: 0.14, vol: 0.45 });
  }),
  click: () => play(() => tone(660, { to: 520, dur: 0.06, vol: 0.14, type: 'triangle' })),
};
