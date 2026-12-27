// Bảng màu và chất liệu của 9 phòng + phòng sinh theo seed; kèm hoa văn sàn, thảm và hiệu ứng động.
// Phần dựng hình isometric nằm ở isoRoom.ts.
import { rng } from '../game/rng';

export type FloorKind = 'wood_vertical' | 'wood_plank' | 'terrazzo' | 'limestone' | 'hex_tile' | 'concrete' | 'herringbone' | 'checker_pastel' | 'marble';
export type RugKind = 'rounded_rect' | 'round_jute' | 'hex_soft' | 'nordic' | 'fan_round' | 'linen_asym' | 'sea_stripes' | 'wave_cloud' | 'light_segments';
export type ViewKind = 'morning' | 'garden' | 'canopy' | 'rain' | 'lanterns' | 'studio' | 'sea' | 'water' | 'clouds';
export type WallKind = 'subway' | 'wainscot' | 'twotone' | 'panel' | 'tile' | 'plaster' | 'glass';

export interface RoomDef {
  id: string;
  floor: FloorKind;
  /** ba sắc gần nhau của mặt sàn */
  tones: [string, string, string];
  seam: string;
  rug: RugKind;
  /** ruột, viền, nét hoa văn */
  cloth: [string, string, string];
  /** tường trái, tường phải (hai sắc để lộ góc phòng) */
  walls: [string, string];
  wallKind: WallKind;
  /** ốp chân tường */
  dado: string;
  trim: string;
  /** gỗ nội thất và vải (nệm, đệm, rèm) */
  wood: string;
  fabric: string;
  curtain: string;
  view: ViewKind;
  arched?: boolean;
  /** màu chùm nắng */
  beam: string;
  /** màu ửng khi phòng sạch */
  glow: string;
  /** màu quầy ở màn Title */
  counter: string;
  /** hai màu sọc mái hiên (sọc kem đi kèm) */
  awning: string;
  /** món vẽ trên biển treo của tiệm */
  sign: string;
}

export const ROOMS: RoomDef[] = [
  { id: 'bakery_morning', awning: '#f5a67e', sign: 'bakery-1', floor: 'wood_plank', tones: ['#e9bc82', '#e2b276', '#eec48d'], seam: 'rgba(120,70,25,0.2)', rug: 'rounded_rect', cloth: ['#fff3df', '#f2ae88', 'rgba(235,135,95,0.22)'], walls: ['#fbe9c8', '#fff4da'], wallKind: 'subway', dado: '#f7dcc0', trim: '#fffaf0', wood: '#e3aa6c', fabric: '#f6b59a', curtain: '#f6a98c', view: 'morning', beam: '255,226,150', glow: '255,214,90', counter: '#e9b06a' },
  { id: 'tea_books', awning: '#8fb27f', sign: 'ceramics-0', floor: 'terrazzo', tones: ['#e8e2d2', '#f7f2e4', '#b9a98a'], seam: 'rgba(100,90,60,0.14)', rug: 'wave_cloud', cloth: ['#efe2c4', '#d3b98c', 'rgba(150,115,65,0.22)'], walls: ['#b9d1b5', '#cadfc5'], wallKind: 'wainscot', dado: '#f6f3e9', trim: '#ffffff', wood: '#c4905c', fabric: '#e8c89a', curtain: '#f4ead0', view: 'garden', arched: true, beam: '255,240,190', glow: '255,232,150', counter: '#a9c7a4' },
  { id: 'flower_stall', awning: '#9dba8c', sign: 'plants-2', floor: 'limestone', tones: ['#e9e0cc', '#e2d8c0', '#efe8d7'], seam: 'rgba(130,110,80,0.22)', rug: 'round_jute', cloth: ['#f6ead0', '#c9a873', 'rgba(150,115,65,0.28)'], walls: ['#eed2bd', '#f7e6d6'], wallKind: 'plaster', dado: '#cf9a7c', trim: '#fff8ea', wood: '#c9895c', fabric: '#d88a6a', curtain: '#9dba8c', view: 'canopy', beam: '255,232,175', glow: '255,220,160', counter: '#cf9868' },
  { id: 'rainy_cafe', awning: '#c9785c', sign: 'drinks-1', floor: 'wood_plank', tones: ['#a9805f', '#9f7656', '#b28968'], seam: 'rgba(55,30,14,0.24)', rug: 'nordic', cloth: ['#ece7dc', '#8fa3ad', 'rgba(70,100,120,0.24)'], walls: ['#d2ad90', '#e2c0a4'], wallKind: 'panel', dado: '#a97c5d', trim: '#f6e8d2', wood: '#a9744e', fabric: '#8fa3ad', curtain: '#8d5f58', view: 'rain', beam: '255,196,105', glow: '255,196,100', counter: '#a26f4a' },
  { id: 'lantern_kitchen', awning: '#d2604c', sign: 'lanterns-0', floor: 'hex_tile', tones: ['#d69c80', '#cf9277', '#dca68a'], seam: 'rgba(255,238,215,0.65)', rug: 'fan_round', cloth: ['#f8e6c2', '#ad5b4a', 'rgba(160,70,50,0.22)'], walls: ['#f1d9b8', '#f9e6c8'], wallKind: 'tile', dado: '#dc9a78', trim: '#fff6e6', wood: '#c88558', fabric: '#c96a55', curtain: '#b85a4c', view: 'lanterns', beam: '255,180,90', glow: '255,180,70', counter: '#c47a60' },
  { id: 'pottery_studio', awning: '#6d7fb0', sign: 'ceramics-1', floor: 'concrete', tones: ['#d3d4cf', '#c4caca', '#e2e0d7'], seam: 'rgba(70,85,90,0.14)', rug: 'linen_asym', cloth: ['#f4f0e5', '#8e9cc0', 'rgba(75,95,145,0.2)'], walls: ['#cfd6d6', '#e8e4d8'], wallKind: 'plaster', dado: '#c3c9c8', trim: '#f7f4ea', wood: '#c9955f', fabric: '#8e9cc0', curtain: '#e8ddc6', view: 'studio', beam: '255,228,175', glow: '255,220,150', counter: '#aab6cc' },
  { id: 'ice_postcard', awning: '#5fa8cf', sign: 'sweets-1', floor: 'herringbone', tones: ['#e4d8c2', '#d9cbb0', '#ede3cf'], seam: 'rgba(110,90,60,0.22)', rug: 'sea_stripes', cloth: ['#fbf7ec', '#6f9fc0', 'rgba(45,120,170,0.24)'], walls: ['#bfdcea', '#f4f8f6'], wallKind: 'wainscot', dado: '#ffffff', trim: '#ffffff', wood: '#e2cdb0', fabric: '#4b6796', curtain: '#ffffff', view: 'sea', beam: '235,248,255', glow: '190,235,255', counter: '#9fc7dc' },
  { id: 'shell_stall', awning: '#ea8f80', sign: 'sea-0', floor: 'checker_pastel', tones: ['#c6e3dc', '#f1e3c8', '#d0e9e3'], seam: 'rgba(80,120,110,0.16)', rug: 'wave_cloud', cloth: ['#fbdcd0', '#ea9a8a', 'rgba(255,255,255,0.7)'], walls: ['#bfe3da', '#f4e6cb'], wallKind: 'wainscot', dado: '#f9f1e0', trim: '#fffaf0', wood: '#c8966a', fabric: '#f0aa9a', curtain: '#f7c6b8', view: 'water', arched: true, beam: '210,250,255', glow: '255,205,180', counter: '#f0b4a4' },
  { id: 'seed_greenhouse', awning: '#a996d8', sign: 'plants-1', floor: 'marble', tones: ['#eeeff4', '#e6e9f1', '#8e98b4'], seam: 'rgba(100,110,145,0.18)', rug: 'light_segments', cloth: ['#e2dcf6', '#b7cdee', 'rgba(255,255,255,0.65)'], walls: ['#d9d3f0', '#d3e6f8'], wallKind: 'glass', dado: '#cfa77c', trim: '#f4e3cb', wood: '#cfa070', fabric: '#b7a8e0', curtain: '#e4dcf8', view: 'clouds', arched: true, beam: '255,245,255', glow: '205,190,255', counter: '#c9c0ee' },
];

const P_FLOORS: FloorKind[] = ['wood_plank', 'terrazzo', 'herringbone', 'hex_tile', 'checker_pastel', 'marble'];
const P_RUGS: RugKind[] = ['rounded_rect', 'round_jute', 'hex_soft', 'wave_cloud', 'linen_asym'];
const P_WALLS: WallKind[] = ['wainscot', 'twotone', 'panel', 'subway'];
const P_VIEWS: ViewKind[] = ['morning', 'garden', 'canopy', 'sea', 'clouds', 'lanterns'];
const P_SIGNS = ['bakery-2', 'drinks-0', 'plants-2', 'fruits-0', 'sweets-0', 'ceramics-3', 'sea-1'];
type Palette = Pick<RoomDef, 'tones' | 'seam' | 'cloth' | 'walls' | 'dado' | 'trim' | 'wood' | 'fabric' | 'curtain' | 'beam' | 'glow' | 'counter' | 'awning'>;
const PALETTES: Palette[] = [
  { awning: '#ee9a74', tones: ['#e6bd8b', '#ddb17c', '#eac696'], seam: 'rgba(120,75,35,0.19)', cloth: ['#fdf4e4', '#e9a984', 'rgba(200,110,70,0.2)'], walls: ['#f6e2bf', '#fdf0d6'], dado: '#f3d7b8', trim: '#fffaf0', wood: '#cf9460', fabric: '#f2ab8c', curtain: '#f2a184', beam: '255,224,150', glow: '255,214,110', counter: '#e3ad7c' },
  { awning: '#7fae92', tones: ['#dcdccc', '#eeede0', '#9fbfae'], seam: 'rgba(60,110,90,0.16)', cloth: ['#f7efdc', '#8fb89d', 'rgba(60,125,100,0.2)'], walls: ['#b6d3bd', '#c9e0cc'], dado: '#f5f2e6', trim: '#ffffff', wood: '#be8f62', fabric: '#8fb89d', curtain: '#f2e6c8', beam: '245,250,200', glow: '220,245,160', counter: '#a9c9b4' },
  { awning: '#6f92c4', tones: ['#d5dde6', '#c9d3df', '#92a8c4'], seam: 'rgba(60,85,125,0.17)', cloth: ['#f7f4ec', '#88a8cc', 'rgba(60,95,150,0.19)'], walls: ['#bdd2e8', '#d6e5f2'], dado: '#f2f5f8', trim: '#ffffff', wood: '#c9a682', fabric: '#6c8ab8', curtain: '#f6f8fb', beam: '225,242,255', glow: '180,220,255', counter: '#9db7d6' },
  { awning: '#d17f87', tones: ['#d9b49a', '#d0a98e', '#e1bfa6'], seam: 'rgba(120,65,50,0.19)', cloth: ['#fdf3ee', '#cf8a8a', 'rgba(170,80,90,0.18)'], walls: ['#e9cdc8', '#f4dfd8'], dado: '#f9ece6', trim: '#fffaf6', wood: '#b9805c', fabric: '#d58f95', curtain: '#cf8890', beam: '255,210,190', glow: '255,195,180', counter: '#dc9f9f' },
  { awning: '#9d8cc8', tones: ['#d8d2e6', '#ccc5de', '#a39ac4'], seam: 'rgba(80,70,125,0.17)', cloth: ['#f8f5ee', '#a596cc', 'rgba(95,80,150,0.19)'], walls: ['#cfc4ea', '#e2daf4'], dado: '#f4f1fb', trim: '#ffffff', wood: '#bd9172', fabric: '#a596cc', curtain: '#efe6fb', beam: '240,230,255', glow: '210,190,255', counter: '#b4a8d8' },
  { awning: '#5f9c8f', tones: ['#b99372', '#ae8767', '#c29e7d'], seam: 'rgba(70,40,20,0.22)', cloth: ['#f4eee0', '#7fa59b', 'rgba(50,105,95,0.2)'], walls: ['#d3b598', '#e2c8ab'], dado: '#b48c6c', trim: '#f4e6d0', wood: '#a8744c', fabric: '#7fa59b', curtain: '#6f968c', beam: '255,200,120', glow: '255,200,120', counter: '#bd9473' },
];

/**
 * Quầy của màn vô hạn. Seed màn kề nhau lệch 31 (≡ 1 mod 6 và mod 5),
 * nên sàn, thảm (và đồ giữa tiệm trong roomLayout) luôn đổi giữa hai màn liền kề.
 */
export function generateProceduralRoomTheme(seed: number): RoomDef {
  const s = Math.abs(Math.floor(seed));
  const floor = s % P_FLOORS.length;
  const rug = s % P_RUGS.length;
  const palette = (s * 5 + Math.floor(s / 30)) % PALETTES.length;
  const wallKind = P_WALLS[(s >> 3) % P_WALLS.length];
  const view = P_VIEWS[(s >> 1) % P_VIEWS.length];
  return { id: `seed_${s}`, floor: P_FLOORS[floor], rug: P_RUGS[rug], wallKind, view, arched: s % 3 === 0, sign: P_SIGNS[s % P_SIGNS.length], ...PALETTES[palette] };
}

/** quầy của một màn; thiếu chỉ số thì rơi về quầy đầu của tòa */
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

export function drawFloor(g: G, room: RoomDef, w: number, h: number, u: number) {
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

export function drawRug(g: G, room: RoomDef, x: number, y: number, u: number) {
  const kind = room.rug;
  const [body, edge, line] = room.cloth;
  g.save();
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
