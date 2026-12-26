// Ba minh hoạ sống cho IntroScreen, tái dùng roomThemes, mascot và sprite.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../game/audio';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { drawMotes, drawRoomMood, drawRoomStatic } from '../render/roomThemes';
import { drawShapes, INK, sprite } from '../render/spriteAtlas';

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

/** Thẻ 1: ba bệ nhà thu nhỏ, ba mascot nhảy nhún. */
export function BuildingsArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const col = vw / 3;
    const houses = [
      { wall: '#ffe680', roof: '#ff7a2f', sky: '#bfeeff', who: 'fox' as const },
      { wall: '#8b7bff', roof: '#ffc83d', sky: '#4a47ad', who: 'cat' as const },
      { wall: '#9af0d6', roof: '#ff5b6e', sky: '#8fe6ff', who: 'bunny' as const },
    ];
    houses.forEach((house, i) => {
      g.fillStyle = house.sky;
      g.fillRect(i * col, 0, col + 1, vh);
      const cx = i * col + col / 2;
      const w = col * 0.82;
      const floor = vh * 0.8;
      const top = floor - Math.min(vh * 0.5, col * 1.85);
      const skyY = top * 0.42;
      if (i === 1) {
        g.fillStyle = '#fff3a8';
        g.beginPath();
        g.arc(cx + 14, skyY, 17, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = house.sky;
        g.beginPath();
        g.arc(cx + 23, skyY - 6, 15, 0, Math.PI * 2);
        g.fill();
        for (let k = 0; k < 5; k++) star(g, i * col + 14 + ((k * 47) % (col - 24)), 24 + ((k * 71) % Math.max(30, top - 70)), 3 + Math.sin(time / 300 + k * 2) * 1.5 + 2, '#fff');
      } else {
        g.fillStyle = '#fff';
        const drift = Math.sin(time / 1400 + i) * 8;
        g.beginPath();
        for (const [dx, dy, r] of [[-20, 6, 13], [0, -2, 19], [22, 6, 12]]) {
          g.moveTo(cx + dx + drift + r, skyY + dy);
          g.arc(cx + dx + drift, skyY + dy, r, 0, Math.PI * 2);
        }
        g.fill();
      }
      box(g, cx - w / 2, top + 26, w, floor - top - 26, house.wall, 8);
      // mái ngói
      g.fillStyle = house.roof;
      g.strokeStyle = INK;
      g.beginPath();
      g.moveTo(cx - w / 2 - 8, top + 32);
      g.quadraticCurveTo(cx, top - 34, cx + w / 2 + 8, top + 32);
      g.closePath();
      g.fill();
      g.stroke();
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(cx - w / 2 + (w / 4) * (k + 0.5), top + 30, w / 8, 0, Math.PI);
        g.fill();
        g.stroke();
      }
      for (const [dx, dy] of [[-0.24, 0.17], [0.24, 0.17], [-0.24, 0.34], [0.24, 0.34]]) {
        const lit = 0.5 + 0.5 * Math.sin(time / 500 + i + dx * 9 + dy * 20);
        box(g, cx + w * dx - 11, top + (floor - top) * dy + 22, 22, 24, lit > 0.3 ? '#fff3a8' : '#fff9d8', 5);
      }
      // bệ
      box(g, cx - w / 2 - 4, floor, w + 8, 26, '#fffaf0', 9);
      const bob = Math.abs(Math.sin(time / 340 + i * 1.1)) * 22;
      const size = Math.min(108, col * 0.94);
      g.fillStyle = 'rgba(73,40,24,0.25)';
      g.beginPath();
      g.ellipse(cx, floor + 3, size * (0.34 - bob / 260), 7, 0, 0, Math.PI * 2);
      g.fill();
      drawMascot(g, house.who, bob > 14 ? 'cheer' : 'happy', cx, floor - size * 0.44 - bob, size, time);
    });
    g.fillStyle = '#44c767';
    g.fillRect(0, vh * 0.8 + 26, vw, vh);
    g.fillStyle = INK;
    g.fillRect(0, vh * 0.8 + 25, vw, 3.5);
    // dây cờ
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, 6);
    g.quadraticCurveTo(vw / 2, 38, vw, 6);
    g.stroke();
    for (let i = 0; i < 11; i++) {
      const u = (i + 0.5) / 11;
      const x = u * vw;
      const y = 6 + 64 * u * (1 - u);
      g.fillStyle = PAPERS[i % PAPERS.length];
      g.beginPath();
      g.moveTo(x - 10, y);
      g.lineTo(x + 10, y);
      g.lineTo(x + Math.sin(time / 500 + i) * 3, y + 19);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // bụi cây trước sân
    for (let i = 0; i < 6; i++) g.drawImage(sprite(i % 2 ? 'plants-2' : 'plants-0'), (i + 0.1) * (vw / 6), vh * 0.8 + 40 + (i % 2) * 8, 44, 44);
  };
  return <Art active={active} still={0} draw={draw} />;
}

const LOOP = 4200;

/** Thẻ 2: chạm → ngăn kéo bật → hai món bay lên khay → 4/6, 5/6, 6/6 → Nice! Chạm để thêm pháo giấy. */
export function DrawerArt({ active }: { active: boolean }) {
  const { t } = useI18n();
  const taps = useRef<{ x: number; y: number; at: number }[]>([]);
  const tap = (x: number, y: number) => {
    taps.current = [...taps.current.slice(-5), { x, y, at: performance.now() }];
    audio.unlock();
    audio.sparkle();
  };
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % LOOP) / LOOP;
    const cx = vw / 2;
    const tray = Math.max(22, vh * 0.15);
    const low = Math.min(vh - 124, vh * 0.6);
    const open = spring(clamp((p - 0.17) / 0.13));
    const flights = [
      { from: -36, id: 'bakery-2', f: span(p, 0.32, 0.48) },
      { from: 36, id: 'bakery-4', f: span(p, 0.48, 0.64) },
    ];
    const count = 4 + flights.filter((f) => f.f >= 1).length;
    const full = count === 6;

    // sân khấu gọn: tường chấm bi và bệ gỗ, không có đạo cụ chen vào giữa
    g.fillStyle = '#ffe07a';
    g.fillRect(0, 0, vw, vh);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    for (let row = 0; row * 34 < vh; row++) {
      for (let x = (row % 2) * 22; x < vw + 20; x += 44) {
        g.beginPath();
        g.arc(x, row * 34 + 14, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
    box(g, -10, low + 96, vw + 20, vh, '#f4a44c', 0);
    box(g, -10, low + 96, vw + 20, 16, '#ffc77a', 0);

    // khay mascot
    const bump = flights.some((f) => f.f > 0.96 && f.f < 1) ? 4 : 0;
    box(g, cx - 108, tray - bump, 216, 100, full ? '#d4f7c9' : '#fffaf0', 22);
    const jump = full ? Math.abs(Math.sin(time / 130)) * 16 : 0;
    drawMascot(g, 'bear', full ? 'cheer' : 'happy', cx - 52, tray + 48 - jump, 96, time);
    g.drawImage(sprite('bakery-0'), cx + 14, tray + 16, 68, 68);
    box(g, cx + 62, tray - 12 - bump, 62, 32, full ? '#44c767' : '#ff7a2f', 16);
    g.fillStyle = '#fff';
    g.font = "800 19px 'Baloo 2', Nunito, system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${count}/6`, cx + 93, tray + 5 - bump);

    // tủ ngăn kéo
    box(g, cx - 90, low, 180, 110, '#e08b45', 16);
    box(g, cx - 76, low + 13, 152, 84, '#7a4523', 10);
    for (const f of flights) {
      if (f.f === 0 && open > 0.2) g.drawImage(sprite(f.id), cx + f.from - 33, low + 38 - 34 - open * 10, 68, 68);
    }
    const slide = open * 36;
    box(g, cx - 78, low + 13 + slide, 156, 84 - slide * 0.55, '#ffb561', 10);
    box(g, cx - 24, low + 44 + slide * 0.8, 48, 15, '#ffc83d', 7);

    for (const f of flights) {
      if (f.f <= 0 || f.f >= 1) continue;
      const at = (k: number) => {
        const q = 1 - k;
        const a = { x: cx + f.from, y: low + 20 };
        const b = { x: cx + f.from * 4, y: tray + 56 };
        const c = { x: cx + 48, y: tray + 50 };
        return { x: q * q * a.x + 2 * q * k * b.x + k * k * c.x, y: q * q * a.y + 2 * q * k * b.y + k * k * c.y };
      };
      for (let i = 4; i >= 1; i--) {
        const s = at(Math.max(0, f.f - i * 0.07));
        g.globalAlpha = 1 - i * 0.2;
        star(g, s.x, s.y, 11 - i * 1.6, PAPERS[i % PAPERS.length]);
      }
      g.globalAlpha = 1;
      const pos = at(f.f);
      const size = 72 - f.f * 16;
      g.drawImage(sprite(f.id), pos.x - size / 2, pos.y - size / 2, size, size);
    }

    // bàn tay cartoon
    if (p < 0.3) {
      const come = span(p, 0, 0.13);
      const press = p > 0.13 && p < 0.2;
      g.save();
      g.translate(cx + 8 + (1 - come) * 80, low + 52 + slide + (1 - come) * 55 + (press ? 5 : 0));
      if (press) {
        g.strokeStyle = '#fff';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, 0, 26, 0, Math.PI * 2);
        g.stroke();
      }
      g.scale(1.15, 1.15);
      drawShapes(g, [['#ffd9ae', 'M0 2q6-6 10 2l8 16q6-6 10 1q8-3 10 5q8-1 8 8l-3 18q-4 12-18 12H14Q4 60-4 44l-6-12q2-9 12-2l4 6L-1 8q-2-3 1-6Z']]);
      g.restore();
    }

    if (full) {
      const k = spring(clamp((p - 0.64) / 0.12));
      g.save();
      g.translate(cx, (tray + 100 + low) / 2);
      g.rotate(-0.14);
      g.scale(k, k);
      g.font = "800 40px 'Baloo 2', Nunito, system-ui, sans-serif";
      const label = t('hud.nice');
      const w = g.measureText(label).width + 40;
      box(g, -w / 2, -30, w, 60, '#44c767', 30);
      g.lineJoin = 'round';
      g.lineWidth = 7;
      g.strokeStyle = INK;
      g.strokeText(label, 0, 2);
      g.fillStyle = '#fff';
      g.fillText(label, 0, 2);
      g.restore();
      const age = ((p - 0.64) * LOOP) / 1000;
      burst(g, cx - 70, (tray + 100 + low) / 2, age);
      burst(g, cx + 70, (tray + 100 + low) / 2, age);
    }
    const now = performance.now();
    for (const tapped of taps.current) burst(g, tapped.x, tapped.y, (now - tapped.at) / 1000);
  };
  return <Art active={active} still={LOOP * 0.82} draw={draw} onTap={tap} />;
}

const MESS: [string, number, number, number, number, number][] = [
  // sprite, x bừa, y bừa, góc bừa, x gọn, y gọn
  ['drinks-0', 60, 230, -0.7, 108, 96],
  ['fruits-0', 290, 215, 0.6, 156, 96],
  ['ceramics-3', 120, 262, 0.9, 204, 96],
  ['sweets-4', 235, 268, -1, 252, 96],
  ['bakery-3', 172, 218, 0.5, 132, 158],
  ['plush-0', 318, 272, -0.4, 186, 158],
];

/** Thẻ 3: phòng từ bừa bụi chuyển sang sáng gọn, cây nở hoa. */
export function ShineArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % 5200) / 5200;
    const clean = span(p, 0.14, 0.56) - span(p, 0.9, 1);
    g.save();
    g.translate(vw / 2 - 180, (vh - 300) / 2);
    drawRoomStatic(g, 'grocery');
    drawRoomMood(g, 'grocery', clean, time);
    MESS.forEach(([id, x0, y0, rot, x1, y1]) => {
      g.save();
      g.translate(x0 + (x1 - x0) * clean, y0 + (y1 - y0) * clean - Math.sin(clean * Math.PI) * 30);
      g.rotate(rot * (1 - clean));
      g.drawImage(sprite(id), -31, -31, 62, 62);
      g.restore();
    });
    const bloom = 0.45 + clean * 0.55;
    g.drawImage(sprite('plants-2'), 52 - 48 * bloom, 272 - 94 * bloom, 96 * bloom, 96 * bloom);
    drawMascot(g, 'duck', clean > 0.8 ? 'cheer' : 'idle', 306, 240, 88, time);
    drawMotes(g, 'grocery', time, 14);
    g.restore();
  };
  return <Art active={active} still={5200 * 0.7} draw={draw} />;
}
