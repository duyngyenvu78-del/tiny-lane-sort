// Lớp hiệu ứng phủ toàn khung: đường bay Bézier, hoa giấy, gợn tròn. Chỉ chạy rAF khi còn hạt.
import type { TapFxId } from '../game/shopCatalog';
import { dprCap, lowPower } from './device';

export interface Spot {
  x: number;
  y: number;
  size: number;
}

interface Flight { img: CanvasImageSource; from: Spot; to: Spot; start: number; dur: number; done?: () => void }
interface Bit { x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number; color: string; shape: Shape; size: number; gravity: number }
export type Shape = 'paper' | 'bubble' | 'leaf' | 'petal' | 'star' | 'diamond';

/** kiểu hạt của từng hiệu ứng mua được */
export const STYLES: Record<TapFxId, { shape: Shape; colors: string[]; gravity: number; speed: number; lift: number; tap: number; size: number }> = {
  bubble: { shape: 'bubble', colors: ['#ffc83d', '#ff9d52', '#fff2a8'], gravity: -90, speed: 70, lift: 40, tap: 7, size: 6 },
  leaf: { shape: 'leaf', colors: ['#44c767', '#8ede4e', '#2f9d55'], gravity: 130, speed: 110, lift: 90, tap: 7, size: 7 },
  // Kim tuyến lễ hội
  fireworks: { shape: 'diamond', colors: ['#ffc83d', '#ff5b6e', '#3ec6f5', '#7b6dff', '#44c767', '#ffffff'], gravity: 160, speed: 190, lift: 60, tap: 14, size: 6 },
  sakura: { shape: 'petal', colors: ['#ff9fc0', '#ffc4d8', '#ff7fa9', '#fff0f5'], gravity: 80, speed: 100, lift: 80, tap: 9, size: 8 },
  star: { shape: 'star', colors: ['#ffd23e', '#ffb300', '#fff2a8'], gravity: 220, speed: 150, lift: 120, tap: 9, size: 7 },
  gems: { shape: 'diamond', colors: ['#ff4d7d', '#ff8fb1', '#e0245e', '#ffd6e4'], gravity: 520, speed: 120, lift: 230, tap: 11, size: 7 },
};

export function drawShape(g: CanvasRenderingContext2D, b: Pick<Bit, 'shape' | 'color' | 'size' | 'rot'>) {
  const r = b.size;
  g.fillStyle = b.color;
  g.strokeStyle = 'rgba(120,72,40,0.35)';
  g.lineWidth = 1;
  if (b.shape === 'paper') return g.fillRect(-4, -3, 8, 6 * Math.abs(Math.cos(b.rot * 2)) + 1);
  g.beginPath();
  if (b.shape === 'bubble') {
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.strokeStyle = b.color;
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
    return g.fill();
  }
  if (b.shape === 'leaf') g.ellipse(0, 0, r * 1.25, r * 0.6, 0, 0, Math.PI * 2);
  else if (b.shape === 'petal') {
    // cánh anh đào khuyết đầu
    g.moveTo(0, r);
    g.bezierCurveTo(-r * 1.3, r * 0.2, -r * 0.8, -r * 1.2, -r * 0.2, -r * 0.7);
    g.lineTo(0, -r * 0.45);
    g.lineTo(r * 0.2, -r * 0.7);
    g.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.3, r * 0.2, 0, r);
  } else if (b.shape === 'diamond') {
    g.moveTo(0, -r);
    g.lineTo(r * 0.75, 0);
    g.lineTo(0, r);
    g.lineTo(-r * 0.75, 0);
    g.closePath();
  } else {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const k = i % 2 ? r * 0.45 : r;
      g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    g.closePath();
  }
  g.fill();
  g.stroke();
}
interface Ripple { x: number; y: number; start: number }

const PAPERS = ['#d9734a', '#6f9c74', '#f2b949', '#fff8ea', '#86b6c9', '#c2503f'];

export class FxLayer {
  private ctx: CanvasRenderingContext2D;
  private flights: Flight[] = [];
  private bits: Bit[] = [];
  private ripples: Ripple[] = [];
  private raf = 0;
  private last = 0;
  /** hiệu ứng đang trang bị (null = mặc định) */
  style: TapFxId | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** toạ độ đầu vào là client px */
  private local(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect();
    return { x: x - b.left, y: y - b.top };
  }

  fly(img: CanvasImageSource, from: Spot, to: Spot, delay = 0, done?: () => void) {
    this.flights.push({
      img,
      from: { ...this.local(from.x, from.y), size: from.size },
      to: { ...this.local(to.x, to.y), size: to.size },
      start: performance.now() + delay,
      dur: 430,
      done,
    });
    this.wake();
  }

  private burst(x: number, y: number, n: number, strong: boolean) {
    const style = this.style && STYLES[this.style];
    if (lowPower()) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (style ? style.speed : 130) * (0.4 + Math.random()) * (strong ? 1.3 : 0.8);
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (style ? style.lift : 120) * (strong ? 1 : 0.6),
        rot: a,
        vr: (Math.random() - 0.5) * (style?.shape === 'diamond' ? 4 : 14),
        life: (strong ? 0.9 : 0.55) + Math.random() * 0.4,
        color: (style ? style.colors : PAPERS)[i % (style ? style.colors.length : PAPERS.length)],
        shape: style ? style.shape : 'paper',
        size: (style ? style.size : 4) * (0.75 + Math.random() * 0.5),
        gravity: style ? style.gravity : 420,
      });
    }
    this.wake();
  }

  confetti(cx: number, cy: number, n = 26) {
    const p = this.local(cx, cy);
    this.burst(p.x, p.y, n, true);
  }

  ripple(x: number, y: number) {
    const p = this.local(x, y);
    this.ripples.push({ ...p, start: performance.now() });
    if (this.style) this.burst(p.x, p.y, STYLES[this.style].tap, false);
    this.wake();
  }

  private wake() {
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const dpr = dprCap();
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const g = this.ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    this.ripples = this.ripples.filter((r) => now - r.start < 380);
    for (const r of this.ripples) {
      const t = (now - r.start) / 380;
      g.strokeStyle = `rgba(255,248,234,${0.9 * (1 - t)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(r.x, r.y, 8 + t * 30, 0, Math.PI * 2);
      g.stroke();
    }

    const arrived: Flight[] = [];
    this.flights = this.flights.filter((f) => {
      const t = Math.max(0, Math.min(1, (now - f.start) / f.dur));
      const k = t * t * (3 - 2 * t);
      const mx = (f.from.x + f.to.x) / 2 + (f.to.x - f.from.x) * 0.15;
      const my = Math.min(f.from.y, f.to.y) - 70;
      const x = (1 - k) ** 2 * f.from.x + 2 * (1 - k) * k * mx + k * k * f.to.x;
      const y = (1 - k) ** 2 * f.from.y + 2 * (1 - k) * k * my + k * k * f.to.y;
      const s = f.from.size + (f.to.size - f.from.size) * k + Math.sin(t * Math.PI) * 10;
      g.drawImage(f.img, x - s / 2, y - s / 2, s, s);
      if (t >= 1) arrived.push(f);
      return t < 1;
    });

    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy += b.gravity * dt;
      b.vx *= 0.98;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.rot);
      g.globalAlpha = Math.min(1, b.life * 2);
      drawShape(g, b);
      g.restore();
    }

    arrived.forEach((f) => f.done?.());
    this.raf = this.flights.length || this.bits.length || this.ripples.length ? requestAnimationFrame(this.frame) : 0;
    if (!this.raf) g.clearRect(0, 0, w, h);
  };

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.flights = [];
    this.bits = [];
    this.ripples = [];
  }
}
