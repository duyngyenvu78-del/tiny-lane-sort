// Ba minh hoạ sống cho IntroScreen: chạm Máy Sinh → ghép nâng cấp → giao đơn thắp phố.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../game/audio';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { itemIcon } from '../render/itemArt';
import type { ItemKey } from '../game/mergeTypes';

type Draw = (g: CanvasRenderingContext2D, vw: number, vh: number, time: number) => void;
const PAPERS = ['#ffc83d', '#ff7a2f', '#44c767', '#3ec6f5', '#ff5b6e', '#7b6dff'];

/** Canvas co giãn theo khung 360×300; chỉ chạy rAF khi thẻ đang hiện. */
function Art({ active, still, draw, onTap }: { active: boolean; still: number; draw: Draw; onTap?(x: number, y: number): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const moving = active && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const start = performance.now();
    const paint = (time: number) => {
      const dpr = dprCap();
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const s = Math.min(w / 360, h / 300);
      g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
      latest.current(g, w / s, h / s, time);
    };
    const frame = (now: number) => {
      paint(now - start);
      raf = requestAnimationFrame(frame);
    };
    if (moving) raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(() => !moving && paint(still));
    ro.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active, still]);

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!onTap) return;
    const b = e.currentTarget.getBoundingClientRect();
    const s = Math.min(b.width / 360, b.height / 300);
    onTap((e.clientX - b.left) / s, (e.clientY - b.top) / s);
  };

  return (
    <div className="intro-art">
      <canvas ref={ref} onPointerDown={down} />
    </div>
  );
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)));
/** nảy quá đà rồi về */
const spring = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2);

function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 12) {
  const path = (dy: number) => {
    g.beginPath();
    g.roundRect ? g.roundRect(x, y + dy, w, h, r) : g.rect(x, y + dy, w, h);
    g.fill();
  };
  // cùng ngôn ngữ gốm với bàn chơi: thành khối dưới đáy, mép sáng trên, không viền mực
  g.fillStyle = 'rgba(90, 52, 20, 0.2)';
  path(8);
  g.fillStyle = '#d9b985';
  path(5);
  g.fillStyle = fill;
  path(0);
  g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + r, y + 1.5);
  g.lineTo(x + w - r, y + 1.5);
  g.stroke();
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
  g.fill();
}

/** mái hiên sọc pastel: phiếu đơn của mascot và mép trên quầy tiệm */
function canopy(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  const n = Math.round(w / 24);
  const step = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#fff6e6' : color;
    g.beginPath();
    g.moveTo(x + i * step, y);
    g.lineTo(x + (i + 1) * step, y);
    g.lineTo(x + (i + 1) * step, y + h);
    g.quadraticCurveTo(x + (i + 0.5) * step, y + h + step * 0.55, x + i * step, y + h);
    g.fill();
  }
}

/** pháo giấy: age tính theo giây */
function burst(g: CanvasRenderingContext2D, x: number, y: number, age: number) {
  if (age < 0 || age > 1.2) return;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + i;
    const v = 70 + ((i * 37) % 80);
    g.save();
    g.translate(x + Math.cos(a) * v * age, y + Math.sin(a) * v * age - 70 * age + 190 * age * age);
    g.rotate(a + age * 7);
    g.globalAlpha = clamp((1.2 - age) * 2.5);
    g.fillStyle = PAPERS[i % PAPERS.length];
    g.fillRect(-4, -3, 9, 6);
    g.restore();
  }
}

const LOOP = 4200;

function wash(g: CanvasRenderingContext2D, vw: number, vh: number, a: string, b: string) {
  const grad = g.createLinearGradient(0, 0, 0, vh);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.fillRect(0, 0, vw, vh);
}

function card(g: CanvasRenderingContext2D, id: ItemKey, x: number, y: number, size: number, fill: string) {
  box(g, x - size / 2, y - size / 2, size, size, fill, size * 0.22);
  g.drawImage(itemIcon(id), x - size * 0.4, y - size * 0.4, size * 0.8, size * 0.8);
}

/** Thẻ 2: hai món giống nhau trượt vào nhau → lên cấp → bay tới khách. Chạm để thêm pháo giấy. */
export function MergeArt({ active }: { active: boolean }) {
  const taps = useRef<{ x: number; y: number; at: number }[]>([]);
  const tap = (x: number, y: number) => {
    taps.current = [...taps.current.slice(-5), { x, y, at: performance.now() }];
    audio.unlock();
    audio.sparkle();
  };
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % LOOP) / LOOP;
    const cx = vw / 2;
    const low = vh * 0.68;
    const top = vh * 0.28;
    wash(g, vw, vh, '#fff6d8', '#ffe2b8');
    const slide = span(p, 0.12, 0.38);
    const fly = span(p, 0.6, 0.78);
    const got = p >= 0.78;
    drawMascot(g, 'bear', got ? 'cheer' : p > 0.42 ? 'ready' : 'idle', cx, top - (got ? Math.abs(Math.sin(time / 130)) * 12 : 0), 110, time);
    if (p < 0.4) {
      card(g, 'bake-3', cx - 80 + slide * 80, low, 76, '#cbe8ff');
      card(g, 'bake-3', cx + 80, low, 76, '#cbe8ff');
    } else if (!got) {
      const k = spring(clamp((p - 0.4) / 0.1));
      card(g, 'bake-4', cx + fly * 56, low + (top - low) * fly - Math.sin(fly * Math.PI) * 40, 90 * Math.max(0.3, k) * (1 - fly * 0.45), '#e6d8ff');
    } else burst(g, cx, top, ((p - 0.78) * LOOP) / 1000);
    burst(g, cx, low, ((p - 0.4) * LOOP) / 1000);
    const now = performance.now();
    for (const tapped of taps.current) burst(g, tapped.x, tapped.y, (now - tapped.at) / 1000);
  };
  return <Art active={active} still={LOOP * 0.55} draw={draw} onTap={tap} />;
}

const PUFFS: { id: ItemKey; x: number; y: number }[] = [
  { id: 'bake-1', x: -112, y: 62 },
  { id: 'bake-1', x: 112, y: 62 },
  { id: 'candy-1', x: -96, y: -54 },
  { id: 'bake-1', x: 96, y: -54 },
];

/** Thẻ 1: chạm Máy Sinh Đồ, nguyên liệu bật ra từng món. */
export function TapArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % LOOP) / LOOP;
    const cx = vw / 2;
    const cy = vh * 0.48;
    wash(g, vw, vh, '#fff6d8', '#ffd9b8');
    canopy(g, 0, 0, vw, 18, '#f5a67e');
    const beat = (p * PUFFS.length) % 1;
    const press = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
    PUFFS.forEach((puff, i) => {
      const k = clamp((p * PUFFS.length - i - 0.12) / 0.55);
      if (!k) return;
      card(g, puff.id, cx + puff.x * ease(k), cy + puff.y * ease(k) - Math.sin(k * Math.PI) * 50, 62 * (0.4 + 0.6 * spring(k)), '#fff4d9');
    });
    const size = 118 - press * 12;
    box(g, cx - size / 2, cy - size / 2, size, size, '#fffaf0', 28);
    g.drawImage(itemIcon('gen-oven'), cx - size * 0.42, cy - size * 0.42, size * 0.84, size * 0.84);
    star(g, cx + size * 0.4, cy - size * 0.4, 17, '#ffc41f');
    // ngón tay chỉ vào máy
    g.save();
    g.translate(cx + 40 - press * 14, cy + 66 - press * 18);
    g.rotate(-0.7);
    box(g, -12, -14, 24, 58, '#ffdcb8', 12);
    box(g, -20, 26, 40, 34, '#ffdcb8', 14);
    g.restore();
  };
  return <Art active={active} still={LOOP * 0.2} draw={draw} />;
}

const STREET: { wall: string; roof: string; item: ItemKey }[] = [
  { wall: '#ffe680', roof: '#f5a67e', item: 'bake-5' },
  { wall: '#c9c0ff', roof: '#7fd6c2', item: 'tea-5' },
  { wall: '#b9efd9', roof: '#ff9fb4', item: 'flower-5' },
];

/** Thẻ 3: giao món cho khách, từng tiệm trên phố lên đèn. */
export function ServeArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % 5200) / 5200;
    wash(g, vw, vh, '#453f9e', '#ffb98a');
    for (let k = 0; k < 9; k++) star(g, (k * 97 + 23) % vw, 14 + ((k * 41) % 60), 3 + Math.sin(time / 300 + k) * 1.2, '#fff3a8');
    const w = Math.min(96, vw / 3 - 14);
    const ground = vh * 0.62;
    STREET.forEach((house, i) => {
      const cx = vw / 2 + (i - 1) * (w + 12);
      const on = p > 0.34 + i * 0.16;
      box(g, cx - w / 2, ground - 84, w, 84, on ? house.wall : '#8d86a8', 8);
      canopy(g, cx - w / 2 - 5, ground - 96, w + 10, 22, on ? house.roof : '#6f6890');
      g.drawImage(itemIcon(house.item), cx - 24, ground - 58, 48, 48);
      if (!on) return;
      for (let k = 0; k < 5; k++) star(g, cx - w / 2 + 6 + (k * (w - 12)) / 4, ground - 104 + Math.sin((k / 4) * Math.PI) * 7, 5 + Math.sin(time / 180 + k) * 1.5, '#ffd23e');
      burst(g, cx, ground - 70, (p * 5200 - (0.34 + i * 0.16) * 5200) / 1000);
    });
    const fly = span(p, 0.08, 0.3);
    const got = p >= 0.3;
    const mx = vw / 2;
    const my = vh - 52;
    drawMascot(g, 'cat', got ? 'cheer' : 'ready', mx, my - (got ? Math.abs(Math.sin(time / 140)) * 9 : 0), 92, time);
    if (!got) card(g, 'bake-4', mx - 130 + fly * 130, my - Math.sin(fly * Math.PI) * 50, 56, '#e6d8ff');
  };
  return <Art active={active} still={5200 * 0.85} draw={draw} />;
}
