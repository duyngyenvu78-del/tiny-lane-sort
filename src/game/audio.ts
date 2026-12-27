// Toàn bộ âm thanh được tổng hợp bằng Web Audio API (không dùng file).
// Sơ đồ: (nhạc → duck → music) + sfx → master → limiter → loa.
import { TRACKS, type Track, type TrackId } from './musicTracks';

export type { TrackId };

/** Khe thay nguồn nhạc: muốn dùng file .m4a/.ogg chỉ cần viết một lớp khác cùng giao diện này. */
export interface MusicAdapter {
  start(id: TrackId): void;
  stop(fade: number): void;
  /** lên lịch mọi nốt tới thời điểm `until` (giây, đồng hồ AudioContext) */
  tick(until: number): void;
  setBoost(on: boolean): void;
}

export interface AudioPrefs {
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
}

type Ctx = BaseAudioContext;

const MUSIC_LEVEL = 1.1;
const SFX_LEVEL = 0.9;
const LOOKAHEAD = 0.12;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const degree = (d: number) => 12 * Math.floor(d / 5) + PENTA[((d % 5) + 5) % 5];
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const hz = (semi: number, base = 261.63) => base * 2 ** (semi / 12);

interface Voice {
  at: number;
  dur?: number;
  vol?: number;
  type?: OscillatorType;
  to?: number;
  attack?: number;
  /** lọc thông thấp cho tiếng tròn */
  lp?: number;
}

/** một nốt: dao động + phong bì mượt (chỉ sine/triangle để không chói) */
function voice(c: Ctx, out: AudioNode, freq: number, o: Voice) {
  const dur = o.dur ?? 0.15;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, o.at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + dur);
  g.gain.setValueAtTime(0.0001, o.at);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, o.at + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + dur);
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    osc.connect(f).connect(g);
  } else osc.connect(g);
  g.connect(out);
  osc.start(o.at);
  osc.stop(o.at + dur + 0.02);
}

const noises = new WeakMap<Ctx, AudioBuffer>();
function noiseBuffer(c: Ctx) {
  let buffer = noises.get(c);
  if (!buffer) {
    buffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(c, buffer);
  }
  return buffer;
}

function hissAt(c: Ctx, out: AudioNode, at: number, dur: number, from: number, to: number, vol: number, q = 1.2) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random() * 0.4);
  src.stop(at + dur);
}

// ---------- nhạc cụ ----------
const LEADS: Record<Track['lead'], (c: Ctx, o: AudioNode, f: number, at: number, vol: number) => void> = {
  marimba(c, o, f, at, vol) {
    voice(c, o, f, { at, dur: 0.42, vol, attack: 0.005 });
    voice(c, o, f * 4, { at, dur: 0.07, vol: vol * 0.22 });
  },
  bell(c, o, f, at, vol) {
    voice(c, o, f, { at, dur: 0.9, vol: vol * 0.85, attack: 0.008 });
    voice(c, o, f * 2.76, { at, dur: 0.28, vol: vol * 0.14 });
  },
  kalimba(c, o, f, at, vol) {
    voice(c, o, f, { at, dur: 0.55, vol, attack: 0.004, type: 'triangle', lp: 3200 });
    voice(c, o, f * 5.4, { at, dur: 0.05, vol: vol * 0.12 });
  },
};

function bar(c: Ctx, out: AudioNode, track: Track, at: number, index: number, boost: boolean) {
  const eighth = 30 / track.bpm;
  const b = index % track.chords.length;
  const loop = Math.floor(index / track.chords.length);
  const chord = track.chords[b];

  // bass: gốc ở phách 1, quãng năm ở phách 3
  for (const [step, note] of [[0, chord[0]], [4, chord[0] + 7]]) {
    voice(c, out, midi(track.root - 24 + note), { at: at + step * eighth, dur: eighth * 3, vol: 0.2, type: 'triangle', lp: 420, attack: 0.012 });
  }
  // gảy hợp âm lệch phách
  const order = [0, 1, 2, 1];
  [1, 3, 5, 7].forEach((step, i) => {
    const note = midi(track.root + chord[order[(i + loop) % 4]]);
    if (track.comp === 'uke') voice(c, out, note, { at: at + step * eighth, dur: 0.22, vol: 0.055, type: 'triangle', lp: 2000, attack: 0.004 });
    else voice(c, out, note, { at: at + step * eighth, dur: 0.11, vol: 0.075, type: 'triangle', lp: 1300, attack: 0.003 });
  });
  // giai điệu: vòng thứ hai biến tấu nhẹ cho đỡ lặp
  track.melody[b].forEach((d, step) => {
    if (d === null) return;
    const vary = loop % 2 === 1;
    if (vary && step % 2 === 1 && b % 4 === 3) return;
    const lift = vary && b >= 4 && step === 0 ? 5 : 0;
    const swing = step % 2 ? eighth * 0.08 : 0;
    LEADS[track.lead](c, out, midi(track.root + degree(d + lift)), at + step * eighth + swing, boost ? 0.15 : 0.125);
  });
  // gõ
  for (const step of track.wood) voice(c, out, 940, { at: at + step * eighth, dur: 0.05, vol: 0.045, to: 700 });
  for (let step = 0; step < 8; step++) {
    if (step % 2 === 1 || boost) hissAt(c, out, at + step * eighth, 0.05, 6500, 5200, boost ? 0.04 : 0.022, 2);
  }
  if (boost) {
    for (const [step, d] of [[2, 10], [6, 12]]) voice(c, out, midi(track.root + degree(d)), { at: at + step * eighth, dur: 0.3, vol: 0.035 });
  }
}

export class ProceduralMusic implements MusicAdapter {
  private track: Track | null = null;
  private bus: GainNode | null = null;
  private next = 0;
  private index = 0;
  private boost = false;

  constructor(private c: Ctx, private out: AudioNode) {}

  start(id: TrackId) {
    this.stop(0.35);
    this.track = TRACKS[id];
    this.bus = this.c.createGain();
    this.bus.gain.setValueAtTime(0.0001, this.c.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(1, this.c.currentTime + 0.5);
    this.bus.connect(this.out);
    this.next = this.c.currentTime + 0.06;
    this.index = 0;
  }

  stop(fade: number) {
    const bus = this.bus;
    if (!bus) return;
    this.bus = null;
    this.track = null;
    const now = this.c.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), now);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    window.setTimeout(() => bus.disconnect(), (fade + 1.2) * 1000);
  }

  setBoost(on: boolean) {
    this.boost = on;
  }

  /** mỗi lần lên lịch đúng một ô nhịp khi ô đó bước vào cửa sổ nhìn trước */
  tick(until: number) {
    if (!this.track || !this.bus) return;
    // luồng chính bị nghẽn lâu: bỏ phần đã trễ thay vì dồn nốt
    if (this.next < this.c.currentTime - 0.2) this.next = this.c.currentTime + 0.05;
    while (this.next < until) {
      bar(this.c, this.bus, this.track, this.next, this.index++, this.boost);
      this.next += (8 * 30) / this.track.bpm;
    }
  }
}

// ---------- đồ thị & trạng thái ----------
function graph(c: Ctx) {
  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 8;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  limiter.connect(c.destination);
  const master = c.createGain();
  master.gain.value = 0.9;
  master.connect(limiter);
  const sfx = c.createGain();
  sfx.connect(master);
  const music = c.createGain();
  music.connect(master);
  const duck = c.createGain();
  duck.connect(music);
  return { sfx, music, duck };
}

let ctx: AudioContext | null = null;
let bus: ReturnType<typeof graph>;
let player: MusicAdapter;
let makeAdapter = (c: AudioContext, out: AudioNode): MusicAdapter => new ProceduralMusic(c, out);
const prefs: AudioPrefs = { musicEnabled: true, musicVolume: 0.6, sfxEnabled: true, sfxVolume: 0.8 };
let wanted: TrackId = 'title';
let playing: TrackId | null = null;
let timer: number | undefined;
let adPlaying = false;
let fanfare = false;
let away = false;
let danger = false;
let fanfareTimer: number | undefined;
let boostTimer: number | undefined;

export function setMusicAdapter(factory: typeof makeAdapter) {
  makeAdapter = factory;
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  bus = graph(ctx);
  player = makeAdapter(ctx, bus.duck);
  volumes();
  return ctx;
}

function volumes() {
  if (!ctx) return;
  bus.music.gain.setTargetAtTime(prefs.musicVolume * MUSIC_LEVEL, ctx.currentTime, 0.05);
  bus.sfx.gain.setTargetAtTime(prefs.sfxVolume * SFX_LEVEL, ctx.currentTime, 0.05);
}

/** một nơi duy nhất quyết định nhạc nào đang chạy: không bao giờ chồng hai bài */
function sync() {
  if (!ctx) return;
  const on = prefs.musicEnabled && prefs.musicVolume > 0 && !away && !document.hidden && !adPlaying && !fanfare;
  if (on) {
    if (playing !== wanted) {
      player.start(wanted);
      playing = wanted;
    }
    if (timer === undefined) {
      const run = () => player.tick(ctx!.currentTime + LOOKAHEAD);
      run();
      timer = window.setInterval(run, 25);
    }
  } else {
    if (playing !== null) player.stop(0.25);
    playing = null;
    clearInterval(timer);
    timer = undefined;
  }
}

function duckTo(level: number) {
  if (ctx) bus.duck.gain.setTargetAtTime(level, ctx.currentTime, 0.12);
}

function sfx(fn: (c: AudioContext, out: AudioNode, now: number) => void) {
  if (!prefs.sfxEnabled || !ctx) return;
  fn(ctx, bus.sfx, ctx.currentTime);
}

const tune = (notes: number[], base: number, gap: number, dur: number, vol: number, type: OscillatorType = 'sine') =>
  sfx((c, o, now) => notes.forEach((n, i) => voice(c, o, hz(n, base), { at: now + i * gap, dur, vol, type })));

export const audio = {
  /** gọi trong một thao tác chạm: iOS chỉ cho phát sau cử chỉ người dùng */
  unlock() {
    const c = ensure();
    away = false;
    if (c && c.state !== 'running' && !document.hidden) void c.resume();
    sync();
  },
  configure(next: AudioPrefs) {
    Object.assign(prefs, next);
    volumes();
    sync();
  },
  /** ẩn trang / rời trang thì dừng hẳn, quay lại thì chạy tiếp */
  visibility(hidden = document.hidden) {
    away = hidden;
    if (ctx) void (hidden ? ctx.suspend() : ctx.resume());
    sync();
  },
  setTrack(id: TrackId) {
    wanted = id;
    sync();
  },
  setAdPlaying(on: boolean) {
    adPlaying = on;
    sync();
  },
  /** khay chờ 6/7: nhạc lùi lại để nghe nhịp cảnh báo */
  setDanger(on: boolean) {
    if (on === danger) return;
    danger = on;
    duckTo(on ? 0.4 : 1);
  },
  /** Clean Fever: thêm shaker và lấp lánh trong vài giây */
  boost(ms = 6000) {
    if (!ctx) return;
    player.setBoost(true);
    clearTimeout(boostTimer);
    boostTimer = window.setTimeout(() => player.setBoost(false), ms);
  },
  /** nghe thử/đo ngoài thời gian thực, dùng cho kiểm tra */
  async render(id: TrackId, seconds: number, sampleRate = 22050): Promise<Float32Array> {
    const c = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate);
    const g = graph(c);
    g.music.gain.value = prefs.musicVolume * MUSIC_LEVEL;
    const music = new ProceduralMusic(c, g.duck);
    music.start(id);
    music.tick(seconds);
    return (await c.startRendering()).getChannelData(0);
  },
  state: () => ({ context: ctx?.state ?? 'none', playing, timer: timer !== undefined, adPlaying, ...prefs }),

  // ---------- hiệu ứng ----------
  pop: (layer: number) => sfx((c, o, now) => {
    const f = 380 + layer * 110;
    voice(c, o, f, { at: now, to: f * 1.9, dur: 0.11, vol: 0.25 });
    hissAt(c, o, now, 0.05, 2400, 1600, 0.05);
  }),
  park: () => sfx((c, o, now) => voice(c, o, 240, { at: now, to: 180, dur: 0.14, vol: 0.2, type: 'triangle' })),
  knock: () => sfx((c, o, now) => {
    voice(c, o, 190, { at: now, to: 100, dur: 0.1, vol: 0.32, type: 'triangle', lp: 700 });
    hissAt(c, o, now, 0.05, 700, 300, 0.12, 3);
  }),
  wood: () => sfx((c, o, now) => {
    hissAt(c, o, now, 0.32, 420, 900, 0.28, 2.5);
    voice(c, o, 110, { at: now + 0.28, dur: 0.1, vol: 0.25, type: 'triangle' });
  }),
  curtain: () => sfx((c, o, now) => hissAt(c, o, now, 0.45, 2600, 900, 0.14, 0.6)),
  lid: () => sfx((c, o, now) => {
    voice(c, o, 520, { at: now, to: 780, dur: 0.07, vol: 0.18, type: 'triangle' });
    hissAt(c, o, now, 0.2, 1500, 3000, 0.08);
  }),
  /** cao dần theo thang ngũ cung khi gom đúng liên tiếp */
  combo: (n: number) => tune([degree(Math.min(n, 12)), degree(Math.min(n, 12)) + 7], 523, 0.04, 0.22, 0.08),
  /** leng keng khi mua / nhận xu */
  coin: () => tune([12, 19], 659, 0.08, 0.35, 0.16, 'triangle'),
  chime: () => tune([0, 4, 7, 12, 16], 659, 0.07, 0.7, 0.14),
  fever: () => tune(PENTA, 784, 0.035, 0.25, 0.07),
  /** nhạc nền ngắt êm → đoạn chúc mừng → nhạc quay lại */
  win() {
    if (!ctx || !prefs.sfxEnabled) return;
    fanfare = true;
    sync();
    sfx((c, o, now) => {
      const at = now + 0.3;
      [[0, 0], [4, 0.13], [7, 0.26], [12, 0.39], [9, 0.62], [12, 0.75], [16, 0.88]].forEach(([n, t]) => {
        LEADS.marimba(c, o, hz(n, 523), at + t, 0.2);
        voice(c, o, hz(n, 261.63), { at: at + t, dur: 0.3, vol: 0.08, type: 'triangle' });
      });
      for (const n of [0, 4, 7, 12]) voice(c, o, hz(n, 523), { at: at + 1.15, dur: 1.1, vol: 0.09, attack: 0.02 });
      hissAt(c, o, at + 1.15, 0.6, 7000, 4000, 0.05);
    });
    clearTimeout(fanfareTimer);
    fanfareTimer = window.setTimeout(() => {
      fanfare = false;
      sync();
    }, 2900);
  },
  /** "tụt" hài nhẹ nhàng */
  lose() {
    duckTo(0.25);
    window.setTimeout(() => duckTo(danger ? 0.4 : 1), 1800);
    sfx((c, o, now) => {
      [[7, 0], [3, 0.22], [0, 0.44]].forEach(([n, t]) => voice(c, o, hz(n, 294), { at: now + t, dur: 0.26, vol: 0.16, type: 'triangle', lp: 1200 }));
      voice(c, o, 220, { at: now + 0.68, to: 98, dur: 0.6, vol: 0.18, type: 'triangle', lp: 900 });
    });
  },
  boing: () => sfx((c, o, now) => {
    voice(c, o, 220, { at: now, to: 520, dur: 0.12, vol: 0.14 });
    voice(c, o, 520, { at: now + 0.11, to: 360, dur: 0.1, vol: 0.08 });
  }),
  sparkle: () => tune([0, 4, 9, 12], 1046, 0.05, 0.22, 0.07),
  rustle: () => sfx((c, o, now) => {
    hissAt(c, o, now, 0.12, 3200, 1800, 0.16, 0.8);
    hissAt(c, o, now + 0.09, 0.14, 2200, 4200, 0.12, 0.9);
  }),
  unlatch: () => sfx((c, o, now) => {
    voice(c, o, 1400, { at: now, dur: 0.04, vol: 0.1, type: 'triangle' });
    voice(c, o, 880, { at: now + 0.07, to: 1320, dur: 0.16, vol: 0.16, type: 'triangle' });
  }),
  twang: () => sfx((c, o, now) => {
    voice(c, o, 196, { at: now, to: 247, dur: 0.22, vol: 0.26, type: 'triangle', lp: 1800 });
    voice(c, o, 392, { at: now + 0.03, to: 330, dur: 0.25, vol: 0.1 });
  }),
  heartbeat: () => sfx((c, o, now) => {
    for (const at of [0, 0.18, 0.75, 0.93]) voice(c, o, 78, { at: now + at, to: 48, dur: 0.14, vol: 0.45 });
  }),
  /** ghép liên tiếp: pop cao dần Do → Re → Mi → Fa → Sol → La → Si → Đố */
  mergePop: (step: number) => sfx((c, o, now) => {
    const semi = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][Math.min(step, 11)];
    const f = hz(semi, 523.25);
    voice(c, o, f * 0.7, { at: now, to: f, dur: 0.07, vol: 0.2 });
    voice(c, o, f, { at: now + 0.04, dur: 0.22, vol: 0.18, type: 'triangle' });
    voice(c, o, f * 2, { at: now + 0.04, dur: 0.09, vol: 0.05 });
    hissAt(c, o, now, 0.04, 2600, 1800, 0.05);
  }),
  /** xé giấy gói */
  tear: () => sfx((c, o, now) => {
    hissAt(c, o, now, 0.16, 1800, 5200, 0.18, 0.7);
    hissAt(c, o, now + 0.07, 0.12, 4200, 2000, 0.12, 1.4);
  }),
  /** nút kẹo */
  click: () => sfx((c, o, now) => voice(c, o, 660, { at: now, to: 520, dur: 0.06, vol: 0.1, type: 'triangle' })),
};
