// Khay 7×8 kiểu 2.5D: nền khay và từng loại ô được dựng sẵn vào canvas phụ, mỗi khung hình chỉ ghép lại.
// Chỉ vẽ và nhận cử chỉ; mọi luật nằm ở game/mergeEngine.
import { parseItem, RULES, SHOPS } from '../game/mergeChains';
import { accepts, convNeed, genHeat } from '../game/mergeEngine';
import { COLS, ROWS, type BubbleCell, type Cell, type ConvCell, type GenCell, type ItemKey, type ShopState } from '../game/mergeTypes';
import type { BoardSkin } from '../game/types';
import { dprCap, lowPower } from './device';
import { itemIcon } from './itemArt';
import { drawShape, STYLES } from './particles';
import type { TapFxId } from '../game/shopCatalog';
import { assetRevision } from './spriteLoader';

export interface BoardView {
  state: ShopState;
  selected: number | null;
  /** ô cần nhấp nháy (gợi ý, bàn kín) và mốc hết nhấp nháy */
  flash: { cells: number[]; until: number };
  /** Giờ Cao Điểm: viền bàn phát sáng */
  rush: boolean;
  /** tòa 0..2 quyết định tông màu; `skin` là mặt bàn đã chọn */
  zone: number;
  skin: BoardSkin;
  /** ô mà đạo cụ đang cầm dùng được */
  targets: number[];
  /** hiệu ứng ghép đang trang bị (null = Nắng mai) */
  fx: TapFxId | null;
}

/** khung khay, mặt khay và hai sắc ô theo tòa: phố nắng, đêm đèn lồng, biển & nhà kính */
const ZONES = [
  { frame: ['#e9bd7c', '#c58f4f', '#9c6a34'], face: '#f1d9ac', tint: 'rgba(255,190,90,0)' },
  { frame: ['#d99a68', '#ad6c42', '#7f4a2b'], face: '#ebc591', tint: 'rgba(255,150,40,0.20)' },
  { frame: ['#8fd0c6', '#56a69e', '#35766f'], face: '#cdeae4', tint: 'rgba(80,200,200,0.22)' },
];
const SKINS: Record<Exclude<BoardSkin, 'oak'>, { frame: string[]; face: string }> = {
  terrazzo: { frame: ['#efe6d8', '#cdbfa9', '#9d8d75'], face: '#e9dfd0' },
  marble: { frame: ['#fbf4e6', '#e4d6bd', '#b29f7f'], face: '#f1e8d6' },
  walnut: { frame: ['#9a653f', '#74462a', '#4a2a18'], face: '#b9855a' },
  jade: { frame: ['#c4ece2', '#85cbbd', '#529c90'], face: '#d8f0ea' },
  bluepot: { frame: ['#f2f7ff', '#7fa6da', '#3f66a4'], face: '#dbe7f8' },
  royal: { frame: ['#ffe9a3', '#dcae4a', '#9b7222'], face: '#f7e7c4' },
};

export interface BoardEvents {
  onTap(cell: number): void;
  onDrop(from: number, to: number): void;
  /** thả món ra ngoài bàn (toạ độ client), ví dụ lên nút Kho */
  onDropOutside(from: number, x: number, y: number): void;
  onDragStart(from: number): void;
}

/** mặt đế và thành đế theo cấp: kem ngà, xanh ngọc, xanh trời, oải hương, san hô đào, hổ phách ánh kim */
export const TIERS: [string, string][] = [
  ['#fff1d2', '#d5b57c'],
  ['#d3f3e1', '#6fbd98'],
  ['#d2ebff', '#6faedf'],
  ['#e8ddff', '#9d88da'],
  ['#ffdac4', '#e28d66'],
  ['#ffe08a', '#c98d12'],
];
const FONT = "'Baloo 2', Nunito, system-ui, sans-serif";

const HIT_STOP = 40;

type Fx =
  | { kind: 'spawn'; cell: number; from: number; t: number }
  | { kind: 'pop' | 'shake' | 'tear'; cell: number; t: number };
const DUR = { spawn: 320, pop: 260, shake: 340, tear: 420 };

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  fx: TapFxId | null;
}

interface Drag {
  id: number;
  from: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  moving: boolean;
}

const round = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else {
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
};

const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

type G = CanvasRenderingContext2D;

/** khối đùn: thành đế tối ở dưới, mặt sáng từ trên-trái, mép trên có viền sáng */
function block(g: G, x: number, y: number, w: number, h: number, r: number, depth: number, face: string, side: string, shadow = true) {
  g.save();
  if (shadow) {
    g.shadowColor = 'rgba(78,44,18,0.34)';
    g.shadowBlur = depth * 2.2;
    g.shadowOffsetY = depth * 1.2;
  }
  round(g, x, y + depth, w, h - depth, r);
  g.fillStyle = side;
  g.fill();
  g.restore();
  round(g, x, y, w, h - depth, r);
  const grad = g.createLinearGradient(x, y, x + w * 0.5, y + h);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, face);
  grad.addColorStop(1, face);
  g.fillStyle = grad;
  g.fill();
  round(g, x + 0.75, y + 0.75, w - 1.5, h - depth - 1.5, r - 0.75);
  const rim = g.createLinearGradient(x, y, x, y + h - depth);
  rim.addColorStop(0, 'rgba(255,255,255,0.95)');
  rim.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  rim.addColorStop(1, 'rgba(255,255,255,0.3)');
  g.strokeStyle = rim;
  g.lineWidth = 1.5;
  g.stroke();
}

/** vệt phản quang cong ở góc trên-trái */
function shine(g: G, x: number, y: number, s: number, alpha = 0.85) {
  g.strokeStyle = `rgba(255,255,255,${alpha})`;
  g.lineWidth = Math.max(1.5, s * 0.045);
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x + s * 0.34, y + s * 0.34, s * 0.2, Math.PI * 1.05, Math.PI * 1.45);
  g.stroke();
  g.lineCap = 'butt';
}

/** hình món có bóng thể tích ngay dưới chân */
function icon(g: G, id: Parameters<typeof itemIcon>[0], x: number, y: number, size: number, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(70,38,16,0.35)';
  g.shadowBlur = size * 0.12;
  g.shadowOffsetY = size * 0.09;
  g.drawImage(itemIcon(id), x, y, size, size);
  g.restore();
}

function pips(g: G, s: number, level: number) {
  const r = s * 0.13;
  const cx = s - r - s * 0.1;
  const cy = s - r - s * 0.17;
  g.fillStyle = TIERS[level - 1][1];
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.font = `800 ${Math.round(r * 1.55)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(level), cx, cy + r * 0.08);
}

function itemTile(g: G, s: number, id: ItemKey) {
  const { level } = parseItem(id);
  const [face, side] = TIERS[level - 1];
  const pad = s * 0.05;
  block(g, pad, pad, s - pad * 2, s - pad * 2, s * 0.25, s * 0.085, face, side);
  if (level === 6) {
    g.save();
    round(g, pad, pad, s - pad * 2, s - pad * 2 - s * 0.085, s * 0.25);
    g.clip();
    const gold = g.createLinearGradient(0, 0, s, s);
    gold.addColorStop(0.3, 'rgba(255,255,255,0)');
    gold.addColorStop(0.45, 'rgba(255,255,255,0.75)');
    gold.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.fillStyle = gold;
    g.fillRect(0, 0, s, s);
    g.restore();
  }
  shine(g, pad, pad, s - pad * 2);
  icon(g, id, s * 0.11, s * 0.07, s * 0.78);
  pips(g, s, level);
}

/** túi giấy kraft gấp mép, nơ mềm, cửa sổ mờ hé món bên trong */
function paperTile(g: G, s: number, id: ItemKey) {
  const pad = s * 0.06;
  const w = s - pad * 2;
  block(g, pad, pad, w, w, s * 0.17, s * 0.085, '#c9955a', '#855628');
  // mép gấp
  g.fillStyle = '#ad7a42';
  g.beginPath();
  g.moveTo(pad + s * 0.04, pad);
  g.lineTo(pad + w - s * 0.04, pad);
  g.lineTo(pad + w - s * 0.02, pad + s * 0.19);
  for (let i = 5; i >= 0; i--) g.lineTo(pad + (w * i) / 6, pad + s * (i % 2 ? 0.14 : 0.19));
  g.closePath();
  g.fill();
  // cửa sổ
  const wx = s * 0.2;
  const wy = s * 0.28;
  round(g, wx, wy, s * 0.6, s * 0.52, s * 0.14);
  g.fillStyle = '#ffedca';
  g.fill();
  g.globalAlpha = 0.8;
  g.drawImage(itemIcon(id), s * 0.25, s * 0.29, s * 0.5, s * 0.5);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,236,200,0.12)';
  g.fill();
  g.strokeStyle = 'rgba(105,66,26,0.75)';
  g.lineWidth = 1.5;
  g.stroke();
  // nơ
  g.fillStyle = '#e0705c';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(s / 2, s * 0.2);
    g.quadraticCurveTo(s / 2 + side * s * 0.24, s * 0.06, s / 2 + side * s * 0.19, s * 0.25);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#c4533f';
  g.beginPath();
  g.arc(s / 2, s * 0.2, s * 0.045, 0, Math.PI * 2);
  g.fill();
}

/** thùng gỗ đóng thanh ngang, đinh đồng, vạch đếm số lần còn phải tác động */
function crateTile(g: G, s: number, id: ItemKey, hp: number) {
  const pad = s * 0.05;
  const w = s - pad * 2;
  block(g, pad, pad, w, w, s * 0.11, s * 0.1, '#c28a4f', '#7b4f2a');
  // lòng thùng hé thấy món
  round(g, s * 0.17, s * 0.17, s * 0.66, s * 0.6, s * 0.08);
  g.fillStyle = '#6d4526';
  g.fill();
  g.globalAlpha = 0.85;
  g.drawImage(itemIcon(id), s * 0.25, s * 0.22, s * 0.5, s * 0.5);
  g.globalAlpha = 1;
  const plank = (y: number, h: number) => {
    block(g, s * 0.08, y, s * 0.84, h, s * 0.04, s * 0.035, '#dca868', '#8d5c31', false);
    g.fillStyle = '#ffd97a';
    for (const x of [s * 0.16, s * 0.84]) {
      g.beginPath();
      g.arc(x, y + (h - s * 0.035) / 2, s * 0.028, 0, Math.PI * 2);
      g.fill();
    }
  };
  plank(s * 0.13, s * 0.17);
  if (hp > 1) plank(s * 0.4, s * 0.16);
  plank(s * 0.66, s * 0.18);
  for (let i = 0; i < hp; i++) {
    round(g, s / 2 - (hp * s * 0.16) / 2 + i * s * 0.16 + s * 0.015, s * 0.705, s * 0.13, s * 0.065, s * 0.03);
    g.fillStyle = '#fff3c4';
    g.fill();
  }
}

/** chụp kính vòm trên đế gỗ; còn 1 lớp thì đã nứt */
function glassTile(g: G, s: number, id: ItemKey, hp: number) {
  const pad = s * 0.05;
  block(g, pad, s * 0.62, s - pad * 2, s * 0.34, s * 0.15, s * 0.09, '#b98355', '#7d5332');
  icon(g, id, s * 0.22, s * 0.2, s * 0.56, 0.92);
  const dome = () => {
    g.beginPath();
    g.moveTo(s * 0.12, s * 0.74);
    g.lineTo(s * 0.12, s * 0.45);
    g.bezierCurveTo(s * 0.12, s * 0.02, s * 0.88, s * 0.02, s * 0.88, s * 0.45);
    g.lineTo(s * 0.88, s * 0.74);
    g.quadraticCurveTo(s * 0.5, s * 0.86, s * 0.12, s * 0.74);
    g.closePath();
  };
  dome();
  const glass = g.createLinearGradient(s * 0.1, s * 0.05, s * 0.9, s * 0.85);
  glass.addColorStop(0, 'rgba(235,250,255,0.72)');
  glass.addColorStop(0.35, 'rgba(190,228,244,0.26)');
  glass.addColorStop(1, 'rgba(140,196,222,0.5)');
  g.fillStyle = glass;
  g.fill();
  g.strokeStyle = 'rgba(92,160,190,0.9)';
  g.lineWidth = Math.max(1.2, s * 0.03);
  g.stroke();
  g.save();
  dome();
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = s * 0.075;
  g.beginPath();
  g.moveTo(s * 0.2, s * 0.5);
  g.lineTo(s * 0.46, s * 0.12);
  g.stroke();
  g.lineWidth = s * 0.03;
  g.beginPath();
  g.moveTo(s * 0.3, s * 0.56);
  g.lineTo(s * 0.52, s * 0.24);
  g.stroke();
  g.restore();
  g.fillStyle = '#e9b95c';
  g.beginPath();
  g.arc(s / 2, s * 0.11, s * 0.065, 0, Math.PI * 2);
  g.fill();
  if (hp > 1) return;
  const crack = (color: string, dx: number) => {
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, s * 0.022);
    g.beginPath();
    g.moveTo(s * 0.66 + dx, s * 0.14);
    for (const [x, y] of [[0.56, 0.32], [0.68, 0.42], [0.52, 0.55], [0.6, 0.74]]) g.lineTo(s * x + dx, s * y);
    g.moveTo(s * 0.56 + dx, s * 0.32);
    g.lineTo(s * 0.38 + dx, s * 0.4);
    g.moveTo(s * 0.68 + dx, s * 0.42);
    g.lineTo(s * 0.84 + dx, s * 0.5);
    g.stroke();
  };
  crack('rgba(40,95,125,0.85)', 0);
  crack('rgba(255,255,255,0.95)', 1.4);
}

/** Máy Chế Biến: lò men xanh có cửa sổ, chờ nạp thì mờ bóng món cần, đang chạy thì rực lửa */
function convTile(g: G, s: number, c: ConvCell) {
  const pad = s * 0.035;
  const w = s - pad * 2;
  const spent = !c.left && !c.batches;
  block(g, pad, pad, w, w, s * 0.2, s * 0.12, spent ? '#cfd3d8' : '#8fd8cf', spent ? '#8c929c' : '#3f8f89');
  // phễu nạp
  block(g, s * 0.3, s * 0.02, s * 0.4, s * 0.19, s * 0.06, s * 0.05, '#ffdd93', '#c88a2e', false);
  round(g, s * 0.17, s * 0.25, s * 0.66, s * 0.54, s * 0.16);
  const hole = g.createRadialGradient(s * 0.5, s * 0.6, s * 0.05, s * 0.5, s * 0.52, s * 0.42);
  hole.addColorStop(0, c.left ? '#ffd45e' : '#4a7773');
  hole.addColorStop(1, c.left ? '#e2632b' : '#264946');
  g.fillStyle = hole;
  g.fill();
  if (c.left) icon(g, `${SHOPS[c.home].main}-4`, s * 0.26, s * 0.27, s * 0.48);
  else if (!spent) icon(g, convNeed(c), s * 0.26, s * 0.27, s * 0.48, 0.55);
  g.strokeStyle = 'rgba(255,255,255,0.65)';
  g.lineWidth = s * 0.035;
  g.beginPath();
  g.moveTo(s * 0.24, s * 0.46);
  g.lineTo(s * 0.4, s * 0.31);
  g.stroke();
  const dots = c.left || c.batches;
  for (let i = 0; i < dots; i++) {
    g.fillStyle = c.left ? '#fff3c4' : '#ffc94d';
    g.beginPath();
    g.arc(s / 2 + (i - (dots - 1) / 2) * s * 0.13, s * 0.84, s * 0.04, 0, Math.PI * 2);
    g.fill();
  }
}

function genTile(g: G, s: number, id: `gen-${string}`, resting: boolean) {
  const pad = s * 0.025;
  const w = s - pad * 2;
  block(g, pad, pad, w, w, s * 0.27, s * 0.13, resting ? '#e4e2ea' : '#fff6dc', resting ? '#a7a3b6' : '#dc9b35');
  shine(g, pad, pad, w);
  icon(g, id as Parameters<typeof itemIcon>[0], s * 0.09, s * 0.04, s * 0.82, resting ? 0.45 : 1);
}

/** nút sét pha lê ở góc Máy Sinh */
function bolt(g: G, s: number) {
  const x = s * 0.8;
  const y = s * 0.19;
  const r = s * 0.17;
  const gem = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
  gem.addColorStop(0, '#fffbe0');
  gem.addColorStop(0.45, '#ffd23e');
  gem.addColorStop(1, '#f09a0c');
  g.fillStyle = gem;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.fillStyle = '#fff';
  g.fill(new Path2D('M3-12L-8 2h7L-3 12L8-2H1Z'));
  g.restore();
}

/** nhúm bột thừa */
function scrapTile(g: G, s: number) {
  g.fillStyle = 'rgba(78,44,18,0.22)';
  g.beginPath();
  g.ellipse(s * 0.5, s * 0.74, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  for (const [x, y, r, c] of [[0.34, 0.62, 0.17, '#e3c79a'], [0.64, 0.64, 0.15, '#d6b581'], [0.5, 0.5, 0.2, '#f0dab2'], [0.24, 0.73, 0.07, '#cfae78'], [0.78, 0.74, 0.06, '#e3c79a'], [0.52, 0.72, 0.1, '#e9d0a4']] as const) {
    const grad = g.createRadialGradient(s * (x - r * 0.4), s * (y - r * 0.4), 0, s * x, s * y, s * r);
    grad.addColorStop(0, '#fff6e0');
    grad.addColorStop(1, c);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(s * x, s * y, s * r, 0, Math.PI * 2);
    g.fill();
  }
}

/** khung khay, mặt khay và các ô lõm */
function paintTray(g: G, { skin, zone, ox, oy, cell, edge, cols, rows, dpr }: { skin: BoardSkin; zone: number; ox: number; oy: number; cell: number; edge: number; cols: number; rows: number; dpr: number }) {
  const look = skin === 'oak' ? ZONES[zone] : SKINS[skin];
  const [light, mid, dark] = look.frame;
  const e = edge;
  const bw = cell * cols;
  const bh = cell * rows;
  const x = ox - e;
  const y = oy - e;
  const r = cell * 0.36;
  // bóng đổ và thành khay
  g.save();
  g.shadowColor = 'rgba(70,40,15,0.38)';
  g.shadowBlur = 16 * dpr;
  g.shadowOffsetY = 8 * dpr;
  round(g, x, y + 6, bw + e * 2, bh + e * 2, r);
  g.fillStyle = dark;
  g.fill();
  g.restore();
  round(g, x, y, bw + e * 2, bh + e * 2, r);
  const rim = g.createLinearGradient(x, y, x + bw * 0.4, y + bh);
  rim.addColorStop(0, light);
  rim.addColorStop(1, mid);
  g.fillStyle = rim;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 1.5;
  round(g, x + 1, y + 1, bw + e * 2 - 2, bh + e * 2 - 2, r - 1);
  g.stroke();
  // mặt khay lõm xuống, có vân theo skin
  const ix = ox - 3;
  const iy = oy - 3;
  round(g, ix, iy, bw + 6, bh + 6, cell * 0.22);
  g.fillStyle = look.face;
  g.fill();
  g.save();
  g.clip();
  grain(g, skin, ix, iy, bw + 6, bh + 6);
  if (skin !== 'oak') {
    g.fillStyle = ZONES[zone].tint;
    g.fillRect(ix, iy, bw + 6, bh + 6);
  }
  const depth = g.createLinearGradient(0, iy, 0, iy + 12);
  depth.addColorStop(0, 'rgba(90,52,20,0.3)');
  depth.addColorStop(1, 'rgba(90,52,20,0)');
  g.fillStyle = depth;
  g.fillRect(ix, iy, bw + 6, 12);
  g.restore();
  const s = cell;
  for (let i = 0; i < cols * rows; i++) {
    const o = { x: ox + (i % cols) * cell, y: oy + Math.floor(i / cols) * cell };
    const wx = o.x + s * 0.055;
    const wy = o.y + s * 0.055;
    const ww = s * 0.89;
    round(g, wx, wy, ww, ww, s * 0.22);
    const tone = ((i % cols) + Math.floor(i / cols)) % 2;
    g.fillStyle = tone ? 'rgba(255,252,243,0.62)' : 'rgba(255,248,232,0.42)';
    g.fill();
    // lõm: bóng cạnh trên, viền sáng cạnh dưới
    const well = g.createLinearGradient(0, wy, 0, wy + ww);
    well.addColorStop(0, 'rgba(110,66,26,0.26)');
    well.addColorStop(0.2, 'rgba(110,66,26,0)');
    well.addColorStop(0.82, 'rgba(255,255,255,0)');
    well.addColorStop(1, 'rgba(255,255,255,0.9)');
    g.strokeStyle = well;
    g.lineWidth = 1.6;
    g.stroke();
  }
  if (skin === 'royal') {
  g.strokeStyle = '#fff3bd';
  g.lineWidth = 2;
  round(g, x + edge * 0.5, y + edge * 0.5, bw + edge, bh + edge, r * 0.8);
  g.stroke();
  }
}

function grain(g: G, skin: BoardSkin, x: number, y: number, w: number, h: number) {
  if (skin === 'oak') {
    g.strokeStyle = 'rgba(150,100,55,0.15)';
    g.lineWidth = 2;
    for (let k = 0; k < 16; k++) {
      const yy = y + ((k + 0.5) * h) / 16;
      g.beginPath();
      g.moveTo(x, yy);
      g.bezierCurveTo(x + w * 0.3, yy - 7 + (k % 3) * 5, x + w * 0.65, yy + 8 - (k % 4) * 4, x + w, yy);
      g.stroke();
    }
  } else if (skin === 'terrazzo') {
    const colors = ['#e0795a', '#7fbfae', '#8a7bff', '#d9a53a', '#8d8499'];
    for (let k = 0; k < 170; k++) {
      g.fillStyle = colors[k % colors.length];
      g.beginPath();
      g.ellipse(x + ((k * 97.3) % w), y + ((k * 61.7 + (k % 7) * 13) % h), 3 + (k % 4), 2 + (k % 3), k, 0, Math.PI * 2);
      g.fill();
    }
  } else if (skin === 'walnut') {
    g.strokeStyle = 'rgba(70,34,12,0.28)';
    g.lineWidth = 2.5;
    for (let k = 0; k < 14; k++) {
      const yy = y + ((k + 0.5) * h) / 14;
      g.beginPath();
      g.moveTo(x, yy);
      g.bezierCurveTo(x + w * 0.35, yy + 9 - (k % 4) * 5, x + w * 0.6, yy - 8 + (k % 3) * 6, x + w, yy + 2);
      g.stroke();
    }
  } else if (skin === 'jade') {
    g.strokeStyle = 'rgba(60,150,135,0.25)';
    g.lineWidth = 2;
    for (let yy = y + 12; yy < y + h; yy += 26) {
      g.beginPath();
      for (let xx = x; xx <= x + w; xx += 26) g.arc(xx + 13, yy, 13, Math.PI, 0);
      g.stroke();
    }
  } else if (skin === 'bluepot' || skin === 'royal') {
    // bông hoa men lam / hoa văn ánh kim lặp đều
    g.strokeStyle = skin === 'royal' ? 'rgba(178,128,30,0.45)' : 'rgba(54,96,166,0.35)';
    g.lineWidth = 1.6;
    for (let yy = y + 20, row = 0; yy < y + h; yy += 40, row++) {
      for (let xx = x + 20 + (row % 2) * 20; xx < x + w; xx += 40) {
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.ellipse(xx + Math.cos((k * Math.PI) / 2) * 7, yy + Math.sin((k * Math.PI) / 2) * 7, 7, 3.5, (k * Math.PI) / 2, 0, Math.PI * 2);
          g.stroke();
        }
      }
    }
  } else {
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = k % 2 ? 'rgba(120,130,170,0.35)' : 'rgba(205,160,90,0.3)';
      g.lineWidth = 1.5 + (k % 3);
      const sx = x + ((k * 131) % w);
      g.beginPath();
      g.moveTo(sx, y);
      g.bezierCurveTo(sx + 60, y + h * 0.3, sx - 80, y + h * 0.65, sx + 30, y + h);
      g.stroke();
    }
  }
}

/** ảnh xem trước một mặt bàn: khay 4×3 thu nhỏ có vài món */
export function skinThumb(canvas: HTMLCanvasElement, skin: BoardSkin) {
  const cell = 34;
  const edge = 8;
  const w = cell * 4 + edge * 2 + 8;
  const h = cell * 3 + edge * 2 + 14;
  const dpr = dprCap();
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);
  paintTray(g, { skin, zone: 0, ox: edge + 4, oy: edge + 3, cell, edge, cols: 4, rows: 3, dpr });
  (['bake-2', 'candy-1', 'bake-4'] as const).forEach((id, i) => g.drawImage(itemIcon(id), edge + 4 + i * cell * 1.2 + 3, edge + 3 + (i % 2) * cell + 3, cell - 6, cell - 6));
}

export class MergeBoard {
  private g: CanvasRenderingContext2D;
  private raf = 0;
  private fx: Fx[] = [];
  private sparks: Spark[] = [];
  private drag: Drag | null = null;
  /** đồng hồ hoạt ảnh: đứng lại trong lúc hit-stop */
  private clock = 0;
  private last = performance.now();
  private frozen = 0;
  private cell = 40;
  private ox = 0;
  private oy = 0;
  private edge = 12;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** ô và khay đã dựng sẵn; đổi cỡ, DPR hoặc ảnh sprite thì dựng lại */
  private sprites = new Map<string, HTMLCanvasElement>();
  private stamp = '';
  private tray: { key: string; canvas: HTMLCanvasElement } | null = null;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement, private view: () => BoardView, private events: BoardEvents) {
    this.g = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    this.layout();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.cancel);
  }

  private layout() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.edge = Math.max(10, Math.min(14, Math.round(w * 0.03)));
    this.cell = Math.max(1, Math.floor(Math.min((w - this.edge * 2) / COLS, (h - this.edge * 2 - 8) / ROWS)));
    this.ox = Math.round((w - this.cell * COLS) / 2);
    this.oy = Math.round((h - 6 - this.cell * ROWS) / 2);
  }

  private origin(i: number) {
    return { x: this.ox + (i % COLS) * this.cell, y: this.oy + Math.floor(i / COLS) * this.cell };
  }

  /** tâm ô theo toạ độ client, cho hiệu ứng bay và smoke test */
  spotOf(i: number) {
    const b = this.canvas.getBoundingClientRect();
    const o = this.origin(i);
    return { x: b.left + o.x + this.cell / 2, y: b.top + o.y + this.cell / 2, size: this.cell * 0.82 };
  }

  /** ô nằm dưới một toạ độ client (thả đạo cụ, kéo món từ kệ kho) */
  cellAtClient(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect();
    return this.cellAt(x - b.left, y - b.top);
  }

  /** khay gỗ dày, mặt khay và 56 ô lõm: chỉ vẽ lại khi đổi cỡ hoặc đổi mặt bàn */
  private surface(skin: BoardSkin, zone: number, w: number, h: number) {
    const key = `${w}x${h}@${this.dpr}:${this.cell}:${skin}:${zone}`;
    if (this.tray?.key === key) return this.tray.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * this.dpr);
    canvas.height = Math.round(h * this.dpr);
    const g = canvas.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    paintTray(g, { skin, zone, ox: this.ox, oy: this.oy, cell: this.cell, edge: this.edge, cols: COLS, rows: ROWS, dpr: this.dpr });
    this.tray = { key, canvas };
    return canvas;
  }

  /** ô đã dựng sẵn, chừa lề cho bóng đổ */
  private sprite(key: string, draw: (g: G, s: number) => void) {
    let c = this.sprites.get(key);
    if (c) return c;
    const s = this.cell;
    const m = s * 0.2;
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil((s + m * 2) * this.dpr);
    const g = c.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    g.translate(m, m);
    g.lineJoin = 'round';
    draw(g, s);
    this.sprites.set(key, c);
    return c;
  }

  private stampOn(key: string, x: number, y: number, size: number, draw: (g: G, s: number) => void) {
    const k = size / this.cell;
    const m = this.cell * 0.2 * k;
    this.g.drawImage(this.sprite(key, draw), x - m, y - m, size + m * 2, size + m * 2);
  }

  private cellAt(x: number, y: number): number | null {
    const c = Math.floor((x - this.ox) / this.cell);
    const r = Math.floor((y - this.oy) / this.cell);
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : null;
  }

  private local(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  private down = (e: PointerEvent) => {
    if (this.drag) return;
    e.preventDefault();
    const p = this.local(e);
    const at = this.cellAt(p.x, p.y);
    if (at === null) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.drag = { id: e.pointerId, from: at, x0: p.x, y0: p.y, x: p.x, y: p.y, moving: false };
  };

  private move = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    Object.assign(d, this.local(e));
    const c = this.view().state.board[d.from];
    if (!d.moving && c && c.t !== 'wrap' && c.t !== 'crate' && c.t !== 'glass' && Math.hypot(d.x - d.x0, d.y - d.y0) > 9) {
      d.moving = true;
      this.events.onDragStart(d.from);
    }
  };

  private up = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    const p = this.local(e);
    const at = this.cellAt(p.x, p.y);
    if (!d.moving) {
      if (at === d.from) this.events.onTap(at);
    } else if (at === null) this.events.onDropOutside(d.from, e.clientX, e.clientY);
    else this.events.onDrop(d.from, at);
  };

  private cancel = () => {
    this.drag = null;
  };

  // ---------- hiệu ứng ----------
  spawn(from: number, cell: number) {
    this.fx.push({ kind: 'spawn', from, cell, t: this.clock });
  }
  shake(cell: number) {
    this.fx.push({ kind: 'shake', cell, t: this.clock });
  }
  private burst(cell: number, n: number, colors: string[], power = 1) {
    if (this.still) return;
    const o = this.origin(cell);
    for (let i = 0; i < n * (lowPower() ? 0.6 : 1); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (40 + Math.random() * 90) * power;
      const fx = this.view().fx;
      if (fx) colors = STYLES[fx].colors;
      this.sparks.push({ fx, x: o.x + this.cell / 2, y: o.y + this.cell / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.35, color: colors[i % colors.length] });
    }
  }
  merged(cell: number, level: number, tore: boolean) {
    this.fx.push({ kind: 'pop', cell, t: this.clock });
    if (tore) this.fx.push({ kind: 'tear', cell, t: this.clock });
    if (level >= 4 && !this.still) this.frozen = HIT_STOP;
    this.burst(cell, level >= 4 ? 18 : tore ? 10 : 6, tore && level < 4 ? ['#c99b62'] : ['#ffffff', '#ffd23e', TIERS[level - 1][1]], level >= 4 ? 1.5 : 1);
  }
  /** thùng bung nắp, kính nứt/vỡ, bột được dọn */
  hit(cell: number, kind: 'crate' | 'glass' | 'scrap', open: boolean) {
    this.fx.push({ kind: open ? 'pop' : 'shake', cell, t: this.clock });
    this.burst(cell, open ? 14 : 6, kind === 'crate' ? ['#c28a4f', '#dca868', '#ffd97a'] : kind === 'glass' ? ['#ffffff', '#bfe6f5'] : ['#e3c79a', '#f0dab2']);
  }

  // ---------- vẽ ----------
  private content(c: Exclude<Cell, null>, x: number, y: number, s: number, time: number) {
    const g = this.g;
    switch (c.t) {
      case 'item':
        return this.stampOn(`i:${c.id}`, x, y, s, (g2, n) => itemTile(g2, n, c.id));
      case 'wrap':
        return this.stampOn(`p:${c.id}`, x, y, s, (g2, n) => paperTile(g2, n, c.id));
      case 'crate':
        return this.stampOn(`c:${c.id}:${c.hp}`, x, y, s, (g2, n) => crateTile(g2, n, c.id, c.hp));
      case 'glass':
        return this.stampOn(`g:${c.id}:${c.hp}`, x, y, s, (g2, n) => glassTile(g2, n, c.id, c.hp));
      case 'scrap':
        return this.stampOn('scrap', x, y, s, scrapTile);
      case 'bubble':
        return this.bubble(c, x, y, s, time);
      case 'conv': {
        // sẵn sàng nhận hoặc đang chạy: viền hổ phách nhún nhẹ
        const awake = c.left > 0 || c.batches > 0;
        const lift = awake && !this.still ? Math.max(0, Math.sin(time / 260)) * s * 0.035 : 0;
        if (awake) this.halo(x + s / 2, y + s / 2, s * 0.68, '255,178,40', this.still ? 0.6 : 0.45 + 0.3 * Math.sin(time / 260));
        return this.stampOn(`v:${c.home}:${c.left}:${c.batches}`, x, y - lift, s, (g2, n) => convTile(g2, n, c));
      }
      case 'gen':
        return this.gen(c, x, y, s, time, g);
    }
  }

  private gen(c: GenCell, x: number, y: number, s: number, time: number, g: G) {
    const now = Date.now();
    const resting = c.until > now;
    if (!resting) this.halo(x + s / 2, y + s / 2, s * 0.64, '255,196,45', this.still ? 0.35 : 0.3 + 0.18 * Math.sin(time / 340 + c.g.length));
    this.stampOn(`n:${c.g}:${resting}`, x, y, s, (g2, n) => genTile(g2, n, `gen-${c.g}`, resting));
    if (resting) {
      round(g, x + s * 0.17, y + s * 0.58, s * 0.66, s * 0.28, s * 0.14);
      g.fillStyle = 'rgba(70,60,100,0.92)';
      g.fill();
      g.fillStyle = '#fff';
      g.font = `800 ${Math.round(s * 0.22)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${Math.ceil((c.until - now) / 1000)}s`, x + s / 2, y + s * 0.73);
      return;
    }
    this.stampOn('bolt', x, y, s, bolt);
    const heat = genHeat(c, now);
    if (!heat) return;
    const part = Math.min(1, heat / RULES.heatRed);
    round(g, x + s * 0.14, y + s * 0.77, s * 0.72, s * 0.11, s * 0.055);
    g.fillStyle = 'rgba(80,45,20,0.4)';
    g.fill();
    round(g, x + s * 0.155, y + s * 0.785, s * 0.69 * part, s * 0.08, s * 0.04);
    g.fillStyle = part >= 1 ? '#ff4133' : part > 0.55 ? '#ffa02e' : '#5fd07a';
    g.fill();
  }

  private halo(cx: number, cy: number, r: number, rgb: string, alpha: number) {
    const g = this.g;
    const grad = g.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
    grad.addColorStop(0, `rgba(${rgb},${alpha})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  /** bản sao lấp lửng trong bong bóng, vòng mảnh đếm giờ bao quanh */
  private bubble(c: BubbleCell, x: number, y: number, s: number, time: number) {
    const g = this.g;
    const cx = x + s / 2;
    const cy = y + s / 2 + (this.still ? 0 : Math.sin(time / 420) * s * 0.045);
    const r = s * 0.43;
    const skin = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    skin.addColorStop(0, 'rgba(255,255,255,0.95)');
    skin.addColorStop(0.7, 'rgba(190,232,255,0.6)');
    skin.addColorStop(1, 'rgba(160,190,255,0.85)');
    g.fillStyle = skin;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.drawImage(itemIcon(c.id), cx - s * 0.29, cy - s * 0.29, s * 0.58, s * 0.58);
    g.lineWidth = Math.max(2, s * 0.055);
    g.strokeStyle = 'rgba(73,40,24,0.14)';
    g.stroke();
    g.strokeStyle = c.left < 10_000 ? '#ff6a4d' : '#6f8bff';
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, c.left / RULES.bubbleMs));
    g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(cx - r * 0.45, cy - r * 0.5, r * 0.17, r * 0.1, -0.7, 0, Math.PI * 2);
    g.fill();
  }

  private rim(i: number, color: string, width: number, fill?: string) {
    const g = this.g;
    const o = this.origin(i);
    const s = this.cell;
    round(g, o.x + s * 0.04, o.y + s * 0.025, s * 0.92, s * 0.92, s * 0.22);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    let dt = Math.min(50, now - this.last);
    this.last = now;
    if (this.frozen > 0) {
      this.frozen -= dt;
      dt = 0;
    }
    this.clock += dt;
    const t = this.clock;

    this.layout();
    const dpr = (this.dpr = dprCap());
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const s = this.cell;
    const { state, selected, flash, rush, zone, skin, targets } = this.view();
    const stamp = `${s}@${dpr}:${assetRevision()}`;
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.sprites.clear();
      this.tray = null;
    }

    g.drawImage(this.surface(skin, zone, w, h), 0, 0, w, h);
    if (rush) {
      g.save();
      g.shadowColor = '#ffb100';
      g.shadowBlur = (this.still ? 16 : 16 + 8 * Math.sin(now / 380)) * dpr;
      round(g, this.ox - this.edge, this.oy - this.edge, s * COLS + this.edge * 2, s * ROWS + this.edge * 2, s * 0.36);
      g.strokeStyle = '#ffc733';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    }
    this.fx = this.fx.filter((f) => t - f.t < DUR[f.kind]);
    const drag = this.drag?.moving ? this.drag : null;
    const active = drag ? drag.from : selected;

    // hào quang xanh ngọc dưới các ô ghép hoặc nạp được với món đang chọn
    const partners = active !== null && state.board[active] ? state.board.flatMap((_, i) => (i !== active && accepts(state, active, i) ? [i] : [])) : [];
    const pulse = this.still ? 0.75 : 0.6 + 0.3 * Math.sin(t / 190);
    for (const i of partners) {
      const o = this.origin(i);
      this.halo(o.x + s / 2, o.y + s / 2, s * 0.74, '16,190,165', pulse);
    }

    state.board.forEach((c, i) => {
      if (!c || (drag && drag.from === i)) return;
      const o = this.origin(i);
      let { x, y } = o;
      let k = 1;
      for (const f of this.fx) {
        if (f.cell !== i) continue;
        const p = Math.min(1, (t - f.t) / DUR[f.kind]);
        if (f.kind === 'spawn') {
          const a = this.origin(f.from);
          x = a.x + (o.x - a.x) * p;
          y = a.y + (o.y - a.y) * p - Math.sin(p * Math.PI) * s * 0.8;
          k = 0.5 + 0.5 * back(p);
        } else if (f.kind === 'pop') k = 0.6 + 0.4 * back(p);
        else if (f.kind === 'shake') x += Math.sin(p * Math.PI * 7) * s * 0.09 * (1 - p);
      }
      // đang chọn: nhấc bổng, bóng tách xa mặt khay
      if (i === selected && !drag && (c.t === 'item' || c.t === 'gen' || c.t === 'conv')) {
        this.halo(x + s / 2, y + s / 2, s * 0.8, '16,190,165', 0.85);
        g.fillStyle = 'rgba(70,38,14,0.24)';
        g.beginPath();
        g.ellipse(x + s / 2, y + s * 0.92, s * 0.38, s * 0.11, 0, 0, Math.PI * 2);
        g.fill();
        k *= 1.06;
        y -= s * 0.09;
      }
      this.content(c, x + (s * (1 - k)) / 2, y + (s * (1 - k)) / 2, s * k, t);
    });

    for (const i of partners) this.rim(i, `rgba(12,160,140,${pulse})`, 2.5);
    for (const i of targets) this.rim(i, '#1f9d55', s * 0.07, 'rgba(70,200,110,0.18)');
    if (flash.until > Date.now()) {
      const a = 0.5 + 0.5 * Math.sin(t / 120);
      for (const i of flash.cells) if (state.board[i]) this.rim(i, `rgba(255,120,30,${0.35 + 0.65 * a})`, s * 0.08, `rgba(255,200,60,${0.25 * a})`);
    }

    // giấy rách bay ra
    for (const f of this.fx) {
      if (f.kind !== 'tear') continue;
      const p = (t - f.t) / DUR.tear;
      const o = this.origin(f.cell);
      g.globalAlpha = 1 - p;
      g.fillStyle = '#d9b380';
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        g.save();
        g.translate(o.x + s / 2 + dx * s * (0.22 + p * 0.6), o.y + s / 2 + dy * s * (0.22 + p * 0.45) + p * p * s * 0.5);
        g.rotate(dx * p * 1.4);
        g.fillRect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.32);
        g.restore();
      }
      g.globalAlpha = 1;
    }

    // món đang nhấc: bóng tách khỏi mặt bàn, hút nhẹ vào ô ghép được
    if (drag) {
      const c = state.board[drag.from];
      if (c) {
        let x = drag.x;
        let y = drag.y - s * 0.3;
        const over = this.cellAt(drag.x, drag.y);
        if (over !== null && accepts(state, drag.from, over)) {
          const o = this.origin(over);
          x += (o.x + s / 2 - x) * 0.45;
          y += (o.y + s / 2 - y) * 0.45;
          this.rim(over, '#0ca08c', s * 0.07, 'rgba(60,220,195,0.28)');
        }
        g.fillStyle = 'rgba(90,55,30,0.22)';
        g.beginPath();
        g.ellipse(x, y + s * 0.72, s * 0.38, s * 0.13, 0, 0, Math.PI * 2);
        g.fill();
        this.content(c, x - s * 0.57, y - s * 0.57, s * 1.14, t);
      }
    }

    const sec = dt / 1000;
    this.sparks = this.sparks.filter((p) => (p.life -= sec) > 0);
    for (const p of this.sparks) {
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      p.vx *= 0.94;
      p.vy *= 0.94;
      g.globalAlpha = Math.min(1, p.life * 3);
      g.fillStyle = p.color;
      const r = 2 + p.life * 5;
      if (p.fx) {
        // hạt của hiệu ứng đã mua
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.life * 9);
        drawShape(g, { shape: STYLES[p.fx].shape, color: p.color, size: r * 1.1, rot: p.life * 9 });
        g.restore();
        continue;
      }
      g.beginPath();
      g.moveTo(p.x, p.y - r);
      g.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
      g.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
      g.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
      g.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
      g.fill();
    }
    g.globalAlpha = 1;
  };
}

