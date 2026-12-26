// Bối cảnh isometric xiên cho 9 tầng + lớp bụi/bừa tan dần khi dọn.
import type { ThemeId } from '../game/types';
import { drawShapes, INK, type Shape } from './spriteAtlas';

interface Theme {
  wall: [string, string];
  floor: [string, string];
  trim: string;
  glow: string;
  night: boolean;
}

export const THEMES: Record<ThemeId, Theme> = {
  bakery: { wall: ['#ffe9b8', '#fbdc9c'], floor: ['#e2ab6c', '#d79c5d'], trim: '#c4743f', glow: '255,222,130', night: false },
  grocery: { wall: ['#fbf0d0', '#f1ddac'], floor: ['#d9b27c', '#cda069'], trim: '#6f9c74', glow: '255,230,150', night: false },
  attic: { wall: ['#f3dfbd', '#e4c696'], floor: ['#b98456', '#ab774b'], trim: '#8a5a36', glow: '255,210,130', night: false },
  drinkbar: { wall: ['#2c4260', '#3a5478'], floor: ['#8a6a5a', '#7d5e50'], trim: '#f4a24d', glow: '244,162,77', night: true },
  snacks: { wall: ['#33405f', '#4a4a70'], floor: ['#96705a', '#86624e'], trim: '#c2503f', glow: '244,162,77', night: true },
  rooftop: { wall: ['#18294a', '#2c4260'], floor: ['#6d6a7c', '#62606f'], trim: '#f4a24d', glow: '255,205,120', night: true },
  beach: { wall: ['#bfe0d8', '#9fd0c6'], floor: ['#e7c99a', '#dbb985'], trim: '#d9734a', glow: '255,240,180', night: false },
  workshop: { wall: ['#a9cbb8', '#8db7a2'], floor: ['#c08a5e', '#b27c51'], trim: '#a95a3a', glow: '255,226,160', night: false },
  keepsake: { wall: ['#cfe0cc', '#afc9b2'], floor: ['#c97f5b', '#bb714f'], trim: '#4f7d68', glow: '255,214,150', night: false },
};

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
  const th = THEMES[id];
  const R = ROOM_RECT;
  const wall = g.createLinearGradient(0, -60, 0, WALL_H);
  wall.addColorStop(0, th.wall[0]);
  wall.addColorStop(1, th.wall[1]);
  g.fillStyle = wall;
  g.fillRect(R.x, R.y, R.w, WALL_H - R.y);
  // sọc giấy dán tường
  g.fillStyle = 'rgba(255,248,234,0.10)';
  for (let x = R.x; x < R.x + R.w; x += 44) g.fillRect(x, R.y, 20, WALL_H - R.y);

  g.fillStyle = th.floor[0];
  g.fillRect(R.x, WALL_H, R.w, R.y + R.h - WALL_H);
  // gạch hình thoi nghiêng 2:1 (isometric)
  g.save();
  g.beginPath();
  g.rect(R.x, WALL_H, R.w, R.y + R.h - WALL_H);
  g.clip();
  const tw = 80;
  const th2 = 40;
  g.fillStyle = th.floor[1];
  for (let row = 0, y = WALL_H; y < R.y + R.h; row++, y += th2 / 2) {
    for (let x = R.x + (row % 2 ? tw / 2 : 0); x < R.x + R.w; x += tw) {
      if (Math.floor((x - R.x) / tw) % 2 !== row % 2) continue;
      g.beginPath();
      g.moveTo(x, y - th2 / 2);
      g.lineTo(x + tw / 2, y);
      g.lineTo(x, y + th2 / 2);
      g.lineTo(x - tw / 2, y);
      g.closePath();
      g.fill();
    }
  }
  g.restore();
  // len chân tường
  g.fillStyle = th.trim;
  g.fillRect(R.x, WALL_H - 9, R.w, 12);
  g.fillStyle = INK;
  g.fillRect(R.x, WALL_H + 3, R.w, 2.5);
  g.fillStyle = 'rgba(89,56,34,0.16)';
  g.fillRect(R.x, WALL_H + 5.5, R.w, 9);

  drawShapes(g, PROPS[id], false);

  // thảm giữa phòng, nghiêng theo phối cảnh
  g.fillStyle = 'rgba(251,244,228,0.34)';
  g.strokeStyle = 'rgba(89,56,34,0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(50, 190);
  g.lineTo(340, 176);
  g.lineTo(312, 372);
  g.lineTo(20, 386);
  g.closePath();
  g.fill();
  g.stroke();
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
    g.fillStyle = `rgba(${th.glow},${(0.05 + clean * 0.22) * pulse})`;
    for (const x of [-10, 110, 250]) {
      g.beginPath();
      g.moveTo(x, -60);
      g.lineTo(x + 46, -60);
      g.lineTo(x + 190, 520);
      g.lineTo(x + 80, 520);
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

  if (dirt > 0.01) {
    g.fillStyle = `rgba(92,82,74,${0.2 * dirt})`;
    g.fillRect(ROOM_RECT.x, ROOM_RECT.y, ROOM_RECT.w, ROOM_RECT.h);
    // mạng nhện góc
    g.strokeStyle = `rgba(255,250,240,${0.6 * dirt})`;
    g.lineWidth = 1.2;
    for (const [cx, dir] of [[0, 1], [360, -1]]) {
      for (let k = 0; k <= 4; k++) {
        g.beginPath();
        g.moveTo(cx, 0);
        g.lineTo(cx + dir * 56 * Math.cos((k * Math.PI) / 8), 56 * Math.sin((k * Math.PI) / 8));
        g.stroke();
      }
      for (const rad of [18, 34, 50]) {
        g.beginPath();
        g.arc(cx, 0, rad, dir > 0 ? 0 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI);
        g.stroke();
      }
    }
    // cuộn bụi rối và giấy vụn, biến mất dần từng cái
    const visible = Math.ceil(18 * dirt);
    for (let i = 0; i < visible; i++) {
      const x = (i * 137) % 344 + 8;
      const y = 180 + ((i * 89) % 280);
      g.globalAlpha = 0.55 * Math.min(1, dirt * 2);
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
