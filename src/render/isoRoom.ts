// Dựng góc phòng isometric bằng Canvas 2D: hai bức tường, cửa sổ, sàn phối cảnh, thảm, nội thất và vật chứa.
// Mọi thứ vẽ trong toạ độ thế giới; phần tĩnh được cache, chỉ vật chứa vẽ lại mỗi frame.
import { CA, CORNER, footprint, isRound, MID, project, SA, type Layout, type Piece, type Pt } from '../game/roomLayout';
import { rng } from '../game/rng';
import type { ContainerKind } from '../game/types';
import { drawFloor, drawRug, type RoomDef } from './roomThemes';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const LINE = 'rgba(92,56,38,0.42)';

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** sáng (+) hoặc tối (−) một màu hex */
export function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

function poly(g: G, pts: Pt[], fill?: string | CanvasGradient, line: string | null = LINE, width = 1) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = width;
    g.stroke();
  }
}

function rect(g: G, x: number, y: number, w: number, h: number, fill: string, r = 0, line: string | null = null) {
  g.beginPath();
  if (g.roundRect && r) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = 0.9;
    g.stroke();
  }
}

const oval = (g: G, x: number, y: number, rx: number, ry: number, fill: string, a = 0) => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
  g.fill();
};

/** hệ toạ độ mặt sàn (u, v) ở độ cao z */
function onPlan(g: G, sx: number, z: number, draw: () => void) {
  g.save();
  g.transform(CA * sx, SA, -CA * sx, SA, CORNER.x, CORNER.y - z);
  draw();
  g.restore();
}

/**
 * Hệ toạ độ một mặt đứng: trục ngang là s, trục dọc là z (hướng lên = âm).
 * `axis` 'v': mặt u = at (quay sang phải, s = v); 'u': mặt v = at (quay sang trái, s = u).
 */
function onFace(g: G, sx: number, axis: 'u' | 'v', at: number, draw: () => void) {
  g.save();
  const dir = axis === 'u' ? 1 : -1;
  g.transform(dir * CA * sx, SA, 0, 1, CORNER.x - dir * CA * sx * at, CORNER.y + SA * at);
  draw();
  g.restore();
}

/** khối hộp đứng: mặt trên sáng, hai mặt bên đậm dần */
function cuboid(g: G, sx: number, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, color: string, top = tint(color, 0.22)) {
  const p = (u: number, v: number, z: number) => project(u, v, z, sx);
  poly(g, [p(u1, v0, z0), p(u1, v1, z0), p(u1, v1, z1), p(u1, v0, z1)], tint(color, -0.14));
  poly(g, [p(u0, v1, z0), p(u1, v1, z0), p(u1, v1, z1), p(u0, v1, z1)], color);
  poly(g, [p(u0, v0, z1), p(u1, v0, z1), p(u1, v1, z1), p(u0, v1, z1)], top);
}

/** bóng mềm nơi vật chạm sàn */
function contact(g: G, sx: number, u0: number, u1: number, v0: number, v1: number) {
  onPlan(g, sx, 0, () => {
    for (const k of [12, 7, 3]) rect(g, u0 - k / 2, v0 - k / 2, u1 - u0 + k * 1.6, v1 - v0 + k * 1.6, 'rgba(60,35,30,0.06)', k + 4);
  });
}

/* ---------- tường và cửa sổ ---------- */

const WALL_END = 900;
const DADO = 50;

function wall(g: G, room: RoomDef, sx: number, axis: 'u' | 'v') {
  const left = axis === 'v';
  const base = room.walls[left ? 0 : 1];
  onFace(g, sx, axis, 0, () => {
    rect(g, 0, -700, WALL_END, 700, base);
    const k = room.wallKind;
    if (k === 'plaster') {
      const r = rng(left ? 3 : 4);
      for (let i = 0; i < 60; i++) oval(g, r() * 420, -r() * 300, 8 + r() * 26, 4 + r() * 10, i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(80,95,100,0.05)', r() * 3);
    }
    if (k === 'twotone' || k === 'wainscot' || k === 'panel') {
      g.fillStyle = 'rgba(255,255,255,0.2)';
      for (let x = 12; x < 460; x += 26) if (k !== 'panel') g.fillRect(x, -600, 1.2, 600 - DADO);
    }
    if (k === 'glass') {
      // vách kính khung gỗ vòm nhìn ra mây
      for (let x = 8; x < 420; x += 46) {
        const sky = g.createLinearGradient(0, -200, 0, -DADO);
        sky.addColorStop(0, '#b7b4ee');
        sky.addColorStop(1, '#eaf4ff');
        g.fillStyle = sky;
        g.beginPath();
        g.moveTo(x, -DADO - 4);
        g.lineTo(x, -124);
        g.arc(x + 20, -124, 20, Math.PI, 0);
        g.lineTo(x + 40, -DADO - 4);
        g.closePath();
        g.fill();
        g.strokeStyle = room.dado;
        g.lineWidth = 3;
        g.stroke();
        for (const [cx, cy, s] of [[x + 14, -78 - (x % 3) * 16, 1], [x + 28, -116 + (x % 4) * 6, 0.7]]) {
          oval(g, cx, cy, 11 * s, 5 * s, 'rgba(255,255,255,0.85)');
          oval(g, cx + 7 * s, cy - 3 * s, 8 * s, 5 * s, 'rgba(255,255,255,0.85)');
        }
        rect(g, x + 19, -144, 2, 144 - DADO, room.dado);
      }
    }
    if (k === 'subway' || k === 'tile') {
      const h = k === 'tile' ? 92 : 78;
      rect(g, 0, -h, WALL_END, h, room.dado);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      const [tw, th] = k === 'tile' ? [20, 20] : [28, 13];
      for (let row = 0; row * th < h; row++) {
        g.fillRect(0, -row * th - 1, 460, 1.3);
        for (let x = (row % 2) * (tw / 2); x < 460; x += tw) g.fillRect(x, -(row + 1) * th, 1.3, th);
      }
      rect(g, 0, -h - 3, WALL_END, 4, room.trim);
    } else {
      // ốp gỗ chân tường
      rect(g, 0, -DADO, WALL_END, DADO, room.dado);
      for (let x = 10; x < 460; x += 34) rect(g, x, -DADO + 10, 24, DADO - 24, 'rgba(255,255,255,0.14)', 2, 'rgba(90,60,40,0.22)');
      rect(g, 0, -DADO - 3, WALL_END, 5, room.trim, 0, 'rgba(90,60,40,0.25)');
    }
    rect(g, 0, -9, WALL_END, 9, room.trim, 0, 'rgba(90,60,40,0.3)');
    // tối dần về góc phòng và phía tường khuất sáng
    const ao = g.createLinearGradient(0, 0, 70, 0);
    ao.addColorStop(0, 'rgba(70,40,40,0.2)');
    ao.addColorStop(1, 'rgba(70,40,40,0)');
    g.fillStyle = ao;
    g.fillRect(0, -700, 70, 700);
    if (left) rect(g, 0, -700, WALL_END, 700, 'rgba(70,45,60,0.05)');
  });
}

/** cảnh ngoài cửa sổ, trong khung [x, x+w] × [-top, -sill] */
function scenery(g: G, room: RoomDef, x: number, y: number, w: number, h: number) {
  const skies: Record<RoomDef['view'], [string, string]> = {
    morning: ['#ffd9a8', '#fff3c9'],
    garden: ['#bfe8f5', '#e9f9e4'],
    canopy: ['#a9ddf7', '#eaf8ff'],
    rain: ['#6d7f9c', '#a9b7c8'],
    lanterns: ['#4f4a86', '#c9759a'],
    studio: ['#cfe4ef', '#f4f6ee'],
    sea: ['#9fdcf7', '#e4f7ff'],
    water: ['#a6e4e2', '#e2fbf4'],
    clouds: ['#b7b4ee', '#d9efff'],
  };
  const [a, b] = skies[room.view];
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, a);
  sky.addColorStop(1, b);
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  const r = rng(31);
  const low = y + h;
  const hills = (color: string, lift: number) => {
    for (let i = 0; i < 7; i++) oval(g, x + (i / 6) * w, low - lift - r() * 8, w * 0.14, h * 0.14 + r() * 8, color);
    g.fillStyle = color;
    g.fillRect(x, low - lift, w, lift);
  };
  if (room.view === 'sea' || room.view === 'water') {
    rect(g, x, low - h * 0.36, w, h * 0.36, room.view === 'sea' ? '#58b8d8' : '#7fd0cc');
    for (let i = 0; i < 14; i++) rect(g, x + r() * w, low - r() * h * 0.32, 8 + r() * 10, 1.4, 'rgba(255,255,255,0.75)', 1);
    oval(g, x + w * 0.72, y + h * 0.22, 8, 8, '#fff6cf');
  } else if (room.view === 'lanterns' || room.view === 'rain') {
    for (let i = 0; i < 6; i++) {
      const bw = w / 6;
      const bh = h * (0.2 + r() * 0.3);
      rect(g, x + i * bw, low - bh, bw - 2, bh, room.view === 'rain' ? '#57647e' : '#3d3566');
      for (let k = 0; k < 3; k++) rect(g, x + i * bw + 3 + (k % 2) * 7, low - bh + 5 + k * 9, 3, 4, '#ffd97a');
    }
    for (let i = 0; i < 5; i++) {
      const lx = x + 12 + i * (w / 5);
      const ly = y + h * 0.3 + (i % 2) * 12;
      const glow = g.createRadialGradient(lx, ly, 0, lx, ly, 14);
      glow.addColorStop(0, 'rgba(255,200,100,0.9)');
      glow.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = glow;
      g.fillRect(lx - 14, ly - 14, 28, 28);
      if (room.view === 'lanterns') oval(g, lx, ly, 4.5, 5.5, '#ff8b5c');
    }
  } else if (room.view === 'clouds') {
    for (let i = 0; i < 9; i++) oval(g, x + r() * w, y + r() * h, 12 + r() * 12, 6 + r() * 5, 'rgba(255,255,255,0.85)');
  } else {
    hills(room.view === 'morning' ? '#c9d98c' : '#8fcb82', h * 0.14);
    hills(room.view === 'morning' ? '#a7c772' : '#66b06a', h * 0.03);
    if (room.view === 'morning') oval(g, x + w * 0.3, y + h * 0.42, 11, 11, '#fff1b8');
    if (room.view === 'canopy') for (let i = 0; i < 16; i++) oval(g, x + w * 0.66 + r() * w * 0.34, y + r() * h * 0.42, 7 + r() * 6, 5 + r() * 4, i % 2 ? '#7cc06e' : '#98d283');
  }
  if (room.view === 'rain') {
    g.strokeStyle = 'rgba(235,245,255,0.75)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const px = x + r() * w;
      const py = y + r() * h;
      g.moveTo(px, py);
      g.lineTo(px - 2, py + 5 + r() * 8);
    }
    g.stroke();
  }
}

/** khoảng cửa sổ theo trục dọc chân tường */
const WIN = { s0: 72, s1: 162, sill: 62, top: 120 };

function windowAndCurtains(g: G, room: RoomDef, sx: number, axis: 'u' | 'v') {
  const { s0, s1, sill, top } = WIN;
  const w = s1 - s0;
  onFace(g, sx, axis, 0, () => {
    const frame = (grow: number) => {
      g.beginPath();
      if (room.arched) {
        const rise = 18;
        g.moveTo(s0 - grow, -sill + grow);
        g.lineTo(s0 - grow, -top + rise);
        g.ellipse((s0 + s1) / 2, -top + rise, w / 2 + grow, rise + grow, 0, Math.PI, 0);
        g.lineTo(s1 + grow, -sill + grow);
        g.closePath();
      } else g.rect(s0 - grow, -top - grow, w + grow * 2, top - sill + grow * 2);
    };
    frame(5);
    g.fillStyle = room.trim;
    g.fill();
    g.strokeStyle = LINE;
    g.lineWidth = 1;
    g.stroke();
    g.save();
    frame(0);
    g.clip();
    scenery(g, room, s0, -top, w, top - sill);
    // ánh kính
    poly(g, [[s0 + 8, -top], [s0 + 26, -top], [s0 + 2, -sill], [s0 - 16, -sill]], 'rgba(255,255,255,0.2)', null);
    g.restore();
    rect(g, (s0 + s1) / 2 - 1.5, -top, 3, top - sill, room.trim);
    rect(g, s0, -(sill + top) / 2 - 1.5, w, 3, room.trim);
    // bậu cửa
    rect(g, s0 - 9, -sill + 3, w + 18, 6, room.trim, 2, LINE);
    // thanh rèm và hai tấm rèm buộc ngang
    rect(g, s0 - 20, -top - 12, w + 40, 3.5, tint(room.wood, -0.2), 2);
    for (const dir of [1, -1]) {
      const edge = dir > 0 ? s0 - 14 : s1 + 14;
      const at = (d: number) => edge + dir * d;
      g.beginPath();
      g.moveTo(at(0), -top - 10);
      g.lineTo(at(34), -top - 10);
      g.quadraticCurveTo(at(30), -sill - 44, at(10), -sill - 30);
      g.quadraticCurveTo(at(22), -sill - 16, at(24), -sill + 14);
      g.lineTo(at(-2), -sill + 14);
      g.closePath();
      g.fillStyle = room.curtain;
      g.fill();
      g.strokeStyle = LINE;
      g.stroke();
      g.strokeStyle = 'rgba(90,50,60,0.16)';
      g.lineWidth = 2.4;
      for (const d of [8, 17, 26]) {
        g.beginPath();
        g.moveTo(at(d), -top - 8);
        g.quadraticCurveTo(at(d - 2), -sill - 46, at(8), -sill - 30);
        g.stroke();
      }
      g.lineWidth = 1;
      rect(g, Math.min(at(2), at(15)), -sill - 33, 13, 5, tint(room.curtain, -0.22), 2);
    }
    oval(g, s0 - 20, -top - 10.5, 3, 3, tint(room.wood, -0.2));
    oval(g, s1 + 20, -top - 10.5, 3, 3, tint(room.wood, -0.2));
  });
}

/** tranh, đồng hồ, kệ nhỏ trên bức tường không có cửa sổ */
function wallDecor(g: G, room: RoomDef, sx: number, axis: 'u' | 'v') {
  if (room.wallKind === 'glass') return;
  onFace(g, sx, axis, 0, () => {
    // kệ treo với hai chậu nhỏ
    rect(g, 66, -108, 56, 5, room.wood, 2, LINE);
    for (const [x, color] of [[74, '#e79a78'], [96, room.fabric]] as const) {
      poly(g, [[x, -120], [x + 13, -120], [x + 11, -108], [x + 2, -108]], color);
      oval(g, x + 3, -124, 5, 6, '#7fbf6c', -0.5);
      oval(g, x + 10, -125, 5, 7, '#98d283', 0.5);
    }
    // khung tranh phong cảnh
    rect(g, 132, -124, 36, 38, room.trim, 3, LINE);
    rect(g, 137, -119, 26, 28, '#bfe2ee', 1);
    oval(g, 150, -91, 13, 8, '#9cc98a');
    oval(g, 156, -111, 4, 4, '#ffd978');
    // đồng hồ tròn
    oval(g, 46, -110, 11, 11, tint(room.wood, -0.1));
    oval(g, 46, -110, 8, 8, '#fffaf0');
    g.strokeStyle = '#6a4128';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(46, -115);
    g.lineTo(46, -110);
    g.lineTo(50, -108);
    g.stroke();
  });
}

/* ---------- nội thất ---------- */

/** hàng ngăn kéo / cánh tủ trên một mặt đứng */
function drawers(g: G, sx: number, axis: 'u' | 'v', at: number, s0: number, s1: number, z1: number, cols: number, rows: number, color: string) {
  onFace(g, sx, axis, at, () => {
    const cw = (s1 - s0 - 4) / cols;
    const rh = (z1 - 9) / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = s0 + 2 + i * cw;
        const y = -z1 + 4 + j * rh;
        rect(g, x + 1.5, y + 1.5, cw - 3, rh - 3, tint(color, 0.14), 2.5, LINE);
        rect(g, x + cw / 2 - 5, y + rh / 2 - 1.5, 10, 3, '#fff0c4', 1.5, LINE);
      }
    }
  });
}

/** mặt tiền của đồ sát tường: trái quay sang phải, phải quay sang trái */
const frontOf = (p: Piece) => (p.side === 'left' ? { axis: 'v' as const, at: p.u1, s0: p.v0, s1: p.v1 } : { axis: 'u' as const, at: p.v1, s0: p.u0, s1: p.u1 });

function sidePiece(g: G, room: RoomDef, sx: number, p: Piece) {
  const { u0, u1, v0, v1, h, kind } = p;
  const wood = p.side === 'left' ? room.wood : tint(room.wood, 0.34);
  const f = frontOf(p);
  contact(g, sx, u0, u1, v0, v1);
  if (kind === 'bench') {
    // bàn dài sát tường: mặt bàn dày, bốn chân, một khối ngăn kéo
    for (const [u, v] of [[u0 + 2, v0 + 2], [u1 - 8, v0 + 2], [u0 + 2, v1 - 8], [u1 - 8, v1 - 8]]) cuboid(g, sx, u, u + 6, v, v + 6, 0, h - 6, tint(wood, -0.15));
    if (p.side === 'left') cuboid(g, sx, u0 + 2, u1 - 4, v1 - 40, v1 - 8, 4, h - 6, wood);
    else cuboid(g, sx, u1 - 40, u1 - 8, v0 + 2, v1 - 4, 4, h - 6, wood);
    drawers(g, sx, f.axis, f.at - 4, f.s1 - 40, f.s1 - 8, h - 6, 1, 2, wood);
    cuboid(g, sx, u0, u1, v0, v1, h - 6, h, wood);
    return;
  }
  const slab = kind === 'counter' ? 6 : 4;
  cuboid(g, sx, u0, u1 - (f.axis === 'v' ? 3 : 0), v0, v1 - (f.axis === 'u' ? 3 : 0), 0, h - slab, wood);
  if (kind === 'chest') drawers(g, sx, f.axis, f.at - 3, f.s0, f.s1, h - slab, 2, h > 40 ? 3 : 2, wood);
  else if (kind === 'counter')
    onFace(g, sx, f.axis, f.at - 3, () => {
      for (let x = f.s0 + 5; x < f.s1 - 6; x += 15) rect(g, x, -h + 11, 9, h - 20, tint(wood, -0.1), 3);
      rect(g, f.s0, -6, f.s1 - f.s0, 6, tint(wood, -0.3));
    });
  else {
    // kệ hở: ô tối, bên trong là sách và hũ
    onFace(g, sx, f.axis, f.at - 3, () => {
      const rows = kind === 'bookshelf' ? 2 : 1;
      const rh = (h - slab - 6) / rows;
      const r = rng(Math.round(h * 7 + f.s1));
      for (let j = 0; j < rows; j++) {
        const y = -h + slab + 3 + j * rh;
        rect(g, f.s0 + 4, y, f.s1 - f.s0 - 8, rh - 3, tint(wood, -0.42), 2);
        for (let x = f.s0 + 7; x < f.s1 - 13; ) {
          const color = ['#f29d7c', '#8fbfae', '#f7d98a', '#9db7d6', '#f6e7cc'][Math.floor(r() * 5)];
          if (r() < 0.72) {
            const bw = 4 + r() * 4;
            const bh = (rh - 7) * (0.62 + r() * 0.36);
            rect(g, x, y + rh - 3 - bh, bw, bh, color, 1);
            x += bw + 1;
          } else {
            oval(g, x + 6, y + rh - 9, 6, 6, color);
            rect(g, x + 3, y + rh - 18, 6, 4, tint(color, -0.2), 1);
            x += 14;
          }
        }
      }
    });
  }
  cuboid(g, sx, u0, u1, v0, v1, h - slab, h, kind === 'counter' ? tint(room.trim, -0.04) : wood);
}

/** đĩa elip trên mặt sàn ở độ cao z */
const disc = (g: G, sx: number, p: Piece, z: number, k: number, fill: string, line = true) => {
  const r = (p.u1 - p.u0) / 2;
  onPlan(g, sx, z, () => {
    g.beginPath();
    g.arc(p.u0 + r, p.v0 + r, r * k, 0, TAU);
    g.fillStyle = fill;
    g.fill();
  });
  if (line) poly(g, footprint(p, z, sx), undefined);
};

function centerPiece(g: G, room: RoomDef, sx: number, p: Piece) {
  const { u0, u1, v0, v1, h, kind } = p;
  const wood = room.wood;
  if (isRound(p)) {
    const r = (u1 - u0) / 2;
    const c = (z: number) => project(u0 + r, v0 + r, z, sx);
    const [bx, by] = c(0);
    oval(g, bx, by + 3, r * 0.62 * sx, r * 0.32, 'rgba(60,35,30,0.16)');
    // chân trụ và đế
    oval(g, bx, by, 24 * sx, 11, tint(wood, -0.2));
    const [tx, ty] = c(h - 7);
    rect(g, tx - 9 * sx, ty, 18 * sx, by - ty, tint(wood, -0.12), 4, LINE);
    disc(g, sx, p, h - 7, 1, tint(wood, -0.2));
    poly(g, footprint(p, h - 3, sx), tint(wood, -0.05), null);
    disc(g, sx, p, h, 1, tint(wood, 0.26));
    disc(g, sx, p, h, 0.72, tint(wood, 0.36), false);
    return;
  }
  contact(g, sx, u0 + 6, u1 - 6, v0 + 6, v1 - 6);
  if (kind === 'bed' || kind === 'daybed') {
    const soft = room.fabric;
    // đầu giường, khung, nệm phồng, chăn gấp, gối
    cuboid(g, sx, u0 - 9, u0, v0, v1, 0, h + 20, wood);
    if (kind === 'daybed') cuboid(g, sx, u0, u1, v0 - 9, v0, 0, h + 18, tint(soft, -0.08));
    cuboid(g, sx, u0, u1, v0, v1, 4, 14, wood);
    for (const [u, v] of [[u1 - 8, v1 - 8], [u0 + 2, v1 - 8], [u1 - 8, v0 + 2]]) cuboid(g, sx, u, u + 6, v, v + 6, 0, 4, tint(wood, -0.3));
    cuboid(g, sx, u0 + 2, u1 - 2, v0 + 2, v1 - 2, 14, h, kind === 'daybed' ? soft : '#f6efe4', kind === 'daybed' ? tint(soft, 0.2) : '#fffaf2');
    onPlan(g, sx, h, () => {
      if (kind === 'bed') {
        rect(g, u0 + 52, v0 + 3, u1 - u0 - 55, v1 - v0 - 6, tint(soft, 0.24), 9, LINE);
        rect(g, u0 + 52, v0 + 3, 17, v1 - v0 - 6, tint(soft, 0.52), 6, LINE);
      } else {
        for (let x = u0 + 20; x < u1 - 8; x += 26) rect(g, x, v0 + 4, 9, v1 - v0 - 8, 'rgba(255,255,255,0.2)');
      }
      // gối phồng
      const ph = (v1 - v0 - 18) / 2;
      for (let i = 0; i < (kind === 'bed' ? 2 : 1); i++) {
        rect(g, u0 + 8, v0 + 8 + i * (ph + 3), 34, ph, 'rgba(90,60,80,0.14)', 13);
        rect(g, u0 + 6, v0 + 5 + i * (ph + 3), 34, ph, kind === 'bed' ? '#ffffff' : '#f7d98a', 13, LINE);
      }
    });
    onFace(g, sx, 'u', v1 - 2, () => {
      if (kind === 'bed') rect(g, u0 + 52, -h, u1 - u0 - 55, h - 16, tint(soft, 0.02), 2, LINE);
    });
    return;
  }
  const slab = 7;
  const leg = 9;
  for (const [u, v] of [[u0 + 6, v0 + 6], [u1 - 6 - leg, v0 + 6], [u0 + 6, v1 - 6 - leg], [u1 - 6 - leg, v1 - 6 - leg]]) cuboid(g, sx, u, u + leg, v, v + leg, 0, h - slab, tint(wood, -0.18));
  if (kind === 'desk') {
    cuboid(g, sx, u0 + 8, u1 - 8, v0 + 8, v1 - 8, h - 17, h - slab, tint(wood, -0.06));
    drawers(g, sx, 'u', v1 - 8, u0 + 24, u1 - 24, h - slab, 2, 1, tint(wood, -0.06));
  }
  cuboid(g, sx, u0, u1, v0, v1, h - slab, h, wood, tint(wood, 0.3));
  onPlan(g, sx, h, () => {
    // khăn lót góc / tấm trải giữa bàn
    rect(g, u0 + 16, v0 + 16, u1 - u0 - 32, v1 - v0 - 32, tint(room.fabric, 0.58), 12);
    rect(g, u0 + 22, v0 + 22, u1 - u0 - 44, v1 - v0 - 44, tint(room.fabric, 0.72), 9);
  });
}

/* ---------- dựng cả phòng ---------- */

function sunlight(g: G, room: RoomDef, sx: number, side: 'left' | 'right') {
  const { s0, s1, sill, top } = WIN;
  const p = (s: number, d: number, z: number) => (side === 'right' ? project(s, d, z, sx) : project(d, s, z, sx));
  const near = [p(s0, 2, sill), p(s1, 2, sill), p(s1, 2, top), p(s0, 2, top)];
  const floor = [p(s0 + 50, 70, 0), p(s1 + 56, 70, 0), p(s1 + 110, 200, 0), p(s0 + 104, 200, 0)];
  g.save();
  g.globalCompositeOperation = 'screen';
  const beam = g.createLinearGradient(near[0][0], near[0][1], floor[2][0], floor[2][1]);
  beam.addColorStop(0, `rgba(${room.beam},0.28)`);
  beam.addColorStop(1, `rgba(${room.beam},0.02)`);
  poly(g, [near[3], near[2], floor[2], floor[3]], beam, null);
  poly(g, floor, `rgba(${room.beam},0.22)`, null);
  g.restore();
}

/** Phần tĩnh: tường, cửa sổ, sàn, thảm, nội thất. `sx` giãn ngang theo màn; `furniture` = false chỉ dựng vỏ phòng. */
export function drawIsoRoom(g: G, room: RoomDef, layout: Layout, view: View, sx = 1, furniture = true) {
  g.save();
  g.beginPath();
  g.rect(view.x, view.y, view.w, view.h);
  g.clip();
  const winAxis = layout.window === 'right' ? 'u' : 'v';
  wall(g, room, sx, 'v');
  wall(g, room, sx, 'u');
  windowAndCurtains(g, room, sx, winAxis);
  wallDecor(g, room, sx, winAxis === 'u' ? 'v' : 'u');

  // sàn phối cảnh
  g.save();
  onPlan(g, sx, 0, () => {
    g.beginPath();
    g.rect(0, 0, 900, 900);
    g.clip();
    drawFloor(g, room, 800, 800, 0.95);
    for (const [w, h] of [[900, 16], [16, 900]]) {
      for (const k of [1, 0.6, 0.3]) rect(g, 0, 0, w === 16 ? w * k : w, h === 16 ? h * k : h, 'rgba(70,40,30,0.07)');
    }
    g.translate(MID + 14, MID + 14);
    const big = room.rug === 'round_jute' || room.rug === 'fan_round' || room.rug === 'light_segments';
    drawRug(g, room, big ? 138 : 128, big ? 138 : 112, 1);
  });
  g.restore();

  if (furniture) {
    for (const p of layout.pieces) {
      if (p.side === 'center') centerPiece(g, room, sx, p);
      else sidePiece(g, room, sx, p);
    }
  }
  sunlight(g, room, sx, layout.window);
  g.restore();
}

/* ---------- vật chứa ---------- */

/**
 * Tủ ngăn kéo / hộp quà / túi rút đứng tại (x, y), vẽ đúng góc phòng. `open` 0..1.
 * Tủ bên trái quay mặt sang phải và ngược lại, nên ngăn kéo trượt vào giữa phòng.
 */
export function drawStash(g: G, room: RoomDef, kind: ContainerKind, x: number, y: number, open: number) {
  g.save();
  g.translate(x, y);
  const toRight = x < CORNER.x;
  // khối hộp nhỏ quanh gốc: a = chiều sâu theo hướng mặt tiền, b = bề ngang
  const A: Pt = toRight ? [CA, SA] : [-CA, SA];
  const B: Pt = toRight ? [-CA, SA] : [CA, SA];
  const q = (a: number, b: number, z: number): Pt => [A[0] * a + B[0] * b, A[1] * a + B[1] * b - z + 16];
  const block = (a0: number, a1: number, b0: number, b1: number, z0: number, z1: number, color: string, top = tint(color, 0.22)) => {
    poly(g, [q(a1, b0, z0), q(a1, b1, z0), q(a1, b1, z1), q(a1, b0, z1)], color);
    poly(g, [q(a0, b1, z0), q(a1, b1, z0), q(a1, b1, z1), q(a0, b1, z1)], tint(color, -0.18));
    poly(g, [q(a0, b0, z1), q(a1, b0, z1), q(a1, b1, z1), q(a0, b1, z1)], top);
  };
  oval(g, 0, 20, 36, 14, 'rgba(60,35,30,0.2)');
  const wood = room.wood;
  if (kind === 'drawer') {
    block(-19, 18, -20, 20, 0, 36, wood);
    const d = open * 25;
    // khoang tối phía sau ngăn kéo, có ánh đèn ấm ló ra khi mở
    poly(g, [q(18, -17, 18), q(18, 17, 18), q(18, 17, 32), q(18, -17, 32)], tint(wood, -0.55));
    poly(g, [q(18, -17, 4), q(18, 17, 4), q(18, 17, 15), q(18, -17, 15)], tint(wood, 0.08));
    if (open > 0) {
      const [lx, ly] = q(20, 0, 26);
      const glow = g.createRadialGradient(lx, ly, 0, lx, ly, 30);
      glow.addColorStop(0, `rgba(255,224,130,${0.85 * open})`);
      glow.addColorStop(1, 'rgba(255,224,130,0)');
      g.fillStyle = glow;
      g.fillRect(lx - 30, ly - 30, 60, 60);
      // thùng ngăn kéo trượt ra
      poly(g, [q(18, -17, 20), q(18 + d, -17, 20), q(18 + d, 17, 20), q(18, 17, 20)], tint(wood, -0.25));
      poly(g, [q(18, 17, 20), q(18 + d, 17, 20), q(18 + d, 17, 30), q(18, 17, 30)], tint(wood, -0.1));
      poly(g, [q(18, -17, 20), q(18 + d, -17, 20), q(18 + d, -17, 30), q(18, -17, 30)], tint(wood, 0.05));
    }
    poly(g, [q(18 + d, -18, 17), q(18 + d, 18, 17), q(18 + d, 18, 33), q(18 + d, -18, 33)], tint(wood, 0.18));
    for (const [z, out] of [[25, d], [9.5, 0]]) {
      poly(g, [q(19 + out, -6, z - 2), q(19 + out, 6, z - 2), q(19 + out, 6, z + 2), q(19 + out, -6, z + 2)], '#fff0c4');
    }
    block(-21, 20, -22, 22, 36, 40, wood, tint(wood, 0.34));
  } else if (kind === 'box') {
    const paper = tint(room.fabric, 0.18);
    block(-19, 19, -19, 19, 0, 26, paper, tint(paper, -0.4));
    if (open > 0) oval(g, 0, -10, 20, 9, `rgba(255,230,140,${0.85 * open})`);
    poly(g, [q(19, -4, 0), q(19, 4, 0), q(19, 4, 26), q(19, -4, 26)], '#fff0c4');
    poly(g, [q(-4, 19, 0), q(4, 19, 0), q(4, 19, 26), q(-4, 19, 26)], '#f4e0b0');
    g.save();
    // nắp hộp bật lên rồi ngả ra sau
    g.translate(-open * (toRight ? 22 : -22), -open * 20);
    g.rotate(open * (toRight ? -0.5 : 0.5));
    block(-21, 21, -21, 21, 26, 34, paper, tint(paper, 0.3));
    for (const [a, b] of [[4, 21], [21, 4]]) poly(g, [q(-a, -b, 34.5), q(a, -b, 34.5), q(a, b, 34.5), q(-a, b, 34.5)], '#fff0c4', null);
    for (const dir of [-1, 1]) oval(g, dir * 8, -23, 9, 5, '#fff0c4', dir * 0.5);
    oval(g, 0, -21, 4, 4, '#f4d78e');
    g.restore();
  } else {
    // túi rút dây bằng vải phòng
    const cloth = tint(room.fabric, 0.1);
    const sag = open * 14;
    g.fillStyle = cloth;
    g.strokeStyle = LINE;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-14, -18 + sag);
    g.bezierCurveTo(-34, -2 + sag, -36, 22, 0, 24);
    g.bezierCurveTo(36, 22, 34, -2 + sag, 14, -18 + sag);
    g.lineTo(20 + open * 8, -31 + sag);
    g.quadraticCurveTo(0, -23 + sag, -20 - open * 8, -31 + sag);
    g.closePath();
    g.fill();
    g.stroke();
    oval(g, -12, 2 + sag / 2, 8, 13, 'rgba(255,255,255,0.28)', 0.5);
    oval(g, 15, 8, 9, 12, 'rgba(70,35,50,0.12)', -0.4);
    if (open > 0.3) oval(g, 0, -24 + sag, 17, 6, tint(cloth, -0.5));
    else rect(g, -16, -20, 32, 6, '#fff0c4', 3, LINE);
  }
  g.restore();
}

/** vỏ phòng thu nhỏ vừa khung (w×h) cho bản đồ, màn Title và Intro */
export function drawRoomCard(g: G, room: RoomDef, layout: Layout, w: number, h: number, crop: View, furniture = true) {
  const k = Math.max(w / crop.w, h / crop.h);
  g.save();
  g.translate(w / 2 - (crop.x + crop.w / 2) * k, h / 2 - (crop.y + crop.h / 2) * k);
  g.scale(k, k);
  drawIsoRoom(g, room, layout, { x: crop.x + crop.w / 2 - w / 2 / k, y: crop.y + crop.h / 2 - h / 2 / k, w: w / k, h: h / k }, 1, furniture);
  g.restore();
}
