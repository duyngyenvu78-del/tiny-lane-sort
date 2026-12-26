// Lớp hiệu ứng phủ toàn khung: đường bay Bézier, hoa giấy, gợn tròn. Chỉ chạy rAF khi còn hạt.
import { dprCap, lowPower } from './device';

export interface Spot {
  x: number;
  y: number;
  size: number;
}

interface Flight { img: CanvasImageSource; from: Spot; to: Spot; start: number; dur: number; done?: () => void }
interface Bit { x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number; color: string }
interface Ripple { x: number; y: number; start: number }

const PAPERS = ['#d9734a', '#6f9c74', '#f2b949', '#fff8ea', '#86b6c9', '#c2503f'];

export class FxLayer {
  private ctx: CanvasRenderingContext2D;
  private flights: Flight[] = [];
  private bits: Bit[] = [];
  private ripples: Ripple[] = [];
  private raf = 0;
  private last = 0;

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

  confetti(cx: number, cy: number, n = 26) {
    const p = this.local(cx, cy);
    if (lowPower()) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 190;
      this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, rot: a, vr: (Math.random() - 0.5) * 14, life: 0.9 + Math.random() * 0.5, color: PAPERS[i % PAPERS.length] });
    }
    this.wake();
  }

  ripple(x: number, y: number) {
    this.ripples.push({ ...this.local(x, y), start: performance.now() });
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
      b.vy += 420 * dt;
      b.vx *= 0.98;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.rot);
      g.globalAlpha = Math.min(1, b.life * 2);
      g.fillStyle = b.color;
      g.fillRect(-4, -3, 8, 6 * Math.abs(Math.cos(b.rot * 2)) + 1);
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
