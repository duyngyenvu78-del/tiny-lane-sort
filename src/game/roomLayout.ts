// Hình học phòng góc isometric: đồ nội thất và các mặt phẳng đặt đồ. Thuần toán (bộ sinh màn, solver và canvas dùng chung).
// Toạ độ sàn (u, v): u chạy dọc chân tường phải, v dọc chân tường trái; z là độ cao.

export const CORNER = { x: 180, y: 112 };
export const CA = 0.9;
export const SA = 0.438;

export type Pt = [number, number];

/** chiếu (u, v, z) ra toạ độ thế giới; `sx` giãn ngang cả phòng trên màn rộng */
export const project = (u: number, v: number, z = 0, sx = 1): Pt => [CORNER.x + (u - v) * CA * sx, CORNER.y + (u + v) * SA - z];

export type SideKind = 'chest' | 'counter' | 'shelf' | 'bookshelf' | 'bench';
export type CenterKind = 'bed' | 'daybed' | 'roundTable' | 'lowTable' | 'desk';

export interface Piece {
  kind: SideKind | CenterKind;
  side: 'left' | 'right' | 'center';
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  h: number;
}

export interface Surface {
  id: string;
  poly: Pt[];
  holes: Pt[][];
  /** số món đáy tối thiểu muốn đặt lên; 0 = sàn, nhận phần còn lại */
  quota: number;
  /** hệ số nghiêng: mặt bàn/tủ nghiêng ít hơn sàn */
  tilt: number;
}

export interface Layout {
  pieces: Piece[];
  window: 'left' | 'right';
  surfaces: Surface[];
}

/** tâm chân đồ giữa phòng (u = v) */
export const MID = 196;

const side = (where: 'left' | 'right', kind: SideKind, from: number, to: number, depth: number, h: number): Piece =>
  where === 'left' ? { kind, side: where, u0: 0, u1: depth, v0: from, v1: to, h } : { kind, side: where, u0: from, u1: to, v0: 0, v1: depth, h };

const center = (kind: CenterKind, su: number, sv: number, h: number): Piece => ({
  kind,
  side: 'center',
  u0: MID - su / 2,
  u1: MID + su / 2,
  v0: MID - sv / 2,
  v1: MID + sv / 2,
  h,
});

export const isRound = (p: Piece) => p.kind === 'roundTable';

/** viền mặt (ở độ cao z) của một món nội thất */
export function footprint(p: Piece, z: number, sx = 1): Pt[] {
  if (isRound(p)) {
    const r = (p.u1 - p.u0) / 2;
    return Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return project(p.u0 + r + Math.cos(a) * r, p.v0 + r + Math.sin(a) * r, z, sx);
    });
  }
  return [project(p.u0, p.v0, z, sx), project(p.u1, p.v0, z, sx), project(p.u1, p.v1, z, sx), project(p.u0, p.v1, z, sx)];
}

/** bao lồi (chuỗi đơn điệu) */
function hull(points: Pt[]): Pt[] {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Pt[]) => {
    const out: Pt[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half(pts.reverse())];
}

export function inside([x, y]: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

export const onSurface = (p: Pt, s: Surface) => inside(p, s.poly) && !s.holes.some((h) => inside(p, h));

/** đường chân tường tại hoành độ x */
export const wallBase = (x: number) => CORNER.y + (Math.abs(x - CORNER.x) * SA) / CA;

const FLOOR_END = 486;

function surfacesOf(pieces: Piece[]): Surface[] {
  const floor: Pt[] = [[12, wallBase(12) + 12], [180, CORNER.y + 12], [348, wallBase(348) + 12], [348, FLOOR_END], [12, FLOOR_END]];
  const tops = pieces.map((p, i): Surface => {
    const poly = footprint(p, p.h);
    const xs = poly.map((q) => q[0]);
    const ys = poly.map((q) => q[1]);
    const area = ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))) / (isRound(p) ? 1.3 : 2);
    return { id: `${p.side}-${p.kind}-${i}`, poly, holes: [], quota: Math.max(1, Math.round(area / 4400)), tilt: 0.55 };
  });
  return [...tops, { id: 'floor', poly: floor, holes: pieces.map((p) => hull([...footprint(p, 0), ...footprint(p, p.h)])), quota: 0, tilt: 1 }];
}

type Plan = { window: 'left' | 'right'; pieces: Piece[] };

/** 9 phòng thiết kế */
const PLANS: Plan[] = [
  // tiệm bánh: quầy gỗ, kệ bánh thấp, bàn tròn
  { window: 'right', pieces: [side('left', 'counter', 56, 152, 56, 42), side('right', 'shelf', 56, 150, 48, 30), center('roundTable', 134, 134, 34)] },
  // trà & sách: tủ sách, tủ chén, bàn trà thấp
  { window: 'right', pieces: [side('left', 'bookshelf', 56, 138, 46, 54), side('right', 'chest', 56, 148, 52, 38), center('lowTable', 138, 108, 22)] },
  // phòng ngủ: tủ ngăn kéo, kệ sách, giường
  { window: 'right', pieces: [side('left', 'chest', 56, 150, 56, 42), side('right', 'bookshelf', 56, 130, 44, 54), center('bed', 148, 112, 28)] },
  // cà phê mưa: quầy pha chế, tủ kéo, bàn tròn
  { window: 'left', pieces: [side('left', 'chest', 56, 148, 50, 36), side('right', 'counter', 56, 154, 56, 46), center('roundTable', 130, 130, 36)] },
  // bếp đèn lồng: tủ bếp, kệ gia vị, bàn ăn
  { window: 'right', pieces: [side('left', 'counter', 56, 162, 56, 42), side('right', 'shelf', 56, 136, 46, 46), center('desk', 126, 108, 34)] },
  // studio gốm: kệ gỗ, tủ dụng cụ, bàn làm việc rộng
  { window: 'left', pieces: [side('left', 'shelf', 56, 140, 48, 50), side('right', 'chest', 56, 156, 52, 38), center('desk', 160, 112, 34)] },
  // phòng học ven biển: bàn học dài, tủ kéo, daybed
  { window: 'right', pieces: [side('left', 'bench', 56, 168, 52, 38), side('right', 'chest', 56, 140, 52, 34), center('daybed', 160, 104, 26)] },
  // tiệm vỏ ốc: rương cổ, kệ góc, bàn trưng bày thấp
  { window: 'left', pieces: [side('left', 'chest', 56, 146, 54, 44), side('right', 'shelf', 56, 146, 48, 30), center('roundTable', 144, 144, 24)] },
  // nhà kính: bàn làm vườn, tủ hạt giống, bục cây
  { window: 'right', pieces: [side('left', 'bench', 56, 160, 52, 40), side('right', 'chest', 56, 140, 48, 46), center('roundTable', 140, 140, 28)] },
];

/** màn vô tận: seed kề nhau lệch 31 (≡ 1 mod 5) nên đồ giữa phòng luôn đổi */
function procedural(seed: number): Plan {
  const s = Math.abs(Math.floor(seed));
  const sides: SideKind[] = ['chest', 'counter', 'shelf', 'bookshelf', 'bench'];
  const kind = (['bed', 'roundTable', 'lowTable', 'desk', 'daybed'] as const)[s % 5];
  const mid =
    kind === 'bed' ? center(kind, 148, 112, 28) : kind === 'roundTable' ? center(kind, 136, 136, 32) : kind === 'lowTable' ? center(kind, 140, 108, 22) : kind === 'desk' ? center(kind, 148, 112, 34) : center(kind, 158, 104, 26);
  const L = sides[(s >> 2) % 5];
  const R = sides[((s >> 2) + 2 + (s % 3)) % 5];
  const high = (k: SideKind) => (k === 'bookshelf' ? 54 : k === 'shelf' ? 34 : 42);
  return { window: (s >> 1) % 2 ? 'left' : 'right', pieces: [side('left', L, 56, 148, 52, high(L)), side('right', R, 56, 148, 50, high(R)), mid] };
}

const cache = new Map<string, Layout>();

export function layoutFor(index: number, seed: number): Layout {
  const key = index < PLANS.length ? `${index}` : `s${seed}`;
  let hit = cache.get(key);
  if (!hit) {
    const plan = index < PLANS.length ? PLANS[index] : procedural(seed);
    hit = { ...plan, surfaces: surfacesOf(plan.pieces) };
    cache.set(key, hit);
  }
  return hit;
}

/** chỗ đặt vật chứa: tủ kéo sát tường, hộp và túi trên sàn phía trước */
export const SPOTS = {
  wallL: { x: 46, y: 262 },
  wallR: { x: 314, y: 262 },
  midL: { x: 46, y: 352 },
  midR: { x: 314, y: 352 },
  frontL: { x: 66, y: 442 },
  frontR: { x: 294, y: 442 },
};
export type SpotId = keyof typeof SPOTS;
export const SPOT_PREFS: Record<'drawer' | 'box' | 'curtain', SpotId[]> = {
  drawer: ['wallL', 'wallR', 'midL', 'midR', 'frontL', 'frontR'],
  box: ['frontR', 'frontL', 'midR', 'midL', 'wallR', 'wallL'],
  curtain: ['midR', 'midL', 'frontL', 'frontR', 'wallL', 'wallR'],
};
