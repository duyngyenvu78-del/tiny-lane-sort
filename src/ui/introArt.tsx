// Ba minh hoạ sống cho IntroScreen, tái dùng roomThemes, mascot và sprite.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../game/audio';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { layoutFor } from '../game/roomLayout';
import { drawRoomCard, drawStash } from '../render/isoRoom';
import { drawMotes, drawRoomMood, ROOM_RECT, ROOMS } from '../render/roomThemes';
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
      { wall: '#ffe680', roof: '#ff7a2f', sky: ['#a9e6ff', '#e4f8ff'], who: 'fox' as const, plant: 'plants-0' },
      { wall: '#8b7bff', roof: '#ffc83d', sky: ['#453f9e', '#8d7fe0'], who: 'cat' as const, plant: 'plants-2' },
      { wall: '#9af0d6', roof: '#ff5b6e', sky: ['#8fe6ff', '#dcfaf2'], who: 'bunny' as const, plant: 'plants-0' },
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
      g.drawImage(sprite(house.plant), cx - 22, floor + 22, 44, 44);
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

    // góc quầy tiệm thu nhỏ: cùng cách dựng với sân chơi thật
    g.save();
    drawRoomCard(g, ROOMS[2], layoutFor(2, 0), vw, vh, { x: 70, y: -10, w: 220, h: 250 }, false);
    g.restore();

    // khay mascot
    const bump = flights.some((f) => f.f > 0.96 && f.f < 1) ? 4 : 0;
    box(g, cx - 108, tray - bump, 216, 100, full ? '#d4f7c9' : '#fffaf0', 22);
    canopy(g, cx - 92, tray - bump + 2, 184, 9, '#f5a67e');
    const jump = full ? Math.abs(Math.sin(time / 130)) * 16 : 0;
    drawMascot(g, 'bear', full ? 'cheer' : 'happy', cx - 52, tray + 48 - jump, 96, time);
    g.drawImage(sprite('bakery-0'), cx + 14, tray + 16, 68, 68);
    box(g, cx + 62, tray - 12 - bump, 62, 32, full ? '#44c767' : '#ff7a2f', 16);
    g.fillStyle = '#fff';
    g.font = "800 19px 'Baloo 2', Nunito, system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${count}/6`, cx + 93, tray + 5 - bump);

    // tủ ngăn kéo đúng như trong phòng, phóng to
    const slide = open * 30;
    g.save();
    g.translate(cx - 22, low + 40);
    g.scale(2.3, 2.3);
    drawStash(g, ROOMS[2], 'drawer', 0, 0, Math.min(1, open));
    g.restore();
    for (const f of flights) {
      if (f.f === 0 && open > 0.2) g.drawImage(sprite(f.id), cx + f.from * 0.8 + 4, low + 24 + (f.from > 0 ? 18 : 0) - open * 6, 54, 54);
    }

    for (const f of flights) {
      if (f.f <= 0 || f.f >= 1) continue;
      const at = (k: number) => {
        const q = 1 - k;
        const a = { x: cx + f.from * 0.8 + 31, y: low + 50 };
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
      g.translate(cx + 26 + slide + (1 - come) * 80, low + 62 + slide / 2 + (1 - come) * 55 + (press ? 5 : 0));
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
  ['drinks-0', 60, 230, -0.7, 108, 85],
  ['fruits-0', 290, 215, 0.6, 156, 85],
  ['ceramics-3', 120, 262, 0.9, 204, 85],
  ['sweets-4', 235, 268, -1, 252, 85],
  ['bakery-3', 172, 218, 0.5, 132, 195],
  ['plush-0', 318, 272, -0.4, 186, 195],
];

/** phòng riêng của thẻ 3 */
function drawShineRoom(g: CanvasRenderingContext2D) {
  const R = ROOM_RECT;
  // ván gỗ mảnh, mối nối so le
  for (let row = 0, y = R.y; y < R.y + R.h; row++, y += 30) {
    g.fillStyle = ['#fbe0b4', '#f8d9a8'][row % 2];
    g.fillRect(R.x, y, R.w, 30);
    g.fillStyle = 'rgba(150,95,45,0.1)';
    g.fillRect(R.x, y + 29, R.w, 1.2);
    for (let x = R.x + ((row * 67) % 170); x < R.x + R.w; x += 170) g.fillRect(x, y, 1.2, 30);
  }
  // thảm tròn giữa phòng
  const oval = (rx: number, ry: number) => {
    g.beginPath();
    g.ellipse(180, 252, rx, ry, 0, 0, Math.PI * 2);
  };
  g.fillStyle = 'rgba(75,48,28,0.07)';
  g.beginPath();
  g.ellipse(180, 258, 168, 204, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#dce8c4';
  oval(166, 202);
  g.fill();
  g.fillStyle = '#fff3da';
  oval(150, 184);
  g.fill();
  g.fillStyle = 'rgba(255,252,220,0.3)';
  for (const [x, w] of [[-40, 62], [58, 26]]) {
    g.beginPath();
    g.moveTo(x, -140);
    g.lineTo(x + w, -140);
    g.lineTo(x + w + 190, 250);
    g.lineTo(x + 190, 250);
    g.closePath();
    g.fill();
  }
  // chút lá ở mép phòng
  plant(g, 18, 8, 0.55, '#e79a6b');
  plant(g, 344, 482, 0.55, '#7cc6d8');
}

function plant(g: CanvasRenderingContext2D, x: number, y: number, k: number, pot: string) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  drawShapes(g, [
    ['#44c767', 'M0 6Q-34 0-30-30Q-4-28 0 6Z'],
    ['#44c767', 'M0 6Q34 0 30-30Q4-28 0 6Z'],
    ['#8ede4e', 'M0 8Q-22-24 0-52Q22-24 0 8Z'],
    [pot, 'M-20 4H20L14 34Q0 40-14 34Z'],
    ['#fff0c4', 'M-23-1H23V10H-23Z'],
  ]);
  g.restore();
}

/** Thẻ 3: phòng từ bừa bụi chuyển sang sáng gọn, cây nở hoa. */
export function ShineArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % 5200) / 5200;
    const clean = span(p, 0.14, 0.56) - span(p, 0.9, 1);
    g.save();
    g.translate(vw / 2 - 180, (vh - 300) / 2);
    drawShineRoom(g);
    drawRoomMood(g, '255,232,110', clean, time);
    MESS.forEach(([id, x0, y0, rot, x1, y1]) => {
      g.save();
      g.translate(x0 + (x1 - x0) * clean, y0 + (y1 - y0) * clean - Math.sin(clean * Math.PI) * 30);
      g.rotate(rot * (1 - clean));
      g.drawImage(sprite(id), -31, -31, 62, 62);
      g.restore();
    });
    const bloom = 0.45 + clean * 0.55;
    g.drawImage(sprite('plants-2'), 52 - 48 * bloom, 222 - 90 * bloom, 96 * bloom, 96 * bloom);
    drawMascot(g, 'duck', clean > 0.8 ? 'cheer' : 'idle', 306, 180, 88, time);
    drawMotes(g, '255,232,150', time, 14);
    g.restore();
    canopy(g, 0, 0, vw, 18, '#f5a67e');
  };
  return <Art active={active} still={5200 * 0.7} draw={draw} />;
}
