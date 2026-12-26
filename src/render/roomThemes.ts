// Bối cảnh isometric xiên cho 9 tầng + lớp bụi/bừa tan dần khi dọn.
import type { ThemeId } from '../game/types';
import { ZONES } from '../game/roomZones';
import { drawShapes, INK } from './spriteAtlas';

interface Theme {
  wall: [string, string];
  floor: [string, string];
  floorStyle: 'checker' | 'plank';
  trim: string;
  valance: [string, string];
  rug: [string, string];
  glow: string;
  night: boolean;
}

export const THEMES: Record<ThemeId, Theme> = {
  bakery: { wall: ['#ffe680', '#ffd257'], floor: ['#ffd9a0', '#ffc77a'], floorStyle: 'checker', trim: '#ff8a3c', valance: ['#ff7a2f', '#fff3d6'], rug: ['#fff0c4', '#ffab6b'], glow: '255,214,90', night: false },
  grocery: { wall: ['#c9f2a8', '#a9e58a'], floor: ['#ffd18a', '#f7bd6e'], floorStyle: 'plank', trim: '#2fae5b', valance: ['#44c767', '#f4ffe9'], rug: ['#fffbe0', '#8ede4e'], glow: '255,232,110', night: false },
  attic: { wall: ['#ffd9b0', '#ffc08a'], floor: ['#e59a58', '#d68a4a'], floorStyle: 'plank', trim: '#b86a35', valance: ['#ff5b6e', '#ffe9d6'], rug: ['#ffe4c2', '#ff8a7a'], glow: '255,196,90', night: false },
  drinkbar: { wall: ['#3b3fa8', '#5b54c9'], floor: ['#8d6bd1', '#7c5cc0'], floorStyle: 'checker', trim: '#ffb03a', valance: ['#ffb03a', '#ff7a2f'], rug: ['#c9b6ff', '#6a4fc0'], glow: '255,176,58', night: true },
  snacks: { wall: ['#46368f', '#6a4aa8'], floor: ['#c0704f', '#ad6043'], floorStyle: 'plank', trim: '#ff5b6e', valance: ['#ff5b6e', '#ffd25a'], rug: ['#ffcf9a', '#d85a6a'], glow: '255,170,70', night: true },
  rooftop: { wall: ['#1d2670', '#3b47a8'], floor: ['#6f74b8', '#6166a8'], floorStyle: 'checker', trim: '#ffc83d', valance: ['#7b6dff', '#b3a9ff'], rug: ['#b9c0f2', '#565ca8'], glow: '255,214,120', night: true },
  beach: { wall: ['#8fe6ff', '#5fd2f2'], floor: ['#ffe2a6', '#f8d288'], floorStyle: 'plank', trim: '#ff7a2f', valance: ['#3ec6f5', '#ffffff'], rug: ['#fff7da', '#3ec6f5'], glow: '255,244,160', night: false },
  workshop: { wall: ['#8ff0d2', '#63dcb8'], floor: ['#f0a868', '#e09656'], floorStyle: 'plank', trim: '#d8622c', valance: ['#ffc83d', '#fff6d8'], rug: ['#e6fff6', '#22c3b6'], glow: '255,222,130', night: false },
  keepsake: { wall: ['#b8f3e0', '#8fe3c8'], floor: ['#ff9f78', '#f28a62'], floorStyle: 'checker', trim: '#1fa58a', valance: ['#22c3b6', '#eafff8'], rug: ['#fff1e0', '#3fcfa8'], glow: '255,210,130', night: false },
};

/** vùng thế giới được vẽ (rộng hơn 360×470 để lấp hết canvas khi màn hình dài/rộng) */
export const ROOM_RECT = { x: -180, y: -140, w: 720, h: 760 };
const WALL_H = 156;

/** mỗi tòa một kiểu gỗ cho đồ nội thất */
const WOOD = [
  { top: '#f6c584', face: '#d9904e', edge: '#9c6234', leg: '#b8763f' },
  { top: '#e0a06a', face: '#a8623c', edge: '#6b3b22', leg: '#86492b' },
  { top: '#f3d3a0', face: '#c99a62', edge: '#8a6a45', leg: '#a67f52' },
];
const BUILDING: Record<ThemeId, number> = { bakery: 0, grocery: 0, attic: 0, drinkbar: 1, snacks: 1, rooftop: 1, beach: 2, workshop: 2, keepsake: 2 };

function slab(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, stroke: string, r = 5) {
  g.fillStyle = fill;
  g.strokeStyle = stroke;
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
  g.fill();
  g.stroke();
}

/** kệ, quầy, bàn, giỏ và thảm đúng theo ZONES: đồ luôn đứng trên một mặt đỡ */
function furniture(g: CanvasRenderingContext2D, id: ThemeId, rug: [string, string]) {
  const house = BUILDING[id];
  const wood = WOOD[house];
  for (const z of ZONES) {
    const x = z.x + 3;
    const w = z.w - 6;
    const y = z.surface;
    if (z.id === 'rug') {
      g.fillStyle = rug[0];
      g.strokeStyle = rug[1];
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect ? g.roundRect(x, y - 30, w, 50, 24) : g.rect(x, y - 30, w, 50);
      g.fill();
      g.stroke();
      continue;
    }
    // bóng dưới mặt đỡ
    g.fillStyle = 'rgba(73,40,24,0.12)';
    g.fillRect(x + 6, y + 14, w - 12, 8);
    if (z.id === 'shelf') {
      // ke đỡ (tòa biển: dây thừng)
      for (const bx of [x + 26, x + w - 36]) {
        g.fillStyle = house === 2 ? '#d9b98a' : wood.leg;
        g.beginPath();
        g.moveTo(bx, y + 12);
        g.lineTo(bx + 10, y + 12);
        g.lineTo(bx + 5, y + 30);
        g.fill();
      }
    } else if (z.id === 'counter') {
      // thân quầy sọc dọc thưa
      slab(g, x + 10, y + 10, w - 20, 22, wood.face, wood.edge);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      for (let k = x + 22; k < x + w - 24; k += 28) g.fillRect(k, y + 14, 12, 15);
    } else {
      for (const lx of [x + 10, x + w - 18]) slab(g, lx, y + 8, 8, 28, wood.leg, wood.edge, 2);
    }
    // mặt trên (nhìn chếch) và cạnh trước
    slab(g, x, y - 9, w, 14, z.id === 'basket' ? '#efc276' : wood.top, wood.edge);
    slab(g, x, y + 3, w, 10, z.id === 'basket' ? '#cf9445' : wood.face, wood.edge, 3);
    if (z.id === 'basket') {
      g.strokeStyle = 'rgba(122,75,30,0.45)';
      g.lineWidth = 1.4;
      for (let k = x + 9; k < x + w - 6; k += 10) {
        g.beginPath();
        g.moveTo(k, y + 4);
        g.lineTo(k + 5, y + 12);
        g.stroke();
      }
    }
  }
}

/** pha nhẹ về phía kem để tường, sàn không tranh mắt với đồ */
function soft(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number, to: number) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  return `#${f(n >> 16, 255)}${f((n >> 8) & 255, 246)}${f(n & 255, 223)}`;
}

/** Phần tĩnh: tường, sàn lát xiên, đạo cụ. Vẽ trong hệ toạ độ thế giới. */
export function drawRoomStatic(g: CanvasRenderingContext2D, id: ThemeId) {
  const raw = THEMES[id];
  const k = raw.night ? 0.24 : 0.3;
  const th: Theme = { ...raw, wall: [soft(raw.wall[0], k), soft(raw.wall[1], k)], floor: [soft(raw.floor[0], k), soft(raw.floor[1], k)] };
  const R = ROOM_RECT;
  const wall = g.createLinearGradient(0, -60, 0, WALL_H);
  wall.addColorStop(0, th.wall[0]);
  wall.addColorStop(1, th.wall[1]);
  g.fillStyle = wall;
  g.fillRect(R.x, R.y, R.w, WALL_H - R.y);

  floor(g, th);
  // len chân tường
  g.fillStyle = th.trim;
  g.fillRect(R.x, WALL_H - 6, R.w, 9);
  g.fillStyle = 'rgba(73,40,24,0.12)';
  g.fillRect(R.x, WALL_H + 3, R.w, 7);

  valance(g, th);
  furniture(g, id, th.rug);
  plant(g, -34, 168, 1.25, '#ff7a2f');
  plant(g, 396, 170, 1.15, '#3ec6f5');
}

function floor(g: CanvasRenderingContext2D, th: Theme) {
  const R = ROOM_RECT;
  const bottom = R.y + R.h;
  g.save();
  g.beginPath();
  g.rect(R.x, WALL_H, R.w, bottom - WALL_H);
  g.clip();
  g.fillStyle = th.floor[0];
  g.fillRect(R.x, WALL_H, R.w, bottom - WALL_H);
  g.fillStyle = th.floor[1];
  if (th.floorStyle === 'checker') {
    // ô cờ thoi 2:1
    for (let row = 0, y = WALL_H; y < bottom + 24; row++, y += 24) {
      for (let x = R.x + (row % 2 ? 48 : 0); x < R.x + R.w + 96; x += 96) {
        g.beginPath();
        g.moveTo(x, y - 24);
        g.lineTo(x + 48, y);
        g.lineTo(x, y + 24);
        g.lineTo(x - 48, y);
        g.fill();
      }
    }
  } else {
    // ván gỗ sáng, mối nối so le
    for (let row = 0, y = WALL_H; y < bottom; row++, y += 38) {
      g.fillStyle = th.floor[row % 2];
      g.fillRect(R.x, y, R.w, 38);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(R.x, y + 3, R.w, 2.5);
      g.fillStyle = 'rgba(73,40,24,0.08)';
      g.fillRect(R.x, y + 36, R.w, 2);
      for (let x = R.x + ((row * 67) % 150); x < R.x + R.w; x += 150) g.fillRect(x, y, 2.5, 38);
    }
  }
  g.restore();
}

/** rèm mái lượn sóng hai màu */
function valance(g: CanvasRenderingContext2D, th: Theme) {
  const R = ROOM_RECT;
  g.lineWidth = 3;
  g.strokeStyle = INK;
  for (let i = 0, x = R.x; x < R.x + R.w; i++, x += 40) {
    g.fillStyle = th.valance[i % 2];
    g.beginPath();
    g.moveTo(x, -52);
    g.lineTo(x + 40, -52);
    g.lineTo(x + 40, -14);
    g.arc(x + 20, -14, 20, 0, Math.PI);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.fillStyle = th.trim;
  g.fillRect(R.x, -62, R.w, 14);
  g.strokeRect(R.x, -62, R.w, 14);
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
  ], false);
  g.restore();
}

const FLOWERS = [[-12, 236], [372, 240], [-14, 356], [374, 352], [100, 466], [262, 466]];

/** Phần động: nắng/đèn ấm dần, hoa nở, lấp lánh khi phòng gọn lại. */
export function drawRoomMood(g: CanvasRenderingContext2D, id: ThemeId, clean: number, time: number) {
  const th = THEMES[id];
  g.save();
  // tia nắng / quầng đèn
  g.globalCompositeOperation = th.night ? 'lighter' : 'source-over';
  const pulse = 0.9 + Math.sin(time / 900) * 0.1;
  if (th.night) {
    for (const [x, y] of [[100, 60], [260, 60], [180, 250]]) {
      const grd = g.createRadialGradient(x, y, 4, x, y, 150);
      grd.addColorStop(0, `rgba(${th.glow},${(0.06 + clean * 0.2) * pulse})`);
      grd.addColorStop(1, `rgba(${th.glow},0)`);
      g.fillStyle = grd;
      g.fillRect(x - 150, y - 150, 300, 300);
    }
  } else {
    for (const [i, x] of [-30, 96, 236].entries()) {
      const wide = i === 1 ? 70 : 44;
      g.fillStyle = `rgba(255,255,235,${(0.05 + clean * 0.2) * pulse})`;
      g.beginPath();
      g.moveTo(x, -60);
      g.lineTo(x + wide, -60);
      g.lineTo(x + wide + 170, 520);
      g.lineTo(x + 100, 520);
      g.closePath();
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';

  // hoa nở theo tiến độ
  FLOWERS.forEach(([x, y], i) => {
    const bloom = Math.max(0, Math.min(1, clean * FLOWERS.length - i));
    g.fillStyle = '#6f9c74';
    g.beginPath();
    g.ellipse(x - 6, y + 4, 8, 4, -0.5, 0, Math.PI * 2);
    g.ellipse(x + 6, y + 4, 8, 4, 0.5, 0, Math.PI * 2);
    g.fill();
    if (bloom <= 0) return;
    g.fillStyle = i % 2 ? '#f2b949' : '#d9734a';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + time / 4000;
      g.beginPath();
      g.arc(x + Math.cos(a) * 6 * bloom, y - 3 + Math.sin(a) * 6 * bloom, 4.5 * bloom, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#fff8ea';
    g.beginPath();
    g.arc(x, y - 3, 3 * bloom, 0, Math.PI * 2);
    g.fill();
  });

  if (th.night) {
    // dây đèn nhấp nháy
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = -20; x < 380; x += 100) {
      g.moveTo(x, 4);
      g.quadraticCurveTo(x + 50, 34, x + 100, 4);
    }
    g.stroke();
    for (let i = 0; i < 16; i++) {
      const x = -8 + i * 25;
      const u = ((x + 20) % 100) / 100;
      const y = 4 + 60 * u * (1 - u) + 6;
      const on = 0.55 + 0.45 * Math.sin(time / 300 + i * 1.7);
      g.fillStyle = `rgba(255,214,90,${on * 0.35})`;
      g.beginPath();
      g.arc(x, y, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ['#ffc83d', '#ff7a2f', '#3ec6f5', '#ff5b6e'][i % 4];
      g.beginPath();
      g.arc(x, y, 4.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  // lấp lánh càng sạch càng nhiều
  const sparkles = Math.floor(clean * 12);
  g.fillStyle = '#fff';
  for (let i = 0; i < sparkles; i++) {
    const x = (i * 131 + 30) % 340 + 8;
    const y = (i * 97 + 60) % 420 + 10;
    const k = Math.max(0, Math.sin(time / 420 + i * 2.3)) * 8;
    if (k < 0.6) continue;
    g.beginPath();
    g.moveTo(x, y - k);
    g.quadraticCurveTo(x, y, x + k, y);
    g.quadraticCurveTo(x, y, x, y + k);
    g.quadraticCurveTo(x, y, x - k, y);
    g.quadraticCurveTo(x, y, x, y - k);
    g.fill();
  }

  g.restore();
}

/** bụi nắng / đom đóm trôi */
export function drawMotes(g: CanvasRenderingContext2D, id: ThemeId, time: number, count: number) {
  const th = THEMES[id];
  for (let i = 0; i < count; i++) {
    const x = ((i * 97 + time * 0.006 * (1 + (i % 3))) % 380) - 10;
    const y = ((i * 61) % 440) + Math.sin(time / 1300 + i) * 14;
    g.fillStyle = `rgba(${th.glow},${0.35 + 0.3 * Math.sin(time / 700 + i * 2)})`;
    g.beginPath();
    g.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    g.fill();
  }
}
