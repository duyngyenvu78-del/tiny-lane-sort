// Xếp đồ thành cụm tự nhiên lên các mặt phẳng của phòng: cụm giãn đều, trong cụm lớp trên gối lệch lên lớp dưới.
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
const blocked = (x: number, y: number, boxes: Box[]) => boxes.some((c) => Math.abs(x - c.x) < 50 && y - c.y > -54 && y - c.y < 46);
const size = (r: () => number) => ITEM_SIZE * (0.94 + r() * 0.14);

/** điểm chạm mặt phẳng của món: gần đáy hình */
export const footOf = (it: Spot): Pt => [it.x, it.y + it.size * FOOT];
/** phần thân món (tính theo cỡ, từ tâm) không được chồm lên mặt trước của nội thất */
const BODY: Pt[] = [[-0.26, -0.18], [0.26, -0.18], [0, -0.3], [-0.3, 0.08], [0.3, 0.08]];
/** cả ba điểm ở đáy món đều phải nằm trên mặt phẳng; món dưới sàn còn phải đứng rời khỏi tủ, giường */
export const rests = (it: Spot, s: Surface) =>
  [-0.18, 0, 0.18].every((k) => onSurface([it.x + it.size * k, it.y + it.size * FOOT], s)) &&
  !s.holes.some((hole) => BODY.some(([dx, dy]) => inside([it.x + it.size * dx, it.y + it.size * dy], hole)));

/** hai cụm khác nhau phải hở nhau một khe để mắt quét dễ */
const GAP = 3;
const near = (a: Spot, b: Spot) => Math.abs(a.x - b.x) < (a.size + b.size) / 2 + GAP && Math.abs(a.y - b.y) < (a.size + b.size) / 2 + GAP;

export interface Heap {
  /** số món mỗi cụm (3..5) */
  pile: number;
  /** số tầng tối đa */
  layers: number;
}

/**
 * Xếp `count` món thành các cụm nhỏ trên mặt tủ, bàn, giường và sàn. Trong cụm, món trên đè lệch 25–48%
 * lên món dưới (không chồng cột); giữa các cụm luôn có khe hở. Không xếp được thì trả null.
 */
export function scatter(count: number, heap: Heap, surfaces: Surface[], boxes: Box[], r: () => number): Spot[] | null {
  const out: Spot[] = [];
  const bounds = surfaces.map((s) => {
    const xs = s.poly.map((p) => p[0]);
    const ys = s.poly.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  const floor = surfaces.length - 1;

  const fits = (it: Spot) => {
    if (it.x < SAFE.x0 || it.x > SAFE.x1 || it.y < SAFE.y0 || it.y > SAFE.y1 || blocked(it.x, it.y, boxes)) return false;
    const i = it.surface!;
    // món nằm sát mặt phẳng, và mọi món dưới sàn, phải đứng đúng chỗ; món gối trên cụm ở tủ/bàn được nhô cao
    if (it.layer === 0 || i === floor) return rests(it, surfaces[i]);
    const b = bounds[i];
    return it.x > b.x0 + it.size * 0.2 && it.x < b.x1 - it.size * 0.2 && it.y + it.size * FOOT < b.y1 && it.y + it.size * FOOT > b.y0 - 12;
  };

  // chỗ đứng được của một món đáy trên sàn, dò sẵn một lần
  const spots: [number, number][] = [];
  for (let x = SAFE.x0; x <= SAFE.x1; x += 6) {
    for (let y = SAFE.y0; y <= SAFE.y1; y += 6) if (fits({ x, y, size: ITEM_SIZE, layer: 0, surface: floor })) spots.push([x, y]);
  }
  if (!spots.length) return null;
  const clear = (it: Spot) => !out.some((q) => near(q, it));
  /** một món mới gối lên `parent` trong cụm `heapItems`; không hợp lệ thì null */
  const perch = (parent: Spot, heapItems: Spot[], apart: (it: Spot) => boolean): Spot | null => {
    const lock = r() < 0.85;
    // phần lớn gối lên phía trên: món dưới còn lộ mép trước, nhìn ra được hình
    const angle = r() < 0.6 ? -Math.PI * (0.1 + r() * 0.8) : r() * Math.PI * 2;
    const dist = parent.size * (0.4 + r() * 0.45);
    const it: Spot = { x: parent.x + Math.cos(angle) * dist, y: parent.y + Math.sin(angle) * dist, size: size(r), layer: parent.layer + 1, surface: parent.surface };
    const own = overlap(parent, it);
    if (lock ? own < 0.4 || own > 0.48 : own < 0.25 || own > 0.36) return null;
    if (!fits(it) || !apart(it)) return null;
    const all = [...heapItems, it];
    const bad = heapItems.some((q) => {
      if (q.layer === it.layer) return overlap(q, it) > 0.18 || overlap(it, q) > 0.18;
      const [low, high] = q.layer < it.layer ? [q, it] : [it, q];
      const o = overlap(low, high);
      // cỡ hai món lệch nhau nên phải xét cả chiều ngược lại, kẻo thành cặp gần khít
      return o > 0.48 || overlap(high, low) > 0.58 || (o > 0 && covered(low, all) > 0.6);
    });
    return bad ? null : it;
  };

  const grow = (n: number, surface: number): Spot[] | null => {
    const b = bounds[surface];
    const heapItems: Spot[] = [];
    const bases = n >= 5 || (n >= 4 && surface === floor && r() < 0.5) ? 2 : 1;
    for (let k = 0; k < 40 && heapItems.length < bases; k++) {
      const first = heapItems[0];
      const sz = size(r);
      let it: Spot;
      if (first) it = { x: first.x + (r() < 0.5 ? -1 : 1) * first.size * (0.84 + r() * 0.2), y: first.y + (r() - 0.5) * first.size * 0.5, size: sz, layer: 0, surface };
      else if (surface === floor) {
        const [x, y] = spots[Math.floor(r() * spots.length)];
        it = { x: x + (r() - 0.5) * 5, y: y + (r() - 0.5) * 5, size: sz, layer: 0, surface };
      } else it = { x: b.x0 + r() * (b.x1 - b.x0), y: b.y0 + r() * (b.y1 - b.y0) - sz * FOOT, size: sz, layer: 0, surface };
      if (fits(it) && clear(it) && !heapItems.some((q) => overlap(q, it) > 0.14 || overlap(it, q) > 0.14)) heapItems.push(it);
    }
    if (!heapItems.length) return null;
    for (let k = 0; k < 90 && heapItems.length < n; k++) {
      const open = heapItems.filter((p) => p.layer < heap.layers - 1);
      if (!open.length) break;
      const top = Math.max(...open.map((p) => p.layer));
      const pool = r() < 0.65 ? open.filter((p) => p.layer === top) : open;
      const it = perch(pool[Math.floor(r() * pool.length)], heapItems, clear);
      if (it) heapItems.push(it);
    }
    const deep = Math.max(...heapItems.map((p) => p.layer));
    return heapItems.length === n && deep >= Math.min(heap.layers - 1, n - 2) ? heapItems : null;
  };

  // quầy trái, quầy phải, rồi bàn giữa (đứng cuối danh sách mặt) hai lượt; còn món thì quầy được thêm một cụm
  const sides = Array.from({ length: Math.max(0, floor - 1) }, (_, i) => i);
  const tops = floor ? [...sides, floor - 1, floor - 1, ...sides] : [];
  const heapOf = new Map<Spot, number>();
  const commit = (made: Spot[]) => {
    const id = out.length;
    for (const it of made) heapOf.set(it, id);
    out.push(...made);
  };
  for (let guard = 0; out.length < count && guard < 24; guard++) {
    const left = count - out.length;
    let n = Math.min(left, heap.pile + (r() < 0.3 ? 1 : 0), 5);
    if (left - n === 1 || left - n === 2) n = left <= 5 ? left : n - 1;
    const wanted = tops.shift();
    let best: Spot[] | null = null;
    // mặt tủ chật thì cụm nhỏ lại; vẫn không vừa thì xuống sàn
    if (wanted !== undefined) for (let m = n; !best && m >= Math.min(3, n); m--) for (let k = 0; !best && k < 16; k++) best = grow(m, wanted);
    if (!best) {
      let score = -1;
      for (let m = n; !best && m >= Math.min(3, n); m--) {
        for (let k = 0, found = 0; k < 50 && found < 6; k++) {
          const made = grow(m, floor);
          if (!made) continue;
          found++;
          // cụm mới nằm càng xa các cụm cũ càng tốt
          const s = Math.min(999, ...out.map((q) => Math.hypot(q.x - made[0].x, q.y - made[0].y)));
          if (s > score) [best, score] = [made, s];
        }
      }
    }
    if (best) commit(best);
    else if (!tops.length) break;
  }
  // phòng đã kín chỗ cho cụm mới: gối thêm lên các cụm sẵn có. Lượt đầu giữ khe giữa các cụm;
  // vẫn thiếu thì cho hai cụm cùng mặt phẳng nối vào nhau, theo đúng luật đè lệch như trong một cụm
  for (let k = 0; out.length < count && k < 3000; k++) {
    const parent = out[Math.floor(r() * out.length)];
    if (parent.layer >= heap.layers - 1) continue;
    const id = heapOf.get(parent)!;
    const merge = k >= 900;
    const mates = out.filter((q) => (merge ? q.surface === parent.surface : heapOf.get(q) === id));
    if (!merge && mates.length >= 7) continue;
    const others = out.filter((q) => !mates.includes(q));
    const it = perch(parent, mates, (x) => !others.some((q) => (merge ? overlap(q, x) > 0 : near(q, x))));
    if (it) {
      heapOf.set(it, id);
      out.push(it);
    }
  }
  return out.length === count ? out : null;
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
