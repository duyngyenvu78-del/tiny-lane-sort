// Bối cảnh isometric xiên cho 9 tầng + lớp bụi/bừa tan dần khi dọn.
import type { ThemeId } from '../game/types';
import { drawShapes, LINE, type Shape } from './spriteAtlas';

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

/** pha màu về phía kem để nền tương phản thấp, món đồ nổi lên */
function soft(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number, to: number) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  return `#${f(n >> 16, 255)}${f((n >> 8) & 255, 249)}${f(n & 255, 238)}`;
}

/** vùng thế giới được vẽ (rộng hơn 360×470 để lấp hết canvas khi màn hình dài/rộng) */
export const ROOM_RECT = { x: -180, y: -140, w: 720, h: 760 };
const WALL_H = 156;

const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const circ = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** kệ gỗ isometric: mặt trên sáng, cạnh trước tối */
function shelf(x: number, y: number, w: number): Shape[] {
  return [['#c98f5c', `M${x} ${y}l10 -9h${w}l-10 9Z`], ['#8a5a36', box(x, y, w, 7)], ['#6e472b', `M${x + w} ${y}l10 -9v7l-10 9Z`]];
}

function jar(x: number, y: number, color: string, h = 24): Shape[] {
  return [[color, `M${x} ${y - h}q10 -5 20 0v${h}q-10 4 -20 0Z`], ['#8a5a36', box(x + 3, y - h - 8, 14, 6)], ['#fff8ea', box(x + 4, y - h * 0.65, 12, 9)]];
}

function lantern(x: number, y: number, color = '#f4a24d'): Shape[] {
  return [['#593822', `M${x} 0V${y - 16}`, 2], [color, `M${x - 15} ${y}q0-16 15-16t15 16q0 16-15 16t-15-16Z`], ['#6e472b', box(x - 8, y - 19, 16, 5)], ['#6e472b', box(x - 8, y + 14, 16, 5)]];
}

const PROPS: Record<ThemeId, Shape[]> = {
  bakery: [
    ...shelf(122, 70, 110), ['#e9a85c', 'M130 70q4-24 30-20q14 4 10 20Z'], ['#d9844a', 'M176 70q2-18 22-16q18 4 14 16Z'], ['#f6dfae', circ(222, 60, 10)],
    ['#b85c3e', 'M126 156v-42q0-30 48-30t48 30v42Z'], ['#4a2c1d', 'M144 156v-32q0-16 30-16t30 16v32Z'], ['#f2b949', 'M158 152q-6-20 14-30q-2 14 10 18q8 6 2 12Z'],
    ['#fff8ea', 'M-20 20q30 26 60 0q30 26 60 0q30 26 60 0q30 26 60 0q30 26 60 0q30 26 60 0q30 26 60 0V-6H-20Z'], ['#d9734a', box(-20, -20, 420, 18)],
  ],
  grocery: [
    ...shelf(112, 62, 136), ...jar(122, 62, '#e27d60'), ...jar(150, 62, '#f2b949', 30), ...jar(178, 62, '#8fbb62'), ...jar(208, 62, '#86b6c9', 28),
    ...shelf(112, 122, 136), ...jar(130, 122, '#8a6a9c', 28), ...jar(164, 122, '#d9734a'), ['#c98f5c', box(196, 96, 40, 26)], ['#6f9c74', 'M200 96q8-18 16 0q8-18 16 0Z'],
    ['#6f9c74', 'M-10 10h400l-10 22q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0q-20 10-40 0Z'],
  ],
  attic: [
    ['#8a5a36', 'M-60 -10L180 -60L420 -10V14L180 -34L-60 14Z'], ['#8a5a36', box(96, -20, 12, 176)], ['#8a5a36', box(254, -20, 12, 176)],
    ...shelf(118, 58, 122), ...([['#c2503f', 122], ['#4f9a94', 134], ['#f2b949', 146], ['#8a6a9c', 160], ['#6f9c74', 172]] as const).map(([col, x]) => [col, box(x, 30, 11, 28)] as Shape), ['#d9734a', 'M190 58l26-10l6 10Z'],
    ...shelf(118, 114, 122), ['#8a6a9c', 'M140 114q-4-28 20-28t20 28Z'], ['#8a6a9c', 'M180 96q18 0 8 14', 5], ['#fff8ea', box(198, 98, 18, 16)], ['#6f9c74', box(222, 92, 12, 22)],
  ],
  drinkbar: [
    ['#593822', 'M-60 8Q90 40 180 18Q270 40 420 8', 2.5], ...lantern(128, 48), ...lantern(180, 62, '#d9734a'), ...lantern(232, 48),
    ['#8a5a36', box(108, 104, 144, 52)], ['#c98f5c', 'M100 104l14-14h144l-14 14Z'], ...jar(124, 100, '#f2b949', 20), ...jar(152, 100, '#86b6c9', 26), ...jar(182, 100, '#e27d60', 18), ...jar(212, 100, '#8fbb62', 24),
    ['#f4a24d', 'M116 118h128 M116 134h128', 4],
  ],
  snacks: [
    ['#c2503f', 'M104 18h152v58l-19-10l-19 10l-19-10l-19 10l-19-10l-19 10l-19-10l-19 10Z'], ['#fbf4e4', circ(142, 42, 11)], ['#fbf4e4', circ(180, 42, 11)], ['#fbf4e4', circ(218, 42, 11)],
    ['#593822', box(104, 10, 152, 8)], ['#5a5560', 'M140 122h80v22q-40 14-80 0Z'], ['#8d8894', box(132, 114, 96, 10)], ['#fff8ea', 'M160 106q-12-14 0-26 M184 106q12-14 0-28 M204 108q-8-10 0-20', 4],
    ['#8a5a36', box(108, 144, 144, 12)], ...lantern(78, 30), ...lantern(282, 30),
  ],
  rooftop: [
    ['#ffe9a8', circ(222, 32, 20)], ['#18294a', circ(232, 26, 17)],
    ['#ffe9a8', 'M110 24l3 7l7 3l-7 3l-3 7l-3-7l-7-3l7-3Z M160 60l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2Z M250 80l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2Z M80 70l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2Z'],
    ['#22324f', 'M-60 156V104h50V80h40v30h44V92h36v64h60V100h46v24h30V86h44v30h60V96h70v60Z'], ['#f4a24d', 'M2 92h6 M16 92h6 M122 112h6 M140 128h6 M270 98h6 M352 108h6', 6],
    ['#8a5a36', 'M-60 128H420 M-60 150H420', 7], ['#8a5a36', 'M20 124v32 M100 124v32 M180 124v32 M260 124v32 M340 124v32', 6],
  ],
  beach: [
    ['#fff8ea', circ(180, 62, 40)], ['#6fb6c9', circ(180, 62, 30)], ['#e8f4f1', 'M152 70q14-10 28 0t28 0', 5], ['#f2b949', circ(192, 48, 8)],
    ['#c2503f', circ(116, 60, 24)], ['#fff8ea', circ(116, 60, 11)], ['#fff8ea', 'M116 36v13 M116 71v13 M92 60h13 M127 60h13', 6],
    ['#d9734a', 'M232 24q24 0 26 24l-4 70h-28l-8-70q0-24 14-24Z'], ['#fbf4e4', 'M236 30v82', 6],
    ['#c98f5c', box(130, 126, 100, 30)], ['#8a5a36', 'M130 140h100 M164 126v30 M196 126v30', 3],
  ],
  workshop: [
    ['#d7b07c', box(112, 14, 136, 92)], ['#8a5a36', 'M124 26h1 M148 26h1 M172 26h1 M196 26h1 M220 26h1 M236 26h1 M124 92h1 M180 92h1 M236 92h1', 5],
    ['#8d8894', 'M132 34h26v12h-8v42h-10V46h-8Z'], ['#c98f5c', 'M170 36h30l-4 40h-22Z'], ['#d9734a', circ(222, 52, 15)], ['#fbf4e4', circ(222, 52, 6)], ['#4f9a94', 'M216 74v26 M230 70v30', 6],
    ['#8a5a36', box(104, 126, 152, 12)], ['#6e472b', 'M116 138v18 M244 138v18', 9], ['#f2b949', box(130, 112, 30, 14)], ['#86b6c9', box(170, 104, 18, 22)],
  ],
  keepsake: [
    ['#a86f43', box(118, 24, 38, 46)], ['#fbf4e4', box(124, 30, 26, 34)], ['#d9734a', circ(137, 45, 8)],
    ['#a86f43', box(170, 14, 52, 40)], ['#bfe0d8', box(176, 20, 40, 28)], ['#6f9c74', 'M176 48l14-18l10 12l6-8l10 14Z'],
    ['#a86f43', circ(238, 62, 18)], ['#fbf4e4', circ(238, 62, 12)],
    ...shelf(112, 108, 136), ['#6f9c74', 'M128 92q-18-6-10-22q16 2 10 22q2-24 18-22q4 20-18 22Z'], ['#d9734a', 'M118 92h22l-4 16h-14Z'], ['#86b6c9', 'M172 108q-6-20 8-24h8q14 4 8 24Z'], ['#d9734a', 'M212 94h22l-4 14h-14Z'], ['#8fbb62', 'M223 94q-20-22 0-34q18 14 0 34Z'],
  ],
};

/** Phần tĩnh: tường, sàn lát xiên, đạo cụ. Vẽ trong hệ toạ độ thế giới. */
export function drawRoomStatic(g: CanvasRenderingContext2D, id: ThemeId) {
  const raw = THEMES[id];
  const k = raw.night ? 0.3 : 0.58;
  const pair = (c: [string, string], v = k): [string, string] => [soft(c[0], v), soft(c[1], v)];
  const th: Theme = { ...raw, wall: pair(raw.wall), floor: pair(raw.floor), trim: soft(raw.trim, 0.45), valance: pair(raw.valance, 0.4), rug: pair(raw.rug, 0.5) };
  const R = ROOM_RECT;
  const wall = g.createLinearGradient(0, -60, 0, WALL_H);
  wall.addColorStop(0, th.wall[0]);
  wall.addColorStop(1, th.wall[1]);
  g.fillStyle = wall;
  g.fillRect(R.x, R.y, R.w, WALL_H - R.y);
  // sọc giấy dán tường
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = R.x; x < R.x + R.w; x += 44) g.fillRect(x, R.y, 20, WALL_H - R.y);

  floor(g, th);
  // len chân tường
  g.fillStyle = th.trim;
  g.fillRect(R.x, WALL_H - 10, R.w, 14);
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.fillRect(R.x, WALL_H - 8, R.w, 3);
  g.fillStyle = 'rgba(70,45,25,0.08)';
  g.fillRect(R.x, WALL_H + 4, R.w, 7);

  drawShapes(g, PROPS[id].map(([c, ...rest]) => [soft(c.length === 7 ? c : '#c9a98c', k * 0.5), ...rest] as Shape), false);
  valance(g, th);
  rug(g, th);
  plant(g, -22, 168, 1.25, '#ff7a2f');
  plant(g, 384, 170, 1.15, '#3ec6f5');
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
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(R.x, y + 3, R.w, 2.5);
      g.fillStyle = 'rgba(112,78,52,0.08)';
      g.fillRect(R.x, y + 36, R.w, 2);
      for (let x = R.x + ((row * 67) % 150); x < R.x + R.w; x += 150) g.fillRect(x, y, 2.5, 38);
    }
  }
  g.restore();
}

/** rèm mái lượn sóng hai màu */
function valance(g: CanvasRenderingContext2D, th: Theme) {
  const R = ROOM_RECT;
  g.lineWidth = 1.2;
  g.strokeStyle = 'rgba(112,78,52,0.22)';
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

/** thảm tròn viền chấm */
function rug(g: CanvasRenderingContext2D, th: Theme) {
  const disc = (rx: number, ry: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(180, 284, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  g.save();
  g.globalAlpha = 0.45;
  disc(162, 112, th.rug[1]);
  disc(146, 98, th.rug[0]);
  disc(96, 62, th.rug[1]);
  disc(82, 52, th.rug[0]);
  g.globalAlpha = 0.5;
  g.fillStyle = '#fff';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    g.beginPath();
    g.arc(180 + Math.cos(a) * 154, 284 + Math.sin(a) * 105, 3.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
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

const FLOWERS = [[22, 162], [338, 168], [14, 300], [346, 292], [150, 458], [214, 462]];

/** Phần động: nắng/đèn ấm dần, hoa nở, bụi & bóng rối tan dần. */
export function drawRoomMood(g: CanvasRenderingContext2D, id: ThemeId, clean: number, time: number) {
  const th = THEMES[id];
  const dirt = 1 - clean;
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
    g.strokeStyle = LINE;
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

  if (dirt > 0.01) {
    g.fillStyle = `rgba(120,100,90,${0.05 * dirt})`;
    g.fillRect(ROOM_RECT.x, ROOM_RECT.y, ROOM_RECT.w, ROOM_RECT.h);
    // cuộn bụi rối và giấy vụn, biến mất dần từng cái
    const visible = Math.ceil(7 * dirt);
    for (let i = 0; i < visible; i++) {
      const x = (i * 137) % 344 + 8;
      const y = 180 + ((i * 89) % 280);
      g.globalAlpha = 0.35 * Math.min(1, dirt * 2);
      if (i % 3 === 0) {
        g.fillStyle = '#efe6d2';
        g.beginPath();
        g.moveTo(x - 8, y - 3);
        g.lineTo(x + 6, y - 7);
        g.lineTo(x + 9, y + 5);
        g.lineTo(x - 4, y + 7);
        g.fill();
      } else {
        // cuộn bụi: vài đốm tròn mềm, mờ
        g.fillStyle = '#a2968a';
        g.globalAlpha *= 0.6;
        for (let p = 0; p < 5; p++) {
          g.beginPath();
          g.arc(x + (p - 2) * 5, y + Math.sin(p * 2.7 + i) * 3, 4 + ((p + i) % 3) * 2, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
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
