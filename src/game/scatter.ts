// Rải đồ tự nhiên lên các mặt phẳng của phòng: lớp đáy giãn đều (best-candidate + relaxation), lớp trên gối lệch lên lớp dưới.
import { inside, onSurface, type Pt, type Surface } from './roomLayout';

/** kích thước chuẩn của một món (đơn vị thế giới), mỗi món co giãn nhẹ quanh số này */
export const ITEM_SIZE = 48;
/** điểm tì của món, tính từ tâm theo cỡ */
export const FOOT = 0.32;
/** vùng đặt tâm món */
export const SAFE = { x0: 33, x1: 327, y0: 45, y1: 455 };
/** vật chứa: chỉ nhỉnh hơn món đồ một chút */
export const BOX_W = 66;
export const BOX_H = 60;
/** đồ trong vật chứa bung ra thành cụm ba món quanh nó */
export const INSIDE_SIZE = 42;
export const INSIDE_SPOTS = [[-21, -15], [21, -15], [0, 20]];

export interface Spot {
  x: number;
  y: number;
  size: number;
  layer: number;
  /** mặt phẳng đang nằm (chỉ số trong layout) */
  surface?: number;
}
interface Box {
  x: number;
  y: number;
}

/** phần diện tích của a bị hình vuông b đè lên */
export function overlap(a: Spot, b: Spot): number {
  const h = (a.size + b.size) / 2;
  const w = Math.max(0, Math.min(h - Math.abs(a.x - b.x), a.size, b.size));
  const t = Math.max(0, Math.min(h - Math.abs(a.y - b.y), a.size, b.size));
  return (w * t) / (a.size * a.size);
}

/** phần của `it` bị các món tầng trên che (lưới 10×10, giống engine) */
export function covered(it: Spot, others: Spot[]): number {
  const above = others.filter((o) => o.layer > it.layer && overlap(it, o) > 0);
  if (!above.length) return 0;
  let n = 0;
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      const px = it.x + ((i + 0.5) / 10 - 0.5) * it.size;
      const py = it.y + ((j + 0.5) / 10 - 0.5) * it.size;
      if (above.some((o) => Math.abs(px - o.x) <= o.size / 2 && Math.abs(py - o.y) <= o.size / 2)) n++;
    }
  }
  return n / 100;
}

/** chừa cả thân tủ phía trên ngăn kéo */
const blocked = (x: number, y: number, boxes: Box[]) => boxes.some((c) => Math.abs(x - c.x) < 54 && y - c.y > -58 && y - c.y < 50);
const size = (r: () => number) => ITEM_SIZE * (0.94 + r() * 0.14);

/** điểm chạm mặt phẳng của món: gần đáy hình */
export const footOf = (it: Spot): Pt => [it.x, it.y + it.size * FOOT];
/** phần thân món (tính theo cỡ, từ tâm) không được chồm lên mặt trước của nội thất */
const BODY: Pt[] = [[-0.26, -0.18], [0.26, -0.18], [0, -0.3], [-0.3, 0.08], [0.3, 0.08]];
/** cả ba điểm ở đáy món đều phải nằm trên mặt phẳng; món dưới sàn còn phải đứng rời khỏi tủ, giường */
export const rests = (it: Spot, s: Surface) =>
  [-0.18, 0, 0.18].every((k) => onSurface([it.x + it.size * k, it.y + it.size * FOOT], s)) &&
  !s.holes.some((hole) => BODY.some(([dx, dy]) => inside([it.x + it.size * dx, it.y + it.size * dy], hole)));

/** khác mặt phẳng thì không được đè nhau, để món dưới sàn không xuyên qua cạnh tủ/giường */
const clashes = (a: Spot, b: Spot) => {
  const o = Math.max(overlap(a, b), overlap(b, a));
  return o > (a.layer === b.layer ? 0.1 : 0);
};

/** `count` món, trong đó `base` món nằm sát mặt phẳng; không xếp được thì trả null */
export function scatter(count: number, base: number, maxHeight: number, surfaces: Surface[], boxes: Box[], r: () => number): Spot[] | null {
  const out: Spot[] = [];
  const bounds = surfaces.map((s) => {
    const xs = s.poly.map((p) => p[0]);
    const ys = s.poly.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  const inSafe = (p: { x: number; y: number }) => p.x >= SAFE.x0 && p.x <= SAFE.x1 && p.y >= SAFE.y0 && p.y <= SAFE.y1;
  const fits = (it: Spot) => inSafe(it) && !blocked(it.x, it.y, boxes) && rests(it, surfaces[it.surface!]);
  // chỉ tiêu cho mặt tủ/bàn/giường trước, còn lại xuống sàn
  const plan = surfaces.flatMap((s, i) => Array<number>(s.quota).fill(i));
  const floor = surfaces.length - 1;

  for (let i = 0; i < base; i++) {
    let best: Spot | null = null;
    let score = -1;
    const want = plan[i] ?? floor;
    // mặt được chỉ định đã kín thì xuống sàn
    for (const surface of want === floor ? [floor] : [want, floor]) {
      const b = bounds[surface];
      const sz = size(r);
      for (let k = 0, found = 0; k < 300 && found < 50; k++) {
        const it: Spot = { x: b.x0 + r() * (b.x1 - b.x0), y: b.y0 + r() * (b.y1 - b.y0) - sz * FOOT, size: sz, layer: 0, surface };
        if (!fits(it)) continue;
        if (out.some((o) => (o.surface === surface ? overlap(o, it) > 0.14 || overlap(it, o) > 0.14 : clashes(o, it)))) continue;
        found++;
        const edge = Math.min(it.x - SAFE.x0, SAFE.x1 - it.x);
        const s = Math.min(edge * 2 + 66, ...out.map((o) => Math.hypot(o.x - it.x, o.y - it.y)));
        if (s > score) [best, score] = [it, s];
      }
      if (best) break;
    }
    if (!best) return null;
    out.push(best);
  }
  // đẩy các cặp còn sát nhau ra xa, không rời mặt phẳng của mình
  for (let n = 0; n < 30; n++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        if (d >= 56) continue;
        const push = (56 - d) / 4 / d;
        for (const [p, dir] of [[a, -1], [b, 1]] as const) {
          const next = { ...p, x: p.x + (b.x - a.x) * push * dir, y: p.y + (b.y - a.y) * push * dir };
          if (fits(next) && !out.some((q) => q !== p && q.surface !== p.surface && clashes(q, next))) [p.x, p.y] = [next.x, next.y];
        }
      }
    }
  }
  if (out.some((a, i) => out.some((b, j) => j > i && overlap(a, b) > 0.18))) return null;

  const hasChild = new Set<Spot>();
  while (out.length < count) {
    let best: { it: Spot; parent: Spot } | null = null;
    let score = -1;
    let found = 0;
    for (let k = 0; k < 600 && found < 14; k++) {
      const free = out.filter((p) => p.layer < maxHeight - 1 && !hasChild.has(p));
      const pool = free.length && r() < 0.85 ? free : out.filter((p) => p.layer < maxHeight - 1);
      if (!pool.length) return null;
      const parent = pool[Math.floor(r() * pool.length)];
      // phần lớn đè đủ để khóa món dưới, số còn lại chỉ gối mép
      const lock = r() < 0.85;
      const angle = r() * Math.PI * 2;
      const dist = parent.size * (0.45 + r() * 0.4);
      const it: Spot = { x: parent.x + Math.cos(angle) * dist, y: parent.y + Math.sin(angle) * dist, size: size(r), layer: parent.layer + 1, surface: parent.surface };
      if (!fits(it)) continue;
      const own = overlap(parent, it);
      if (lock ? own < 0.4 || own > 0.48 : own < 0.26 || own > 0.36) continue;
      const all = [...out, it];
      const bad = out.some((q) => {
        if (q.surface !== it.surface) return clashes(q, it);
        if (q.layer === it.layer) return overlap(q, it) > 0.18 || overlap(it, q) > 0.18;
        const [low, high] = q.layer < it.layer ? [q, it] : [it, q];
        const o = overlap(low, high);
        return o > 0.48 || (o > 0 && covered(low, all) > 0.6);
      });
      if (bad) continue;
      found++;
      const s = Math.min(...out.filter((q) => q !== parent).map((q) => Math.hypot(q.x - it.x, q.y - it.y)));
      if (s > score) [best, score] = [{ it, parent }, s];
    }
    if (!best) return null;
    out.push(best.it);
    hasChild.add(best.parent);
  }
  return out;
}

/**
 * Giãn ngang theo khung rộng (iPad): dời cả cụm như một khối nên món nào đè món nào, đè bao nhiêu, giữ nguyên.
 * `nodes` gồm món trên sàn và vật chứa (layer -1). Trả về độ dời x của từng phần tử.
 */
export function spread(nodes: Spot[], sx: number): number[] {
  const root = nodes.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  const join = (i: number, j: number) => void (root[find(i)] = find(j));
  const pairs = nodes.flatMap((a, i) => nodes.slice(i + 1).map((b, j) => [i, i + 1 + j, Math.max(overlap(a, b), overlap(b, a))] as const));
  for (const [i, j, o] of pairs) if (o > 0 && nodes[i].layer !== nodes[j].layer) join(i, j);
  for (;;) {
    const sum = new Map<number, [number, number]>();
    nodes.forEach((n, i) => {
      const [total, count] = sum.get(find(i)) ?? [0, 0];
      sum.set(find(i), [total + n.x, count + 1]);
    });
    const shift = nodes.map((_, i) => {
      const [total, count] = sum.get(find(i))!;
      return (total / count - 180) * (sx - 1);
    });
    let merged = false;
    for (const [i, j, before] of pairs) {
      if (find(i) === find(j)) continue;
      const a = { ...nodes[i], x: nodes[i].x + shift[i] };
      const b = { ...nodes[j], x: nodes[j].x + shift[j] };
      // hai cụm bị ép lại gần nhau thì gộp làm một
      if (Math.max(overlap(a, b), overlap(b, a)) > before + 1e-9) {
        join(i, j);
        merged = true;
      }
    }
    if (!merged) return shift;
  }
}
