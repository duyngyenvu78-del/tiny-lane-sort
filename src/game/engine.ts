// State machine thuần TS: không đụng DOM, chạy được trong Node (solver).
import { MASCOTS } from './catalog';
import type { CategoryId, GameEvent, GameMode, GameState, LevelDef } from './types';

export const TRAY_SIZE = 6;
export const BASE_CAPACITY = 7;
export const COVER_THRESHOLD = 0.38;

export function createGame(level: LevelDef, mode: GameMode): GameState {
  const queue = level.queue.slice();
  const open: CategoryId[] = [];
  const trays = [0, 1, 2].map((i) => {
    const cat = takeNext(queue, open);
    if (cat) open.push(cat);
    return { cat, count: 0, mascot: MASCOTS[(level.index + i) % MASCOTS.length] };
  });
  return {
    level,
    mode,
    status: level.items.map((it) => (it.hiddenInsideContainerId ? 'hidden' : 'field')),
    opened: {},
    trays,
    queue,
    waiting: [],
    parkStack: [],
    capacity: BASE_CAPACITY,
    doneCount: 0,
    combo: 0,
    maxCombo: 0,
    fever: 0,
    score: 0,
    timeLeft: level.timeLimit,
    peakWaiting: 0,
    revived: false,
    completed: [],
    unlocked: {},
    unwrapped: {},
    mistakes: 0,
    boosterUses: 0,
    over: null,
  };
}

export function cloneState(s: GameState): GameState {
  return {
    ...s,
    status: s.status.slice(),
    opened: { ...s.opened },
    trays: s.trays.map((t) => ({ ...t })),
    queue: s.queue.slice(),
    waiting: s.waiting.slice(),
    parkStack: s.parkStack.slice(),
    completed: s.completed.slice(),
    unlocked: { ...s.unlocked },
    unwrapped: { ...s.unwrapped },
  };
}

/** Lấy danh mục đầu hàng chờ chưa có khay nào đang mở. */
function takeNext(queue: CategoryId[], open: (CategoryId | null)[]): CategoryId | null {
  const i = queue.findIndex((c) => !open.includes(c));
  return i < 0 ? null : queue.splice(i, 1)[0];
}

/** Next-Up: danh mục sẽ vào khay kế tiếp. */
export function nextUp(s: GameState): CategoryId | null {
  return s.queue.find((c) => !s.trays.some((t) => t.cat === c)) ?? null;
}

// ---------- che phủ ----------

const N = 10;
interface Above {
  uid: number;
  mask: Uint32Array;
}
const coverCache = new WeakMap<LevelDef, Above[][]>();

/** với mỗi món: các món tầng trên có đè lên, kèm mặt nạ 100 điểm mẫu */
function coverMap(level: LevelDef): Above[][] {
  let map = coverCache.get(level);
  if (map) return map;
  map = level.items.map((it) => {
    const out: Above[] = [];
    for (const o of level.items) {
      if (o.layer <= it.layer || o.hiddenInsideContainerId !== it.hiddenInsideContainerId) continue;
      if (Math.abs(o.x - it.x) >= (o.size + it.size) / 2 || Math.abs(o.y - it.y) >= (o.size + it.size) / 2) continue;
      const mask = new Uint32Array(4);
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const px = it.x + ((i + 0.5) / N - 0.5) * it.size;
          const py = it.y + ((j + 0.5) / N - 0.5) * it.size;
          if (Math.abs(px - o.x) <= o.size / 2 && Math.abs(py - o.y) <= o.size / 2) {
            const bit = i * N + j;
            mask[bit >> 5] |= 1 << (bit & 31);
          }
        }
      }
      out.push({ uid: o.uid, mask });
    }
    return out;
  });
  coverCache.set(level, map);
  return map;
}

const bits = (v: number) => {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
};

/** Tỉ lệ diện tích bounding box bị các món TẦNG TRÊN che (lấy mẫu lưới 10×10). */
export function coveredFraction(s: GameState, uid: number): number {
  let a = 0, b = 0, c = 0, d = 0;
  for (const o of coverMap(s.level)[uid]) {
    if (s.status[o.uid] !== 'field') continue;
    a |= o.mask[0];
    b |= o.mask[1];
    c |= o.mask[2];
    d |= o.mask[3];
  }
  return (bits(a) + bits(b) + bits(c) + bits(d)) / (N * N);
}

export const isCovered = (s: GameState, uid: number): boolean => coveredFraction(s, uid) >= COVER_THRESHOLD;

export function accessibleItems(s: GameState): number[] {
  const out: number[] = [];
  for (let uid = 0; uid < s.status.length; uid++) if (s.status[uid] === 'field' && !isCovered(s, uid)) out.push(uid);
  return out;
}

export const isWrapped = (s: GameState, uid: number) => !!s.level.items[uid].wrapped && !s.unwrapped[uid];

export const isLocked = (s: GameState, id: string) => {
  const c = s.level.containers.find((k) => k.id === id)!;
  return !!(c.lockCat || c.lockKey) && !s.unlocked[id];
};

/** món buộc cùng còn nằm trên phòng (nếu có) */
export function partnerOf(s: GameState, uid: number): number | null {
  const pair = s.level.items[uid].pairId;
  if (pair === undefined) return null;
  const other = s.level.items.find((o) => o.pairId === pair && o.uid !== uid);
  return other && s.status[other.uid] === 'field' ? other.uid : null;
}

export function trayFor(s: GameState, cat: CategoryId): number {
  return s.trays.findIndex((t) => t.cat === cat && t.count < TRAY_SIZE);
}

/** chìa khóa không tính là đồ cần dọn */
export const totalItems = (s: GameState) => s.level.items.reduce((n, it) => n + (it.keyFor ? 0 : 1), 0);
export const cleanliness = (s: GameState) => s.doneCount / totalItems(s);

function placeInTray(s: GameState, uid: number, tray: number, ev: GameEvent[], fromSlot?: number) {
  const t = s.trays[tray];
  s.status[uid] = 'done';
  s.doneCount++;
  t.count++;
  s.score += Math.round((10 + Math.min(s.combo, 10) * 2) * (s.mode === 'rush' ? 1.5 : 1));
  ev.push({ t: 'tray', uid, tray, fromSlot });
  if (t.count === TRAY_SIZE) {
    const cat = t.cat!;
    ev.push({ t: 'complete', tray, cat });
    s.score += 60;
    s.completed.push(cat);
    for (const c of s.level.containers) {
      if (c.lockCat === cat && !s.unlocked[c.id]) {
        s.unlocked[c.id] = true;
        ev.push({ t: 'unlock', id: c.id });
      }
    }
    t.cat = null;
    t.cat = takeNext(s.queue, s.trays.map((o) => o.cat));
    t.count = 0;
  }
}

/** Khay mới mở -> hút hết món khớp từ khay chờ, liên tiếp cho đến khi ổn định. */
function absorb(s: GameState, ev: GameEvent[]) {
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < s.waiting.length; i++) {
      const uid = s.waiting[i];
      const tray = trayFor(s, s.level.items[uid].cat);
      if (tray >= 0) {
        s.waiting.splice(i, 1);
        placeInTray(s, uid, tray, ev, i);
        again = true;
        break;
      }
    }
  }
}

function checkOver(s: GameState, ev: GameEvent[]) {
  if (s.over) return;
  if (s.doneCount === totalItems(s)) s.over = 'win';
  else if (s.waiting.length >= s.capacity) s.over = 'full';
  if (s.over) ev.push({ t: 'over', result: s.over });
}

function park(s: GameState, uid: number, ev: GameEvent[]) {
  const cat = s.level.items[uid].cat;
  // gom cùng loại cạnh nhau
  let at = s.waiting.length;
  for (let i = s.waiting.length - 1; i >= 0; i--) {
    if (s.level.items[s.waiting[i]].cat === cat) {
      at = i + 1;
      break;
    }
  }
  s.waiting.splice(at, 0, uid);
  s.status[uid] = 'waiting';
  s.parkStack.push(uid);
  s.combo = 0;
  s.peakWaiting = Math.max(s.peakWaiting, s.waiting.length);
  ev.push({ t: 'wait', uid, slot: at });
}

function runFever(s: GameState, ev: GameEvent[]) {
  if (s.fever < 100) return;
  let used = 0;
  while (used < 2) {
    // chỉ cứu nhịp: món đúng, đang lộ thiên, không gói giấy, không buộc dây
    const uid = accessibleItems(s).find((u) => helpful(s, u));
    if (uid === undefined) break;
    if (used === 0) ev.push({ t: 'fever' });
    used++;
    placeInTray(s, uid, trayFor(s, s.level.items[uid].cat), ev);
    autoUnwrap(s, uid, ev);
    absorb(s, ev);
  }
  if (used) s.fever = 0;
}

/** booster/fever được phép hút món này */
function helpful(s: GameState, uid: number): boolean {
  const it = s.level.items[uid];
  return !it.keyFor && !isWrapped(s, uid) && partnerOf(s, uid) === null && trayFor(s, it.cat) >= 0;
}

/** dọn một món thì gói giấy đè lên/kề bên nó tự bung */
function autoUnwrap(s: GameState, uid: number, ev: GameEvent[]) {
  const it = s.level.items[uid];
  for (const o of s.level.items) {
    if (o.uid === uid || s.status[o.uid] !== 'field' || !isWrapped(s, o.uid)) continue;
    if (Math.hypot(o.x - it.x, o.y - it.y) < (o.size + it.size) * 0.42) {
      s.unwrapped[o.uid] = true;
      ev.push({ t: 'unwrap', uid: o.uid });
    }
  }
}

export function tapItem(s: GameState, uid: number): GameEvent[] {
  const ev: GameEvent[] = [];
  if (s.over || s.status[uid] !== 'field') return ev;
  if (isCovered(s, uid)) {
    s.mistakes++;
    return [{ t: 'blocked', uid }];
  }
  const it = s.level.items[uid];
  if (it.keyFor) {
    s.status[uid] = 'done';
    s.unlocked[it.keyFor] = true;
    ev.push({ t: 'key', uid, id: it.keyFor }, { t: 'unlock', id: it.keyFor });
    autoUnwrap(s, uid, ev);
    return ev;
  }
  if (isWrapped(s, uid)) {
    s.unwrapped[uid] = true;
    s.combo = 0;
    return [{ t: 'unwrap', uid }];
  }
  const other = partnerOf(s, uid);
  if (other !== null && isCovered(s, other)) return [{ t: 'tether', uid, other }];
  // cặp buộc dây: món khớp khay đi trước để kịp nhường chỗ
  const group = other === null ? [uid] : [uid, other].sort((a, b) => trayFor(s, s.level.items[b].cat) - trayFor(s, s.level.items[a].cat));
  for (const u of group) {
    if (s.status[u] !== 'field') continue;
    const tray = trayFor(s, s.level.items[u].cat);
    if (tray >= 0) {
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.fever = Math.min(100, s.fever + 4 + Math.min(s.combo, 6) * 1.5);
      placeInTray(s, u, tray, ev);
      absorb(s, ev);
    } else {
      s.fever = Math.max(0, s.fever - 12);
      park(s, u, ev);
    }
  }
  for (const u of group) autoUnwrap(s, u, ev);
  runFever(s, ev);
  checkOver(s, ev);
  return ev;
}

export function openContainer(s: GameState, id: string): GameEvent[] {
  const c = s.level.containers.find((k) => k.id === id);
  if (s.over || !c || s.opened[id]) return [];
  if (isLocked(s, id)) return [{ t: 'locked', id }];
  s.opened[id] = true;
  for (const it of s.level.items) {
    if (it.hiddenInsideContainerId === id && s.status[it.uid] === 'hidden') s.status[it.uid] = 'field';
  }
  return [{ t: 'container', id, kind: c.kind }];
}

// ---------- Booster ----------

/** Các món khớp khay đang mở: lộ thiên trước, rồi bị che, rồi còn trong ngăn kéo. */
function matching(s: GameState): number[] {
  const rank = (uid: number) => (s.status[uid] === 'hidden' ? 2 : isCovered(s, uid) ? 1 : 0);
  return s.level.items
    .filter((it) => {
      const inBox = s.status[it.uid] === 'hidden' && !isLocked(s, it.hiddenInsideContainerId!);
      return (s.status[it.uid] === 'field' || inBox) && helpful(s, it.uid);
    })
    .map((it) => ({ uid: it.uid, r: rank(it.uid) }))
    .sort((a, b) => a.r - b.r)
    .map((m) => m.uid);
}

export function hintItems(s: GameState): number[] {
  return matching(s).slice(0, 2);
}

export function useMagnet(s: GameState): GameEvent[] {
  const ev: GameEvent[] = [];
  for (let n = 0; n < 2 && !s.over; n++) {
    const uid = matching(s)[0];
    if (uid === undefined) break;
    placeInTray(s, uid, trayFor(s, s.level.items[uid].cat), ev);
    autoUnwrap(s, uid, ev);
    absorb(s, ev);
    checkOver(s, ev);
  }
  if (ev.length) s.boosterUses++;
  return ev;
}

/** Trả món vừa rơi xuống khay chờ về đúng vị trí/tầng cũ. */
export function useUndo(s: GameState): number | null {
  if (s.over) return null;
  while (s.parkStack.length) {
    const uid = s.parkStack.pop()!;
    const i = s.waiting.indexOf(uid);
    if (i >= 0) {
      s.waiting.splice(i, 1);
      s.status[uid] = 'field';
      s.boosterUses++;
      return uid;
    }
  }
  return null;
}

export function expandBag(s: GameState): boolean {
  if (s.over || s.capacity > BASE_CAPACITY) return false;
  s.capacity = BASE_CAPACITY + 1;
  s.boosterUses++;
  return true;
}

export type ReviveKind = 'push' | 'slot';

/** Cứu thua một lần: đẩy 3 món mới nhất về phòng, hoặc mở thêm một ô. Hết giờ thì cộng giờ. */
export function revive(s: GameState, kind: ReviveKind = 'push'): boolean {
  if (s.revived || (s.over !== 'full' && s.over !== 'time')) return false;
  if (s.over === 'time') s.timeLeft = 45;
  else if (kind === 'slot') s.capacity++;
  else {
    for (let n = 0; n < 3 && s.parkStack.length; ) {
      const uid = s.parkStack.pop()!;
      const i = s.waiting.indexOf(uid);
      if (i < 0) continue;
      s.waiting.splice(i, 1);
      s.status[uid] = 'field';
      n++;
    }
  }
  s.revived = true;
  s.over = null;
  return true;
}

export function tick(s: GameState, dt: number): GameEvent[] {
  if (s.mode !== 'rush' || s.over) return [];
  s.timeLeft = Math.max(0, s.timeLeft - dt);
  if (s.timeLeft > 0) return [];
  s.over = 'time';
  return [{ t: 'over', result: 'time' }];
}

/** 3 sao: khay chờ chưa từng quá 5, không dùng booster, ít chạm sai. 2: chạm ngưỡng nguy hiểm hoặc dùng booster. 1: phải cứu thua. */
export function starsFor(s: GameState): number {
  if (s.revived) return 1;
  return s.peakWaiting <= BASE_CAPACITY - 2 && s.boosterUses === 0 && s.mistakes <= 6 ? 3 : 2;
}

/** xu theo tòa (độ khó) và số sao */
export const STAR_COINS = [
  [50, 75, 100],
  [70, 100, 135],
  [90, 130, 175],
];

export function coinsFor(s: GameState): number {
  const tier = Math.min(2, Math.floor(s.level.index / 3));
  // thưởng liên hoàn nhỏ; chế độ Thử Thách thêm một ít
  return STAR_COINS[tier][starsFor(s) - 1] + Math.min(20, Math.max(0, s.maxCombo - 1) * 2) + (s.mode === 'rush' ? 20 : 0);
}
