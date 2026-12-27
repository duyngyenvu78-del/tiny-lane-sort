// Rải đồ tự nhiên trên sàn phòng: lớp đáy giãn đều (best-candidate + relaxation), lớp trên gối lệch lên lớp dưới.

/** kích thước chuẩn của một món (đơn vị thế giới), mỗi món co giãn nhẹ quanh số này */
export const ITEM_SIZE = 50;
/** vùng đặt tâm món */
export const SAFE = { x0: 33, x1: 327, y0: 45, y1: 445 };
/** vật chứa: chỉ nhỉnh hơn món đồ một chút */
export const BOX_W = 66;
export const BOX_H = 60;
export const BOX_SPOTS = [
  { x: 68, y: 78 }, { x: 292, y: 78 }, { x: 68, y: 424 }, { x: 292, y: 424 }, { x: 62, y: 252 }, { x: 298, y: 252 },
];
/** đồ trong vật chứa bung ra thành cụm ba món quanh nó */
export const INSIDE_SIZE = 42;
export const INSIDE_SPOTS = [[-21, -15], [21, -15], [0, 20]];

export interface Spot {
  x: number;
  y: number;
  size: number;
  layer: number;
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

const blocked = (x: number, y: number, boxes: Box[]) => boxes.some((c) => Math.abs(x - c.x) < 54 && Math.abs(y - c.y) < 50);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const size = (r: () => number) => ITEM_SIZE * (0.94 + r() * 0.14);

/** `count` món, trong đó `base` món nằm sát sàn; không xếp được thì trả null */
export function scatter(count: number, base: number, maxHeight: number, boxes: Box[], r: () => number): Spot[] | null {
  const out: Spot[] = [];
  const random = () => ({ x: SAFE.x0 + r() * (SAFE.x1 - SAFE.x0), y: SAFE.y0 + r() * (SAFE.y1 - SAFE.y0) });
  for (let i = 0; i < base; i++) {
    let best: { x: number; y: number } | null = null;
    let score = -1;
    for (let k = 0; k < 60; k++) {
      const p = random();
      if (blocked(p.x, p.y, boxes)) continue;
      const edge = Math.min(p.x - SAFE.x0, SAFE.x1 - p.x, p.y - SAFE.y0, SAFE.y1 - p.y);
      const s = Math.min(edge * 2 + 66, ...out.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
      if (s > score) [best, score] = [p, s];
    }
    if (!best) return null;
    out.push({ ...best, size: size(r), layer: 0 });
  }
  // đẩy các cặp còn sát nhau ra xa
  for (let n = 0; n < 40; n++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        if (d >= 54) continue;
        const push = (54 - d) / 4 / d;
        for (const [p, dir] of [[a, -1], [b, 1]] as const) {
          const x = clamp(p.x + (b.x - a.x) * push * dir, SAFE.x0, SAFE.x1);
          const y = clamp(p.y + (b.y - a.y) * push * dir, SAFE.y0, SAFE.y1);
          if (!blocked(x, y, boxes)) [p.x, p.y] = [x, y];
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
    for (let k = 0; k < 500 && found < 14; k++) {
      const free = out.filter((p) => p.layer < maxHeight - 1 && !hasChild.has(p));
      const pool = free.length && r() < 0.85 ? free : out.filter((p) => p.layer < maxHeight - 1);
      if (!pool.length) return null;
      const parent = pool[Math.floor(r() * pool.length)];
      // phần lớn đè đủ để khóa món dưới, số còn lại chỉ gối mép
      const lock = r() < 0.85;
      const angle = r() * Math.PI * 2;
      const dist = parent.size * (0.45 + r() * 0.4);
      const it: Spot = { x: parent.x + Math.cos(angle) * dist, y: parent.y + Math.sin(angle) * dist, size: size(r), layer: parent.layer + 1 };
      if (it.x < SAFE.x0 || it.x > SAFE.x1 || it.y < SAFE.y0 || it.y > SAFE.y1 || blocked(it.x, it.y, boxes)) continue;
      const own = overlap(parent, it);
      if (lock ? own < 0.4 || own > 0.48 : own < 0.26 || own > 0.36) continue;
      const all = [...out, it];
      const bad = out.some((q) => {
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
