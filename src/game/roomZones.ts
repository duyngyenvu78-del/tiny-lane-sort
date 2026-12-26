// Bản đồ nội thất cố định của căn phòng: mọi chồng đồ đứng trên một mặt đỡ (kệ, quầy, bàn, giỏ, thảm).
// Dùng chung cho bộ sinh màn (vị trí) và roomThemes (vẽ đồ gỗ).

export type ZoneId = 'shelf' | 'counter' | 'table' | 'basket' | 'rug' | 'cabinet';

export interface Zone {
  id: Exclude<ZoneId, 'cabinet'>;
  x: number;
  w: number;
  /** đường mặt đỡ */
  surface: number;
}

export const ZONES: Zone[] = [
  { id: 'shelf', x: 0, w: 360, surface: 112 },
  { id: 'counter', x: 0, w: 360, surface: 222 },
  { id: 'table', x: 0, w: 212, surface: 332 },
  { id: 'basket', x: 216, w: 144, surface: 332 },
  { id: 'rug', x: 0, w: 360, surface: 442 },
];

export const ITEM_SIZE = 50;
/** tâm món đáy nằm cao hơn mặt đỡ chừng này */
export const FOOT = 22;
/** mỗi tầng chồng nhô lên RISE và lệch ngang LEAN: món trên che khoảng nửa món dưới */
export const RISE = 18;
export const LEAN = 11;
/** chỗ đặt tủ: hai góc dưới, hai góc trên (chỉ chiếm hàng thảm và hàng kệ) */
export const BOX_W = 112;
export const BOX_H = 88;
export const BOX_SPOTS = [
  { x: 62, y: 398 },
  { x: 298, y: 398 },
  { x: 62, y: 68 },
  { x: 298, y: 68 },
];

export interface Anchor {
  x: number;
  y: number;
  zone: Exclude<ZoneId, 'cabinet'>;
  /** độ lệch ngang của hàng này */
  lean: number;
}

/** các chỗ đặt chồng đồ còn trống sau khi trừ chỗ tủ */
export function anchorsFor(boxes: { x: number; y: number; w: number; h: number }[]): Anchor[] {
  const out: Anchor[] = [];
  for (const surface of [112, 222, 332, 442]) {
    const y = surface - FOOT;
    if (surface === 332) {
      for (const x of [40, 106, 172]) out.push({ x, y, zone: 'table', lean: LEAN });
      for (const x of [256, 316]) out.push({ x, y, zone: 'basket', lean: LEAN });
      continue;
    }
    const near = boxes.filter((c) => Math.abs(c.y - y) < c.h / 2 + 40);
    const left = near.some((c) => c.x < 180);
    const right = near.some((c) => c.x > 180);
    const lo = left ? 148 : 40;
    const hi = right ? 212 : 320;
    const n = left && right ? 2 : Math.floor((hi - lo) / (left || right ? 57 : 66)) + 1;
    const zone = surface === 112 ? 'shelf' : surface === 222 ? 'counter' : 'rug';
    for (let i = 0; i < n; i++) out.push({ x: lo + (i * (hi - lo)) / (n - 1), y, zone, lean: left || right ? 5 : LEAN });
  }
  return out;
}
