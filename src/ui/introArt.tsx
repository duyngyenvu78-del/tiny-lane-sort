// Ba minh hoạ sống cho IntroScreen, tái dùng roomThemes, mascot và sprite.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../game/audio';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { INK } from '../render/cel';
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
  g.fillStyle = fill;
  g.strokeStyle = INK;
  g.lineWidth = 3.5;
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
  g.fill();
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

/** đường bao ô vòm: đỉnh tròn, đáy bo nhẹ */
function arch(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(x, y + r);
  g.arc(x + r, y + r, r, Math.PI, 0);
  g.lineTo(x + w, y + h - 14);
  g.quadraticCurveTo(x + w, y + h, x + w - 14, y + h);
  g.lineTo(x + 14, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - 14);
  g.closePath();
}

/** bong bóng thoại: mũi nhọn nằm đúng (x, tipY), chữ tự co hoặc xuống hai dòng */
function speech(g: CanvasRenderingContext2D, text: string, x: number, tipY: number, maxW: number, k: number) {
  let px = 14;
  let lines = [text];
  const font = () => (g.font = `800 ${px}px 'Baloo 2', Nunito, system-ui, sans-serif`);
  const widest = () => Math.max(...lines.map((l) => g.measureText(l).width));
  font();
  if (widest() > maxW - 16 && text.includes(' ')) {
    const words = text.split(' ');
    let best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const w = Math.max(...two.map((l) => g.measureText(l).width));
      if (w < best) [best, lines] = [w, two];
    }
  }
  while (widest() > maxW - 16 && px > 9) {
    px -= 0.5;
    font();
  }
  const w = widest() + 16;
  const h = lines.length * px * 1.2 + 10;
  g.save();
  g.translate(x, tipY);
  g.scale(k, k);
  box(g, -w / 2, -h - 8, w, h, '#fff', 12);
  g.beginPath();
  g.moveTo(-7, -10);
  g.lineTo(0, 0);
  g.lineTo(7, -10);
  g.fillStyle = '#fff';
  g.fill();
  g.stroke();
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((line, i) => g.fillText(line, 0, -h - 8 + 5 + px * 1.2 * (i + 0.5)));
  g.restore();
}

const TALK = 1500;

/** Thẻ 1: ba ô vòm, mỗi ô một tiệm, một mascot và một chậu cây thẳng trục. */
export function BuildingsArt({ active }: { active: boolean }) {
  const { t } = useI18n();
  const draw: Draw = (g, vw, vh, time) => {
    const houses = [
      { wall: '#ffe680', roof: '#ff7a2f', sky: ['#a9e6ff', '#e4f8ff'], who: 'fox' as const, item: 'bake-5' as ItemKey },
      { wall: '#8b7bff', roof: '#ffc83d', sky: ['#453f9e', '#8d7fe0'], who: 'cat' as const, item: 'tea-5' as ItemKey },
      { wall: '#9af0d6', roof: '#ff5b6e', sky: ['#8fe6ff', '#dcfaf2'], who: 'bunny' as const, item: 'flower-5' as ItemKey },
    ];
    const back = g.createLinearGradient(0, 0, 0, vh);
    back.addColorStop(0, '#fff6d8');
    back.addColorStop(1, '#ffe7b0');
    g.fillStyle = back;
    g.fillRect(0, 0, vw, vh);

    const all = Math.min(vw, 440);
    const gap = 8;
    const pw = (all - gap * 4) / 3;
    // cụm vòm cao theo bề ngang, phần thừa chia đều trên dưới
    const tall = Math.min(vh - 60, pw * 3.3);
    const top = 50 + (vh - 60 - tall) / 2;
    const bottom = top + tall;
    const floor = bottom - 74;
    const size = Math.min(78, pw * 0.72);
    const height = Math.min(floor - top - 46, pw * 2.35);
    const roof = floor - height;
    const mascotTop = floor - size - 8;
    const talking = Math.floor(time / TALK) % 3;
    const at = (i: number) => (vw - all) / 2 + gap + i * (pw + gap) + pw / 2;

    houses.forEach((house, i) => {
      const cx = at(i);
      const x = cx - pw / 2;
      g.save();
      arch(g, x, top, pw, bottom - top);
      const sky = g.createLinearGradient(0, top, 0, floor);
      sky.addColorStop(0, house.sky[0]);
      sky.addColorStop(1, house.sky[1]);
      g.fillStyle = sky;
      g.fill();
      g.clip();
      if (i === 1) {
        for (let k = 0; k < 5; k++) star(g, x + 14 + ((k * 37) % (pw - 28)), top + 20 + ((k * 53) % Math.max(20, roof - top - 20)), 3 + Math.sin(time / 300 + k * 2) * 1.2, '#fff3a8');
      } else {
        g.fillStyle = '#fff';
        const drift = Math.sin(time / 1400 + i) * 5;
        g.beginPath();
        for (const [dx, dy, r] of [[-13, 3, 8], [0, -2, 12], [14, 3, 8]]) {
          g.moveTo(cx + dx + drift + r, top + 30 + dy);
          g.arc(cx + dx + drift, top + 30 + dy, r, 0, Math.PI * 2);
        }
        g.fill();
      }
      g.fillStyle = '#44c767';
      g.fillRect(x, floor + 14, pw, bottom - floor);
      g.restore();

      const w = pw * 0.78;
      box(g, cx - w / 2, roof + 22, w, floor - roof - 22, house.wall, 6);
      g.fillStyle = house.roof;
      g.beginPath();
      g.moveTo(cx - w / 2 - 5, roof + 28);
      g.quadraticCurveTo(cx, roof - 24, cx + w / 2 + 5, roof + 28);
      g.closePath();
      g.fill();
      g.stroke();
      // cửa sổ chỉ nằm phía trên đầu mascot, không bị che
      const rows = Math.max(1, Math.min(3, Math.floor((mascotTop - roof - 34) / 30)));
      for (let row = 0; row < rows; row++) {
        for (const side of [-1, 1]) {
          const lit = Math.sin(time / 500 + i + side * 2 + row * 3) > -0.4;
          box(g, cx + side * w * 0.23 - 9, roof + 36 + row * 30, 18, 20, lit ? '#fff3a8' : '#fff9d8', 5);
        }
      }
      // bệ và chậu cây cùng trục với tiệm
      box(g, cx - w / 2 - 4, floor, w + 8, 18, '#fffaf0', 8);
      g.drawImage(itemIcon(house.item), cx - 22, floor + 22, 44, 44);
      const bob = Math.abs(Math.sin(time / 340 + i * 1.1)) * 8;
      drawMascot(g, house.who, i === talking ? 'cheer' : 'happy', cx, floor - size * 0.44 - bob, size, time);
      arch(g, x, top, pw, bottom - top);
      g.strokeStyle = INK;
      g.lineWidth = 3.5;
      g.stroke();
    });

    // dây cờ
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, 5);
    g.quadraticCurveTo(vw / 2, 27, vw, 5);
    g.stroke();
    for (let i = 0; i < 11; i++) {
      const u = (i + 0.5) / 11;
      const x = u * vw;
      const y = 5 + 44 * u * (1 - u);
      g.fillStyle = PAPERS[i % PAPERS.length];
      g.beginPath();
      g.moveTo(x - 9, y);
      g.lineTo(x + 9, y);
      g.lineTo(x + Math.sin(time / 500 + i) * 2, y + 17);
      g.closePath();
      g.fill();
      g.stroke();
    }

    const pop = spring(clamp((time % TALK) / 260));
    speech(g, t(`intro.bubble${(talking + 1) as 1 | 2 | 3}`), at(talking), mascotTop - 6, pw + 4, pop);
  };
  return <Art active={active} still={TALK * 2.6} draw={draw} />;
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

const WRAPPED: ItemKey[] = ['bake-2', 'tea-3', 'flower-3', 'candy-2', 'book-2', 'ribbon-3'];

/** Thẻ 3: giấy kraft lần lượt được xé, lộ đất trống và món mới. */
export function UnwrapArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % 5200) / 5200;
    wash(g, vw, vh, '#dff5ff', '#e9ffd9');
    canopy(g, 0, 0, vw, 18, '#f5a67e');
    const size = Math.min(78, (vw - 40) / 3 - 8);
    WRAPPED.forEach((id, i) => {
      const x = vw / 2 + ((i % 3) - 1) * (size + 10);
      const y = vh * 0.3 + Math.floor(i / 3) * (size + 10);
      const open = clamp((p - 0.1 - i * 0.11) / 0.08);
      card(g, id, x, y, size * (open > 0 ? 0.85 + 0.15 * spring(open) : 1), open >= 1 ? '#fff4d9' : '#dcb47c');
      if (open < 1) {
        g.fillStyle = `rgba(214,170,112,${0.7 * (1 - open)})`;
        g.fillRect(x - size * 0.42, y - size * 0.42, size * 0.84, size * 0.84);
      }
      burst(g, x, y, (p * 5200 - (0.1 + i * 0.11) * 5200) / 1000);
    });
    drawMascot(g, 'duck', p > 0.78 ? 'cheer' : 'happy', vw / 2, vh - 46, 80, time);
  };
  return <Art active={active} still={5200 * 0.45} draw={draw} />;
}
