// Ba minh hoạ sống cho IntroScreen, tái dùng roomThemes, mascot và sprite.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../game/audio';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { drawMotes, drawRoomMood, drawRoomStatic } from '../render/roomThemes';
import { edge, sprite } from '../render/spriteAtlas';

type Draw = (g: CanvasRenderingContext2D, vw: number, vh: number, time: number) => void;
const PAPERS = ['#fbbf24', '#f9a8a8', '#86d9a8', '#93d5f0', '#c4b5fd'];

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

/** khối bo tròn phẳng, viền cùng tông rất mảnh */
function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 12) {
  g.fillStyle = fill;
  g.strokeStyle = edge(fill);
  g.lineWidth = 1.2;
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
  g.fill();
  g.stroke();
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

/** Thẻ 1: một nền trời êm, ba căn tiệm gọn, mỗi căn một mascot đứng ở bệ cửa. */
export function BuildingsArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const houses = [
      { wall: '#fde8b8', roof: '#f2a45c', who: 'fox' as const, tall: 0.9 },
      { wall: '#ddd5f5', roof: '#9d8fd8', who: 'cat' as const, tall: 1 },
      { wall: '#cfeee2', roof: '#ee8c86', who: 'bunny' as const, tall: 0.95 },
    ];
    const sky = g.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, '#dff1f7');
    sky.addColorStop(1, '#fdf1df');
    g.fillStyle = sky;
    g.fillRect(0, 0, vw, vh);

    const all = Math.min(vw, 400);
    const pw = (all - 40) / 3;
    const floor = vh - Math.max(36, (vh - pw * 2.4) * 0.45);
    const size = Math.min(70, pw * 0.7);
    const full = Math.min(floor - 44, pw * 2);

    // mây mờ
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [fx, fy] of [[0.2, 0.12], [0.78, 0.2]]) {
      const cx = vw * fx + Math.sin(time / 1800 + fy * 20) * 6;
      const cy = Math.max(26, (floor - full) * fy * 2.4);
      g.beginPath();
      for (const [dx, dy, r] of [[-16, 3, 10], [0, -2, 15], [17, 3, 10]]) {
        g.moveTo(cx + dx + r, cy + dy);
        g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      }
      g.fill();
    }
    g.fillStyle = '#e6d9bf';
    g.fillRect(0, floor, vw, vh - floor);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(0, floor, vw, 4);

    houses.forEach((house, i) => {
      const cx = (vw - all) / 2 + 10 + i * (pw + 10) + pw / 2;
      const h = full * house.tall;
      const top = floor - h;
      g.fillStyle = 'rgba(70,45,25,0.1)';
      g.beginPath();
      g.ellipse(cx, floor + 2, pw * 0.56, 6, 0, 0, Math.PI * 2);
      g.fill();
      box(g, cx - pw / 2, top + 16, pw, h - 16, house.wall, 8);
      box(g, cx - pw / 2 - 3, top, pw + 6, 22, house.roof, 11);
      // cửa sổ vòm, chỉ ở phía trên đầu mascot
      const mascotTop = floor - size - 14;
      const rows = Math.max(1, Math.min(3, Math.floor((mascotTop - top - 30) / 34)));
      for (let row = 0; row < rows; row++) {
        for (const side of [-1, 1]) {
          g.fillStyle = Math.sin(time / 700 + i + side * 2 + row * 3) > -0.5 ? '#fff4c9' : '#ffffff';
          g.strokeStyle = edge(house.wall);
          g.lineWidth = 1.2;
          g.beginPath();
          const wx = cx + side * pw * 0.22 - 8;
          const wy = top + 32 + row * 34;
          g.roundRect ? g.roundRect(wx, wy, 16, 22, [8, 8, 3, 3]) : g.rect(wx, wy, 16, 22);
          g.fill();
          g.stroke();
        }
      }
      // bệ cửa
      box(g, cx - pw * 0.42, floor - 8, pw * 0.84, 10, '#fffaf0', 5);
      const bob = Math.abs(Math.sin(time / 520 + i * 1.2)) * 5;
      drawMascot(g, house.who, 'happy', cx, floor - 6 - size * 0.44 - bob, size, time);
    });
  };
  return <Art active={active} still={0} draw={draw} />;
}

const LOOP = 4200;

/** Thẻ 2: chạm → ngăn kéo bật → hai món bay lên khay → 4/6, 5/6, 6/6 → Nice! Chạm để thêm pháo giấy. */
export function DrawerArt({ active }: { active: boolean }) {
  const taps = useRef<{ x: number; y: number; at: number }[]>([]);
  const tap = (x: number, y: number) => {
    taps.current = [...taps.current.slice(-5), { x, y, at: performance.now() }];
    audio.unlock();
    audio.sparkle();
  };
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % LOOP) / LOOP;
    const cx = vw / 2;
    // cả cảnh canh giữa và phóng vừa khung
    const zoom = Math.min(1.45, vh / 270, vw / 250);
    const mid = vh / 2;
    const tray = mid - 116;
    const low = mid + 14;
    const open = spring(clamp((p - 0.18) / 0.14));
    const fly = span(p, 0.36, 0.6);
    const full = fly >= 1;

    const back = g.createLinearGradient(0, 0, 0, vh);
    back.addColorStop(0, '#fdf6e9');
    back.addColorStop(1, '#f9ead6');
    g.fillStyle = back;
    g.fillRect(0, 0, vw, vh);
    g.save();
    g.translate(cx, mid);
    g.scale(zoom, zoom);
    g.translate(-cx, -mid);

    const shadow = (y: number, rx: number) => {
      g.fillStyle = 'rgba(70,45,25,0.1)';
      g.beginPath();
      g.ellipse(cx, y, rx, 8, 0, 0, Math.PI * 2);
      g.fill();
    };
    // khay
    const bump = fly > 0.95 && fly < 1 ? 4 : 0;
    shadow(tray + 104, 82);
    box(g, cx - 84, tray - bump, 168, 98, full ? '#e3f9e9' : '#ffffff', 20);
    drawMascot(g, 'bear', full ? 'cheer' : 'happy', cx - 58, tray + 22 - bump, 42, time);
    g.drawImage(sprite('bakery-0'), cx - 32, tray + 18 - bump, 64, 64);
    box(g, cx + 30, tray + 8 - bump, 46, 24, full ? '#22c55e' : '#f4ede1', 12);
    g.fillStyle = full ? '#fff' : '#3a2a1f';
    g.font = '900 14px Nunito, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(full ? '✓ 6/6' : '5/6', cx + 53, tray + 21 - bump);

    // ngăn kéo
    shadow(low + 108, 100);
    box(g, cx - 88, low, 176, 102, '#e3b98d', 16);
    box(g, cx - 74, low + 12, 148, 76, '#a9815f', 10);
    if (fly === 0 && open > 0.2) g.drawImage(sprite('bakery-2'), cx - 30, low + 6 - open * 10, 60, 60);
    const slide = open * 32;
    box(g, cx - 76, low + 12 + slide, 152, 76 - slide * 0.5, '#f1cda3', 10);
    box(g, cx - 22, low + 40 + slide * 0.8, 44, 11, '#fff6e2', 6);

    if (fly > 0 && fly < 1) {
      const q = 1 - fly;
      const x = q * q * cx + 2 * q * fly * (cx + 90) + fly * fly * cx;
      const y = q * q * (low + 26) + 2 * q * fly * (low - 90) + fly * fly * (tray + 50);
      const size = 60 + fly * 4;
      g.drawImage(sprite('bakery-2'), x - size / 2, y - size / 2, size, size);
    }
    if (p < 0.24) {
      const k = span(p, 0.02, 0.2);
      g.strokeStyle = `rgba(245,158,11,${1 - k * 0.6})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, low + 46, 10 + k * 16, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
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
    // lớp mờ tan dần khi dọn xong
    g.fillStyle = `rgba(150,135,125,${0.22 * (1 - clean)})`;
    g.fillRect(-200, -160, 760, 620);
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
