// 9 phòng riêng cho 9 tầng + phòng sinh theo seed cho màn vô hạn.
// Nền tĩnh vẽ theo đúng cỡ khung chơi (toạ độ CSS px) rồi cache; chỉ phần ửng sáng/bụi nắng vẽ mỗi frame.
import { rng } from '../game/rng';

export type FloorKind = 'wood_vertical' | 'wood_plank' | 'terrazzo' | 'limestone' | 'hex_tile' | 'concrete' | 'herringbone' | 'checker_pastel' | 'marble';
export type RugKind = 'rounded_rect' | 'round_jute' | 'hex_soft' | 'nordic' | 'fan_round' | 'linen_asym' | 'sea_stripes' | 'wave_cloud' | 'light_segments';
export type LightKind = 'blinds' | 'lamp' | 'leaves' | 'rain' | 'lanterns' | 'spot' | 'noon' | 'caustics' | 'skylight' | 'ray';
export type DecorKind = 'wheat' | 'books' | 'blossom' | 'cup' | 'tassel' | 'vases' | 'starfish' | 'shell' | 'cloud';

export interface RoomDef {
  id: string;
  floor: FloorKind;
  /** ba sắc gần nhau của mặt sàn */
  tones: [string, string, string];
  seam: string;
  rug: RugKind;
  /** ruột, viền, nét hoa văn */
  cloth: [string, string, string];
  light: LightKind;
  /** hướng sáng của phòng sinh theo seed: 0 trái trên, 1 phải trên, 2 đỉnh giữa, 3 trái */
  from?: number;
  decor?: DecorKind;
  /** màu ửng khi phòng sạch */
  glow: string;
  /** màu quầy ở màn Title */
  counter: string;
}

export const ROOMS: RoomDef[] = [
  { id: 'bakery_morning', floor: 'wood_vertical', tones: ['#f6d49c', '#f2cc90', '#f9dbaa'], seam: 'rgba(146,88,34,0.18)', rug: 'rounded_rect', cloth: ['#fff5e2', '#f4bd97', 'rgba(240,150,110,0.13)'], light: 'blinds', decor: 'wheat', glow: '255,214,90', counter: '#e9b06a' },
  { id: 'tea_lounge', floor: 'terrazzo', tones: ['#e3f1e6', '#f4eddc', '#a9cdbc'], seam: 'rgba(70,120,100,0.14)', rug: 'round_jute', cloth: ['#ecd9b6', '#cfb286', 'rgba(130,95,50,0.17)'], light: 'lamp', decor: 'books', glow: '255,232,150', counter: '#b9d8c6' },
  { id: 'garden_patio', floor: 'limestone', tones: ['#e9e4d6', '#e3ddcd', '#eeeade'], seam: 'rgba(255,255,255,0.9)', rug: 'hex_soft', cloth: ['#d3e2c8', '#abc49d', 'rgba(255,255,255,0.55)'], light: 'leaves', decor: 'blossom', glow: '230,245,160', counter: '#c2d3b0' },
  { id: 'rainy_cafe', floor: 'wood_plank', tones: ['#b58c70', '#ab8266', '#bd957a'], seam: 'rgba(70,40,22,0.2)', rug: 'nordic', cloth: ['#eae6dd', '#8fa3ad', 'rgba(70,100,120,0.2)'], light: 'rain', decor: 'cup', glow: '255,190,90', counter: '#c29a7c' },
  { id: 'lantern_alley', floor: 'hex_tile', tones: ['#d8a084', '#d2977a', '#dea98e'], seam: 'rgba(255,238,215,0.6)', rug: 'fan_round', cloth: ['#f8e6c2', '#b96a55', 'rgba(165,75,55,0.18)'], light: 'lanterns', decor: 'tassel', glow: '255,180,70', counter: '#c47a60' },
  { id: 'pottery_studio', floor: 'concrete', tones: ['#d6d8d3', '#c7cdcc', '#e3e1d8'], seam: 'rgba(80,95,100,0.12)', rug: 'linen_asym', cloth: ['#f3efe4', '#aab6cc', 'rgba(85,105,150,0.14)'], light: 'spot', decor: 'vases', glow: '255,220,150', counter: '#aab6cc' },
  { id: 'coastal_deck', floor: 'herringbone', tones: ['#eee8da', '#e6ddcc', '#f4f0e6'], seam: 'rgba(120,105,80,0.18)', rug: 'sea_stripes', cloth: ['#fbf6ea', '#9fc7dc', 'rgba(55,135,180,0.2)'], light: 'noon', decor: 'starfish', glow: '190,235,255', counter: '#9fc7dc' },
  { id: 'shell_atelier', floor: 'checker_pastel', tones: ['#cdeae4', '#f3e8d2', '#d6eee9'], seam: 'rgba(90,130,120,0.12)', rug: 'wave_cloud', cloth: ['#fbdcd0', '#f0aa9a', 'rgba(255,255,255,0.6)'], light: 'caustics', decor: 'shell', glow: '255,205,180', counter: '#f0b4a4' },
  { id: 'sky_conservatory', floor: 'marble', tones: ['#eef0f4', '#e7eaf1', '#8e98b4'], seam: 'rgba(110,120,150,0.14)', rug: 'light_segments', cloth: ['#e2dcf6', '#c3d9f4', 'rgba(255,255,255,0.55)'], light: 'skylight', decor: 'cloud', glow: '205,190,255', counter: '#c9c0ee' },
];

const P_FLOORS: FloorKind[] = ['wood_vertical', 'terrazzo', 'herringbone', 'hex_tile', 'checker_pastel', 'marble'];
const P_RUGS: RugKind[] = ['rounded_rect', 'round_jute', 'hex_soft', 'wave_cloud', 'linen_asym'];
const PALETTES: Pick<RoomDef, 'tones' | 'seam' | 'cloth' | 'glow' | 'counter'>[] = [
  { tones: ['#f3d9b1', '#eed0a4', '#c99a66'], seam: 'rgba(130,85,40,0.16)', cloth: ['#fdf4e4', '#e9b48f', 'rgba(200,110,70,0.15)'], glow: '255,214,110', counter: '#e3ad7c' },
  { tones: ['#d9ebe0', '#eef0e2', '#8db8a4'], seam: 'rgba(60,110,90,0.15)', cloth: ['#f7efdc', '#a9c9b4', 'rgba(60,125,100,0.16)'], glow: '220,245,160', counter: '#a9c9b4' },
  { tones: ['#dbe6f1', '#cfdbea', '#8aa3c2'], seam: 'rgba(60,85,125,0.15)', cloth: ['#f7f4ec', '#9db7d6', 'rgba(60,95,150,0.15)'], glow: '180,220,255', counter: '#9db7d6' },
  { tones: ['#eedbd8', '#e7cfcd', '#bd8f92'], seam: 'rgba(130,70,75,0.14)', cloth: ['#fdf3ee', '#dc9f9f', 'rgba(170,80,90,0.14)'], glow: '255,195,180', counter: '#dc9f9f' },
  { tones: ['#e5e0f1', '#dad4ea', '#998fbd'], seam: 'rgba(80,70,125,0.14)', cloth: ['#f8f5ee', '#b4a8d8', 'rgba(95,80,150,0.15)'], glow: '210,190,255', counter: '#b4a8d8' },
  { tones: ['#d9bd9f', '#d0b293', '#a47c58'], seam: 'rgba(90,55,30,0.17)', cloth: ['#f4eee0', '#8fb0a6', 'rgba(50,105,95,0.16)'], glow: '255,200,120', counter: '#bd9473' },
];

/**
 * Phòng của màn vô hạn. Seed màn kề nhau lệch 31 (≡ 1 mod 6 và mod 5),
 * nên sàn và thảm luôn đổi giữa hai màn liền kề.
 */
export function generateProceduralRoomTheme(seed: number): RoomDef {
  const s = Math.abs(Math.floor(seed));
  const floor = s % P_FLOORS.length;
  const rug = s % P_RUGS.length;
  const palette = (s * 5 + Math.floor(s / 30)) % PALETTES.length;
  const from = (s + Math.floor(s / 12)) % 4;
  return { id: `seed_${floor}${rug}${palette}${from}`, floor: P_FLOORS[floor], rug: P_RUGS[rug], light: 'ray', from, ...PALETTES[palette] };
}

/** phòng của một màn; thiếu chỉ số thì rơi về phòng đầu của tòa */
export function roomFor(level: { index: number; seed: number; building: number }): RoomDef {
  if (level.index >= ROOMS.length) return generateProceduralRoomTheme(level.seed);
  return ROOMS[level.index] ?? ROOMS[level.building * 3] ?? ROOMS[0];
}

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function path(g: G, pts: [number, number][]) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function rounded(g: G, x: number, y: number, w: number, h: number, r: number | number[]) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

function halo(g: G, x: number, y: number, radius: number, rgb: string, a: number) {
  const grd = g.createRadialGradient(x, y, 0, x, y, radius);
  grd.addColorStop(0, `rgba(${rgb},${a})`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawFloor(g: G, room: RoomDef, w: number, h: number, u: number) {
  const [a, b, c] = room.tones;
  const r = rng(97);
  const fill = (color: string, x: number, y: number, fw: number, fh: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, fw, fh);
  };
  fill(a, 0, 0, w, h);
  g.strokeStyle = room.seam;
  g.lineWidth = 1;

  if (room.floor === 'wood_vertical' || room.floor === 'wood_plank') {
    const vertical = room.floor === 'wood_vertical';
    const wide = (vertical ? 38 : 28) * u;
    const len = 190 * u;
    const [across, along] = vertical ? [w, h] : [h, w];
    const board = (color: string, p: number, q: number, pw: number, ql: number) => (vertical ? fill(color, p, q, pw, ql) : fill(color, q, p, ql, pw));
    for (let i = 0; i * wide < across; i++) {
      const p = i * wide;
      for (let q = -((i * 0.37) % 1) * len; q < along; q += len) {
        board([a, b, c][Math.floor(r() * 3)], p, q, wide, len);
        board(room.seam, p, q, wide, 1);
        // vài vân gỗ ngắn
        g.globalAlpha = 0.45;
        board(room.seam, p + wide * (0.2 + r() * 0.6), q + r() * len * 0.5, 1, len * (0.15 + r() * 0.3));
        g.globalAlpha = 1;
      }
      board(room.seam, p, 0, 1, along);
    }
  } else if (room.floor === 'terrazzo') {
    const step = 17 * u;
    g.globalAlpha = 0.55;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const px = x + r() * step;
        const py = y + r() * step;
        const k = (0.9 + r() * 2.1) * u;
        g.fillStyle = [b, c, '#f1c4b4', '#fffdf6'][Math.floor(r() * 4)];
        path(g, [[px - k, py], [px - k * 0.2, py - k * 0.8], [px + k, py - k * 0.1], [px + k * 0.3, py + k * 0.9]]);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.beginPath();
    for (let x = 118 * u; x < w; x += 118 * u) g.moveTo(x, 0), g.lineTo(x, h);
    for (let y = 118 * u; y < h; y += 118 * u) g.moveTo(0, y), g.lineTo(w, y);
    g.stroke();
  } else if (room.floor === 'limestone') {
    const tw = 128 * u;
    const th = 100 * u;
    g.lineWidth = 2 * u;
    for (let row = 0; row * th < h; row++) {
      for (let x = -((row % 2) * tw) / 2; x < w; x += tw) {
        fill([a, b, c][Math.floor(r() * 3)], x, row * th, tw, th);
        g.strokeRect(x, row * th, tw, th);
        g.fillStyle = 'rgba(130,115,85,0.1)';
        for (let i = 0; i < 9; i++) g.fillRect(x + r() * tw, row * th + r() * th, 1.6 * u, 1.6 * u);
      }
    }
  } else if (room.floor === 'hex_tile') {
    const R = 27 * u;
    const dx = R * Math.sqrt(3);
    g.lineWidth = 1.8 * u;
    for (let row = 0; row * R * 1.5 < h + R; row++) {
      for (let x = (row % 2) * (dx / 2); x < w + dx; x += dx) {
        const y = row * R * 1.5;
        path(g, Array.from({ length: 6 }, (_, i) => [x + R * Math.sin((i * TAU) / 6), y + R * Math.cos((i * TAU) / 6)] as [number, number]));
        g.fillStyle = [a, b, c][Math.floor(r() * 3)];
        g.fill();
        g.stroke();
      }
    }
  } else if (room.floor === 'concrete') {
    for (let i = 0; i < 34; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = (40 + r() * 90) * u;
      halo(g, x, y, rad, i % 2 ? '150,165,170' : '255,250,235', 0.22);
    }
    g.lineWidth = 1.2 * u;
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.arc(r() * w, r() * h, (20 + r() * 60) * u, r() * TAU, r() * TAU + 1.1);
      g.stroke();
    }
    g.fillStyle = room.seam;
    for (let i = 0; i < (w * h) / (500 * u * u); i++) g.fillRect(r() * w, r() * h, 1.2, 1.2);
  } else if (room.floor === 'herringbone') {
    const W = 15 * u;
    const n = 4;
    const reach = Math.ceil(Math.hypot(w, h) / 2 / W) + n * 2;
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI / 4);
    const plank = (x: number, y: number, pw: number, ph: number) => {
      if (Math.abs(x) > reach || Math.abs(y) > reach) return;
      g.fillStyle = [a, b, c][Math.floor(r() * 3)];
      g.fillRect(x * W, y * W, pw * W, ph * W);
      g.strokeRect(x * W, y * W, pw * W, ph * W);
    };
    for (let s = -reach; s <= reach; s++) {
      for (let t = -Math.ceil(reach / n) - 1; t <= Math.ceil(reach / n) + 1; t++) {
        plank(s + 2 * n * t, s, n, 1);
        plank(s, s - 2 * n + 1 + 2 * n * t, 1, n);
      }
    }
    g.restore();
  } else if (room.floor === 'checker_pastel') {
    const t = 46 * u;
    const x0 = ((w % t) - t) / 2;
    for (let j = 0; j * t < h; j++) {
      for (let i = 0; x0 + i * t < w; i++) {
        fill((i + j) % 2 ? b : r() < 0.5 ? a : c, x0 + i * t, j * t, t, t);
        g.strokeRect(x0 + i * t, j * t, t, t);
      }
    }
  } else {
    // đá cẩm thạch: khối lớn, vân mây mềm
    for (let i = 0; i < 16; i++) halo(g, r() * w, r() * h, (60 + r() * 90) * u, i % 2 ? '175,185,210' : '255,255,255', 0.3);
    g.strokeStyle = c;
    for (let i = 0; i < 9; i++) {
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        const nx = x + (30 + r() * 60) * u;
        const ny = y + (r() - 0.3) * 80 * u;
        g.quadraticCurveTo(x + (r() - 0.2) * 50 * u, y + (r() - 0.5) * 60 * u, nx, ny);
        [x, y] = [nx, ny];
      }
      g.globalAlpha = 0.07;
      g.lineWidth = 9 * u;
      g.stroke();
      g.globalAlpha = 0.18;
      g.lineWidth = 1.1 * u;
      g.stroke();
    }
    g.globalAlpha = 1;
    g.strokeStyle = room.seam;
    g.beginPath();
    for (let x = w / 2 - 75 * u; x > 0; x -= 150 * u) g.moveTo(x, 0), g.lineTo(x, h);
    for (let x = w / 2 + 75 * u; x < w; x += 150 * u) g.moveTo(x, 0), g.lineTo(x, h);
    for (let y = 150 * u; y < h; y += 150 * u) g.moveTo(0, y), g.lineTo(w, y);
    g.stroke();
  }
}

/** đường bao thảm quanh (0,0), nửa rộng x, nửa cao y */
function outline(g: G, kind: RugKind, x: number, y: number) {
  const s = Math.min(x, y);
  if (kind === 'round_jute' || kind === 'fan_round' || kind === 'light_segments') {
    g.beginPath();
    g.ellipse(0, 0, x, Math.min(y, x * 1.3), 0, 0, TAU);
  } else if (kind === 'hex_soft') {
    const pts: [number, number][] = [[0, -y], [x, -y * 0.56], [x, y * 0.56], [0, y], [-x, y * 0.56], [-x, -y * 0.56]];
    const k = s * 0.18;
    g.beginPath();
    g.moveTo((pts[5][0] + pts[0][0]) / 2, (pts[5][1] + pts[0][1]) / 2);
    for (let i = 0; i < 6; i++) g.arcTo(...pts[i], ...pts[(i + 1) % 6], k);
    g.closePath();
  } else if (kind === 'wave_cloud') {
    path(g, Array.from({ length: 160 }, (_, i) => {
      const a = (i / 160) * TAU;
      const k = 1 + Math.sin(a * 12) * 0.035;
      // siêu elip: gần đầy khung nhưng vẫn tròn mềm
      const c = Math.cos(a);
      const sn = Math.sin(a);
      return [Math.sign(c) * Math.abs(c) ** 0.8 * x * k, Math.sign(sn) * Math.abs(sn) ** 0.8 * y * k] as [number, number];
    }));
  } else if (kind === 'linen_asym') {
    rounded(g, -x, -y, x * 2, y * 2, [s * 0.62, s * 0.16, s * 0.5, s * 0.22]);
  } else {
    rounded(g, -x, -y, x * 2, y * 2, kind === 'sea_stripes' ? s * 0.05 : s * (kind === 'nordic' ? 0.14 : 0.24));
  }
}

function drawRug(g: G, room: RoomDef, w: number, h: number, u: number) {
  const kind = room.rug;
  const [body, edge, line] = room.cloth;
  // thảm trải theo khung chơi, để hai bên sàn không trống trên màn rộng
  const x = Math.min(w * 0.42, h * 0.5);
  const y = h * (kind === 'sea_stripes' ? 0.41 : 0.43);
  g.save();
  g.translate(w / 2, h / 2);
  if (kind === 'linen_asym') g.rotate(-0.028);
  if (kind === 'sea_stripes') g.rotate(0.022);
  g.save();
  g.translate(0, 5 * u);
  outline(g, kind, x, y);
  g.fillStyle = 'rgba(70,45,30,0.09)';
  g.fill();
  g.restore();
  if (kind === 'sea_stripes') {
    g.strokeStyle = edge;
    g.lineWidth = 2 * u;
    g.beginPath();
    for (let i = -x + 6 * u; i < x; i += 9 * u) {
      g.moveTo(i, -y);
      g.lineTo(i, -y - 10 * u);
      g.moveTo(i, y);
      g.lineTo(i, y + 10 * u);
    }
    g.stroke();
  }
  outline(g, kind, x, y);
  g.fillStyle = edge;
  g.fill();
  const inset = 11 * u;
  outline(g, kind, x - inset, y - inset);
  g.fillStyle = body;
  g.fill();
  g.clip();

  g.strokeStyle = line;
  g.fillStyle = line;
  g.lineWidth = 1.4 * u;
  const ry = Math.min(y, x * 1.3);
  if (kind === 'rounded_rect') {
    for (let i = -y; i < y; i += 36 * u) g.fillRect(-x, i, x * 2, 14 * u);
  } else if (kind === 'round_jute') {
    for (let k = 0.9; k > 0.1; k -= 0.11) {
      g.beginPath();
      g.ellipse(0, 0, x * k, ry * k, 0, 0, TAU);
      g.stroke();
      // mũi đan
      g.setLineDash([3 * u, 7 * u]);
      g.lineWidth = 4 * u;
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = 1.4 * u;
    }
  } else if (kind === 'hex_soft') {
    for (const k of [0.82, 0.6]) {
      outline(g, kind, x * k, y * k);
      g.lineWidth = 3 * u;
      g.stroke();
    }
  } else if (kind === 'nordic') {
    for (const dy of [-y * 0.72, -y * 0.62, y * 0.62, y * 0.72]) {
      g.beginPath();
      for (let i = 0, px = -x; px <= x + 12 * u; px += 12 * u, i++) g.lineTo(px, dy + (i % 2) * 9 * u);
      g.stroke();
    }
    g.beginPath();
    for (let px = -x; px <= x; px += 34 * u) {
      for (let py = -y * 0.42; py <= y * 0.42; py += 34 * u) {
        g.moveTo(px - 4 * u, py);
        g.lineTo(px, py - 4 * u);
        g.lineTo(px + 4 * u, py);
        g.lineTo(px, py + 4 * u);
        g.closePath();
      }
    }
    g.stroke();
  } else if (kind === 'fan_round') {
    for (let i = 0; i < 32; i += 2) {
      g.beginPath();
      g.moveTo(0, 0);
      g.ellipse(0, 0, x * 0.86, ry * 0.86, 0, (i / 32) * TAU, ((i + 1) / 32) * TAU);
      g.fill();
    }
    for (const [k, color] of [[0.54, body], [0.5, line], [0.2, body], [0.16, line]] as const) {
      g.beginPath();
      g.ellipse(0, 0, x * k, ry * k, 0, 0, TAU);
      g.fillStyle = color;
      g.fill();
    }
  } else if (kind === 'linen_asym') {
    g.lineWidth = u;
    g.globalAlpha = 0.6;
    g.beginPath();
    for (let i = -y; i < y; i += 7 * u) g.moveTo(-x, i), g.lineTo(x, i);
    for (let i = -x; i < x; i += 7 * u) g.moveTo(i, -y), g.lineTo(i, y);
    g.stroke();
    g.globalAlpha = 1;
    g.fillRect(x * 0.48, -y, 16 * u, y * 2);
    g.fillRect(x * 0.48 + 22 * u, -y, 5 * u, y * 2);
  } else if (kind === 'sea_stripes') {
    for (let i = -y + 16 * u; i < y; i += 46 * u) {
      g.fillRect(-x, i, x * 2, 17 * u);
      g.fillRect(-x, i + 23 * u, x * 2, 4 * u);
    }
  } else if (kind === 'wave_cloud') {
    for (const k of [0.85, 0.66]) {
      outline(g, kind, x * k, y * k);
      g.lineWidth = 3 * u;
      g.stroke();
    }
  } else {
    // mảng sáng tỏa tròn: tím lavender xen xanh trời
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.ellipse(0, 0, x, ry, 0, (i / 12) * TAU, ((i + 1) / 12) * TAU);
      g.fillStyle = i % 2 ? 'rgba(175,210,245,0.34)' : 'rgba(255,255,255,0.22)';
      g.fill();
    }
    g.beginPath();
    g.ellipse(0, 0, x * 0.5, ry * 0.5, 0, 0, TAU);
    g.stroke();
    halo(g, 0, 0, x * 0.8, '255,255,255', 0.6);
  }
  g.restore();
}

/** dải nắng xiên, `dir` = 1 đổ từ trái, -1 đổ từ phải */
function shafts(g: G, w: number, h: number, u: number, dir: 1 | -1, color: string, bars: [number, number][]) {
  g.save();
  if (dir < 0) g.translate(w, 0), g.scale(-1, 1);
  g.fillStyle = color;
  for (const [x, wide] of bars) {
    path(g, [[x * u, 0], [(x + wide) * u, 0], [(x + wide) * u + h * 0.34, h * 0.62], [x * u + h * 0.34, h * 0.62]]);
    g.fill();
  }
  g.restore();
}

function drawLight(g: G, room: RoomDef, w: number, h: number, u: number) {
  if (room.light === 'blinds') {
    // khung cửa lá sách: các vạch nắng ngắn góc trái trên
    g.save();
    g.translate(18 * u, 14 * u);
    g.transform(1, 0.34, 0, 1, 0, 0);
    g.fillStyle = 'rgba(255,255,238,0.3)';
    for (let i = 0; i < 7; i++) g.fillRect(0, i * 19 * u, 62 * u, 10 * u), g.fillRect(70 * u, i * 19 * u, 62 * u, 10 * u);
    g.restore();
    halo(g, 0, 0, 260 * u, '255,244,200', 0.4);
  } else if (room.light === 'lamp') {
    halo(g, w - 30 * u, 36 * u, 230 * u, '255,208,120', 0.5);
  } else if (room.light === 'leaves') {
    const r = rng(11);
    g.fillStyle = 'rgba(70,105,60,0.11)';
    for (let i = 0; i < 46; i++) {
      const d = r() ** 0.8 * 170 * u;
      const a = Math.PI / 2 + r() * (Math.PI / 2);
      g.beginPath();
      g.ellipse(w + Math.cos(a) * d, Math.sin(a) * d, (10 + r() * 10) * u, (4 + r() * 4) * u, r() * TAU, 0, TAU);
      g.fill();
    }
    halo(g, w, 0, 260 * u, '255,250,210', 0.3);
  } else if (room.light === 'rain') {
    halo(g, 0, h * 0.14, 280 * u, '255,180,80', 0.36);
    const r = rng(5);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(225,242,255,0.55)';
    for (let i = 0; i < 30; i++) {
      const x = w - r() * 100 * u;
      const y = r() * 110 * u * (1 - (w - x) / (140 * u));
      g.lineWidth = (0.8 + r()) * u;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 2 * u, y + (4 + r() * 12) * u);
      g.stroke();
    }
  } else if (room.light === 'lanterns') {
    halo(g, 0, 0, 240 * u, '255,190,80', 0.55);
    halo(g, w, h, 240 * u, '255,190,80', 0.55);
  } else if (room.light === 'spot') {
    halo(g, w / 2, h * 0.04, h * 0.6, '255,240,205', 0.6);
  } else if (room.light === 'noon') {
    halo(g, w, 0, 300 * u, '225,248,255', 0.65);
    shafts(g, w, h, u, -1, 'rgba(255,255,255,0.2)', [[30, 34], [84, 14]]);
  } else if (room.light === 'caustics') {
    halo(g, w * 0.3, 0, 240 * u, '255,255,245', 0.4);
    const r = rng(23);
    g.lineWidth = 2 * u;
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y = r() * 100 * u;
      const k = (12 + r() * 16) * u;
      g.strokeStyle = `rgba(255,255,255,${0.65 * (1 - y / (120 * u))})`;
      g.beginPath();
      g.moveTo(x - k, y);
      g.bezierCurveTo(x - k / 3, y - k * 0.6, x + k / 3, y + k * 0.6, x + k, y - 2 * u);
      g.stroke();
    }
  } else if (room.light === 'skylight') {
    // bóng khung mái kính + vệt cầu vồng nhạt
    g.strokeStyle = 'rgba(105,115,160,0.13)';
    g.lineWidth = 3 * u;
    g.beginPath();
    for (let x = -h * 0.5; x < w; x += 120 * u) g.moveTo(x, 0), g.lineTo(x + h * 0.5, h);
    g.moveTo(0, h * 0.2), g.lineTo(w, h * 0.06);
    g.moveTo(0, h * 0.98), g.lineTo(w, h * 0.84);
    g.stroke();
    ['255,130,140', '255,190,100', '255,235,120', '130,220,160', '120,185,250', '185,150,240'].forEach((c, i) => {
      shafts(g, w, h, u, -1, `rgba(${c},0.14)`, [[20 + i * 9, 9]]);
    });
  } else {
    const from = room.from ?? 0;
    if (from === 0) shafts(g, w, h, u, 1, 'rgba(255,253,235,0.27)', [[-30, 62], [58, 24]]);
    else if (from === 1) shafts(g, w, h, u, -1, 'rgba(255,253,235,0.27)', [[-30, 62], [58, 24]]);
    else if (from === 2) halo(g, w / 2, 0, h * 0.55, '255,246,215', 0.55);
    else halo(g, 0, h * 0.4, 300 * u, '255,232,180', 0.5);
  }
}

/** đạo cụ nhỏ, vẽ trong ô ±22 quanh (0,0) */
function motif(g: G, kind: DecorKind) {
  const INK = 'rgba(120,80,55,0.55)';
  g.strokeStyle = INK;
  g.lineWidth = 1.3;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const oval = (color: string, x: number, y: number, rx: number, ry: number, a = 0, line = true) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, TAU);
    g.fill();
    if (line) g.stroke();
  };
  const box = (color: string, x: number, y: number, w: number, h: number, r: number) => {
    g.fillStyle = color;
    rounded(g, x, y, w, h, r);
    g.fill();
    g.stroke();
  };
  if (kind === 'wheat') {
    for (const [lean, len] of [[-0.45, 34], [0, 40], [0.45, 32]]) {
      g.save();
      g.translate(0, 18);
      g.rotate(lean);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -len);
      g.stroke();
      for (let i = 0; i < 3; i++) {
        const y = -len + i * 6;
        oval('#eec25f', -3.2, y + 3, 2.4, 4.4, -0.6);
        oval('#eec25f', 3.2, y + 3, 2.4, 4.4, 0.6);
      }
      oval('#eec25f', 0, -len - 2, 2.4, 4.6);
      g.restore();
    }
    box('#f29d7c', -7, 9, 14, 5, 2.5);
  } else if (kind === 'books') {
    box('#8fbfae', -19, 6, 38, 10, 3);
    box('#f0b79a', -15, -4, 32, 10, 3);
    box('#f7e3ae', -17, -13, 27, 9, 3);
  } else if (kind === 'blossom') {
    oval('#9cc48a', -12, 7, 11, 5, -0.5);
    oval('#9cc48a', 12, 9, 11, 5, 0.5);
    for (const [x, y, k] of [[-3, -4, 1], [11, -9, 0.72], [-13, -11, 0.6]]) {
      for (let i = 0; i < 5; i++) oval('#f7b9bd', x + Math.cos((i * TAU) / 5) * 6 * k, y + Math.sin((i * TAU) / 5) * 6 * k, 4.6 * k, 4.6 * k, 0, false);
      oval('#ffe08c', x, y, 3.2 * k, 3.2 * k);
    }
  } else if (kind === 'cup') {
    oval('#e6ded2', 0, 10, 20, 9);
    oval('#fbf7ee', 0, 3, 13, 11);
    oval('#a77b5e', 0, 1, 9, 6.5);
    oval('#e8cfae', 1, 1, 4, 2.8, 0, false);
    g.strokeRect(12, 0, 6, 6);
  } else if (kind === 'tassel') {
    g.beginPath();
    g.moveTo(0, -20);
    g.lineTo(0, -14);
    g.stroke();
    oval('#e9806a', 0, -3, 14, 12);
    oval('#f5a283', 0, -3, 6, 12, 0, false);
    box('#f2cd77', -7, -17, 14, 5, 2);
    box('#f2cd77', -7, 7, 14, 5, 2);
    g.beginPath();
    for (let x = -4; x <= 4; x += 2) g.moveTo(x / 2, 12), g.lineTo(x, 22);
    g.stroke();
  } else if (kind === 'vases') {
    box('#aab9cf', -18, -8, 14, 26, 7);
    box('#e5b9a0', -1, 2, 18, 16, 8);
    box('#aab9cf', -14, -16, 6, 9, 2);
    box('#f3ead9', 9, -6, 8, 9, 3);
  } else if (kind === 'starfish') {
    path(g, Array.from({ length: 10 }, (_, i) => {
      const k = i % 2 ? 8 : 20;
      return [Math.sin((i * TAU) / 10) * k, -Math.cos((i * TAU) / 10) * k] as [number, number];
    }));
    g.fillStyle = '#f3a679';
    g.fill();
    g.stroke();
    for (const [x, y] of [[0, 0], [0, -9], [8, -2], [-8, -2], [5, 8], [-5, 8]]) oval('#fde0c4', x, y, 1.6, 1.6, 0, false);
  } else if (kind === 'shell') {
    g.fillStyle = '#f8c3b4';
    g.beginPath();
    g.moveTo(0, 16);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.04 + (i * 0.92) / 5);
      const b = Math.PI * (1.04 + ((i + 1) * 0.92) / 5);
      if (!i) g.lineTo(Math.cos(a) * 19, 4 + Math.sin(a) * 19);
      g.quadraticCurveTo(Math.cos((a + b) / 2) * 25, 4 + Math.sin((a + b) / 2) * 25, Math.cos(b) * 19, 4 + Math.sin(b) * 19);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    for (const x of [-12, -6, 0, 6, 12]) g.moveTo(0, 14), g.lineTo(x, -11 + Math.abs(x) * 0.5);
    g.stroke();
  } else {
    g.fillStyle = '#fdfdff';
    g.beginPath();
    g.moveTo(-18, 9);
    g.bezierCurveTo(-24, -4, -10, -9, -7, -4);
    g.bezierCurveTo(-4, -18, 14, -15, 13, -3);
    g.bezierCurveTo(24, -4, 24, 9, 15, 9);
    g.closePath();
    g.fill();
    g.stroke();
  }
}

/** hai góc đối diện, luôn nằm trọn trong khung nên không bị HUD/Booster xén */
function drawDecor(g: G, kind: DecorKind, w: number, h: number, u: number) {
  for (const [x, y, k, a] of [[25 * u, h - 27 * u, 0.9, -0.12], [w - 24 * u, h - 26 * u, 0.72, 0.16]]) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(k * u, k * u);
    motif(g, kind);
    g.restore();
  }
}

/** Phần tĩnh của một phòng trong khung w×h. `u` là cỡ hoa văn (1 ≈ điện thoại). */
export function drawRoom(g: G, room: RoomDef, w: number, h: number, { u = Math.min(w / 360, h / 500), rug = true, decor = true } = {}) {
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  drawFloor(g, room, w, h, u);
  if (rug) drawRug(g, room, w, h, u);
  drawLight(g, room, w, h, u);
  if (decor && room.decor) drawDecor(g, room.decor, w, h, u);
  g.restore();
}

/** vùng thế giới được phủ bởi hiệu ứng động (rộng hơn 360×500 để lấp hết canvas) */
export const ROOM_RECT = { x: -180, y: -140, w: 720, h: 760 };

/** Phần động: phòng càng gọn càng ửng nắng và lấp lánh. */
export function drawRoomMood(g: G, rgb: string, clean: number, time: number) {
  g.save();
  const pulse = 0.9 + Math.sin(time / 900) * 0.1;
  const glow = g.createRadialGradient(180, 200, 20, 180, 200, 320);
  glow.addColorStop(0, `rgba(${rgb},${clean * 0.22 * pulse})`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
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
export function drawMotes(g: G, rgb: string, time: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = ((i * 97 + time * 0.006 * (1 + (i % 3))) % 380) - 10;
    const y = ((i * 61) % 440) + Math.sin(time / 1300 + i) * 14;
    g.fillStyle = `rgba(${rgb},${0.35 + 0.3 * Math.sin(time / 700 + i * 2)})`;
    g.beginPath();
    g.arc(x, y, 1.6 + (i % 3) * 0.7, 0, TAU);
    g.fill();
  }
}
