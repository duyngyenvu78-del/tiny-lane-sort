// Hình học phòng góc isometric: đồ nội thất và các mặt phẳng đặt đồ. Thuần toán (bộ sinh màn, solver và canvas dùng chung).
// Toạ độ sàn (u, v): u chạy dọc chân tường phải, v dọc chân tường trái; z là độ cao.

export const CORNER = { x: 180, y: 112 };
export const CA = 0.9;
export const SA = 0.438;

export type Pt = [number, number];

/** chiếu (u, v, z) ra toạ độ thế giới; `sx` giãn ngang cả phòng trên màn rộng */
export const project = (u: number, v: number, z = 0, sx = 1): Pt => [CORNER.x + (u - v) * CA * sx, CORNER.y + (u + v) * SA - z];

/** đồ quầy tiệm: tủ ngăn kéo, quầy, tủ kính, kệ, bàn dài, quầy bậc */
export type SideKind = 'chest' | 'counter' | 'case' | 'shelf' | 'bookshelf' | 'bench' | 'steps';
export type CenterKind = 'roundTable' | 'lowTable' | 'desk' | 'cloth' | 'wheel';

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

/** bậc trên của quầy bậc lùi vào chừng này so với mặt tiền */
export const STEP = 14;

/** phần mặt trên thật sự đặt được đồ (quầy bậc chỉ có bậc trên) */
export const topOf = (p: Piece): Piece =>
  p.kind !== 'steps' ? p : p.side === 'left' ? { ...p, u1: p.u1 - STEP } : { ...p, v1: p.v1 - STEP };

/** chậu cây nép ở góc tường sau quầy: chỗ cấm đặt đồ */
export const PLANT: Piece = { kind: 'lowTable', side: 'center', u0: 14, u1: 46, v0: 14, v1: 46, h: 44 };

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
    const poly = footprint(topOf(p), p.h);
    const xs = poly.map((q) => q[0]);
    const ys = poly.map((q) => q[1]);
    const area = ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))) / (isRound(p) ? 1.3 : 2);
    return { id: `${p.side}-${p.kind}-${i}`, poly, holes: [], quota: Math.max(1, Math.round(area / 4400)), tilt: 0.55 };
  });
  const holes = [...pieces, PLANT].map((p) => hull([...footprint(p, 0), ...footprint(p, p.h)]));
  return [...tops, { id: 'floor', poly: floor, holes, quota: 0, tilt: 1 }];
}

type Plan = { window: 'left' | 'right'; pieces: Piece[] };

/** quầy sát tường: từ mép góc (60) ra ngoài, sâu 60 để đủ đặt một cụm đồ */
const L = (kind: SideKind, h: number, to = 170, depth = 60) => side('left', kind, 60, to, depth, h);
const R = (kind: SideKind, h: number, to = 170, depth = 60) => side('right', kind, 60, to, depth, h);

/** 9 quầy tiệm thiết kế */
const PLANS: Plan[] = [
  // Tiệm Bánh Sớm: quầy bánh, tủ kính nhỏ, bàn tròn
  { window: 'right', pieces: [L('counter', 40), R('case', 30), center('roundTable', 146, 146, 32)] },
  // Góc Trà & Sách: quầy pha trà, kệ trà, bàn trà thấp
  { window: 'right', pieces: [L('counter', 42), R('bookshelf', 50, 166), center('lowTable', 150, 118, 22)] },
  // Sạp Hoa & Gốm: quầy bậc ngoài hiên, kệ đất nung, bàn gói hoa
  { window: 'right', pieces: [L('steps', 40, 170, 66), R('shelf', 34), center('desk', 150, 118, 30)] },
  // Quán Cà Phê Mưa: tủ kéo cà phê, quầy pha chế, bàn tròn
  { window: 'left', pieces: [L('chest', 36), R('counter', 44), center('roundTable', 142, 142, 34)] },
  // Quầy Bếp & Đèn Lồng: tủ bếp, kệ gia vị, bàn phủ khăn
  { window: 'right', pieces: [L('chest', 40), R('shelf', 44, 160), center('cloth', 140, 120, 32)] },
  // Xưởng Gốm: kệ gốm, tủ dụng cụ, bàn làm gốm rộng
  { window: 'left', pieces: [L('shelf', 46, 160), R('chest', 38), center('wheel', 162, 122, 32)] },
  // Quầy Kem & Bưu Thiếp: tủ kem thấp, quầy gỗ tẩy trắng, bàn tròn thấp
  { window: 'right', pieces: [L('case', 34), R('counter', 36), center('roundTable', 148, 148, 24)] },
  // Sạp Vỏ Ốc: rương cổ, kệ góc, bàn trưng bày thấp
  { window: 'left', pieces: [L('chest', 42), R('shelf', 30), center('lowTable', 154, 126, 22)] },
  // Quầy Hạt Giống: bàn ươm cây, tủ hạt giống, bàn mây
  { window: 'right', pieces: [L('bench', 40), R('chest', 42, 166), center('roundTable', 146, 146, 28)] },
];

/** màn vô tận: seed kề nhau lệch 31 (≡ 1 mod 5) nên đồ giữa tiệm luôn đổi */
function procedural(seed: number): Plan {
  const s = Math.abs(Math.floor(seed));
  const sides: SideKind[] = ['chest', 'counter', 'case', 'shelf', 'bench'];
  const kind = (['roundTable', 'lowTable', 'desk', 'cloth', 'wheel'] as const)[s % 5];
  const mid = kind === 'roundTable' ? center(kind, 142, 142, 32) : kind === 'lowTable' ? center(kind, 150, 118, 22) : center(kind, 150, 118, 32);
  const left = sides[(s >> 2) % 5];
  const right = sides[((s >> 2) + 2 + (s % 3)) % 5];
  const high = (k: SideKind) => (k === 'case' || k === 'shelf' ? 34 : 42);
  return { window: (s >> 1) % 2 ? 'left' : 'right', pieces: [L(left, high(left)), R(right, high(right)), mid] };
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
