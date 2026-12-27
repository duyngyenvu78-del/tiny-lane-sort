// Mặt sàn phòng mở cho 9 tầng, ửng sáng dần khi dọn.
import type { ThemeId } from '../game/types';
import { drawShapes } from './spriteAtlas';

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

const BUILDING: Record<ThemeId, number> = { bakery: 0, grocery: 0, attic: 0, drinkbar: 1, snacks: 1, rooftop: 1, beach: 2, workshop: 2, keepsake: 2 };

/** sàn và thảm của ba tòa: tương phản thấp để đồ là tâm điểm */
const ROOMS = [
  { floor: ['#fbe0b4', '#f8d9a8'], seam: 'rgba(150,95,45,0.1)', rug: ['#fff3da', '#dce8c4'], light: '255,252,220' },
  { floor: ['#736592', '#6c5e8a'], seam: 'rgba(40,24,60,0.16)', rug: ['#b79aa6', '#a2859c'], light: '255,200,110' },
  { floor: ['#d8ede2', '#d0e8dc'], seam: 'rgba(60,110,95,0.1)', rug: ['#f7ecd2', '#e6efe6'], light: '235,255,250' },
];

/** Phần tĩnh: căn phòng nhìn từ trên xuống, sàn kín khung. Vẽ trong hệ toạ độ thế giới. */
export function drawRoomStatic(g: CanvasRenderingContext2D, id: ThemeId) {
  const house = BUILDING[id];
  const room = ROOMS[house];
  const R = ROOM_RECT;
  // ván gỗ mảnh, mối nối so le
  for (let row = 0, y = R.y; y < R.y + R.h; row++, y += 30) {
    g.fillStyle = room.floor[row % 2];
    g.fillRect(R.x, y, R.w, 30);
    g.fillStyle = room.seam;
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
  g.fillStyle = room.rug[1];
  oval(166, 202);
  g.fill();
  g.fillStyle = room.rug[0];
  oval(150, 184);
  g.fill();
  if (house === 2) {
    // thảm dệt sọc rất mờ
    g.save();
    oval(150, 184);
    g.clip();
    for (let y = 80, i = 0; y < 440; y += 34, i++) {
      g.fillStyle = ['rgba(255,150,130,0.12)', 'rgba(80,190,220,0.12)'][i % 2];
      g.fillRect(20, y, 320, 14);
    }
    g.restore();
  }
  // nắng xiên (quán đêm: quầng đèn lồng)
  if (house === 1) {
    for (const [x, y] of [[40, -10], [320, -10]]) {
      const grd = g.createRadialGradient(x, y, 6, x, y, 210);
      grd.addColorStop(0, `rgba(${room.light},0.34)`);
      grd.addColorStop(1, `rgba(${room.light},0)`);
      g.fillStyle = grd;
      g.fillRect(x - 210, y - 210, 420, 420);
    }
  } else {
    g.fillStyle = `rgba(${room.light},0.3)`;
    for (const [x, w] of [[-40, 62], [58, 26]]) {
      g.beginPath();
      g.moveTo(x, -140);
      g.lineTo(x + w, -140);
      g.lineTo(x + w + 190, 250);
      g.lineTo(x + 190, 250);
      g.closePath();
      g.fill();
    }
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
  ], false);
  g.restore();
}

/** Phần động: phòng càng gọn càng ửng nắng và lấp lánh. */
export function drawRoomMood(g: CanvasRenderingContext2D, id: ThemeId, clean: number, time: number) {
  const th = THEMES[id];
  g.save();
  const pulse = 0.9 + Math.sin(time / 900) * 0.1;
  const glow = g.createRadialGradient(180, 200, 20, 180, 200, 320);
  glow.addColorStop(0, `rgba(${th.glow},${clean * 0.22 * pulse})`);
  glow.addColorStop(1, `rgba(${th.glow},0)`);
  g.fillStyle = glow;
  g.fillRect(ROOM_RECT.x, ROOM_RECT.y, ROOM_RECT.w, ROOM_RECT.h);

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
