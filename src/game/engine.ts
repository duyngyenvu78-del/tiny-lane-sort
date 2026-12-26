// State machine thuần TS: không đụng DOM, chạy được trong Node (solver).
import { MASCOTS } from './catalog';
import type { CategoryId, GameEvent, GameMode, GameState, LevelDef, LevelItem } from './types';

export const TRAY_SIZE = 6;
export const BASE_CAPACITY = 7;
export const COVER_THRESHOLD = 0.38;

export function createGame(level: LevelDef, mode: GameMode): GameState {
  const queue = level.queue.slice();
  const trays = [0, 1, 2].map((i) => ({
    cat: queue.shift() ?? null,
    count: 0,
    mascot: MASCOTS[(level.index + i) % MASCOTS.length],
  }));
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
  };
}

/** Tỉ lệ diện tích bounding box bị các món TẦNG TRÊN che (lấy mẫu lưới 10×10). */
export function coveredFraction(s: GameState, uid: number): number {
  const it = s.level.items[uid];
  const above: LevelItem[] = s.level.items.filter(
    (o) =>
      o.layer > it.layer &&
      s.status[o.uid] === 'field' &&
      Math.abs(o.x - it.x) < (o.size + it.size) / 2 &&
      Math.abs(o.y - it.y) < (o.size + it.size) / 2,
  );
  if (!above.length) return 0;
  const N = 10;
  let hit = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const px = it.x + ((i + 0.5) / N - 0.5) * it.size;
      const py = it.y + ((j + 0.5) / N - 0.5) * it.size;
      if (above.some((o) => Math.abs(px - o.x) <= o.size / 2 && Math.abs(py - o.y) <= o.size / 2)) hit++;
    }
  }
  return hit / (N * N);
}

export const isCovered = (s: GameState, uid: number): boolean => coveredFraction(s, uid) >= COVER_THRESHOLD;

export function accessibleItems(s: GameState): number[] {
  return s.level.items.filter((it) => s.status[it.uid] === 'field' && !isCovered(s, it.uid)).map((it) => it.uid);
}

export function trayFor(s: GameState, cat: CategoryId): number {
  return s.trays.findIndex((t) => t.cat === cat && t.count < TRAY_SIZE);
}

export const totalItems = (s: GameState) => s.level.items.length;
export const cleanliness = (s: GameState) => s.doneCount / totalItems(s);

function nextCategory(s: GameState): CategoryId | null {
  const i = s.queue.findIndex((c) => !s.trays.some((t) => t.cat === c && t.count < TRAY_SIZE));
  return i < 0 ? null : s.queue.splice(i, 1)[0];
}

function placeInTray(s: GameState, uid: number, tray: number, ev: GameEvent[], fromSlot?: number) {
  const t = s.trays[tray];
  s.status[uid] = 'done';
  s.doneCount++;
  t.count++;
  s.score += Math.round((10 + Math.min(s.combo, 10) * 2) * (s.mode === 'rush' ? 1.5 : 1));
  ev.push({ t: 'tray', uid, tray, fromSlot });
  if (t.count === TRAY_SIZE) {
    ev.push({ t: 'complete', tray, cat: t.cat! });
    s.score += 60;
    t.cat = null;
    t.cat = nextCategory(s);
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
    const uid = accessibleItems(s).find((u) => trayFor(s, s.level.items[u].cat) >= 0);
    if (uid === undefined) break;
    if (used === 0) ev.push({ t: 'fever' });
    used++;
    placeInTray(s, uid, trayFor(s, s.level.items[uid].cat), ev);
    absorb(s, ev);
  }
  if (used) s.fever = 0;
}

export function tapItem(s: GameState, uid: number): GameEvent[] {
  const ev: GameEvent[] = [];
  if (s.over || s.status[uid] !== 'field') return ev;
  if (isCovered(s, uid)) return [{ t: 'blocked', uid }];
  const tray = trayFor(s, s.level.items[uid].cat);
  if (tray >= 0) {
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.fever = Math.min(100, s.fever + 8 + Math.min(s.combo, 6));
    placeInTray(s, uid, tray, ev);
    absorb(s, ev);
  } else {
    park(s, uid, ev);
  }
  runFever(s, ev);
  checkOver(s, ev);
  return ev;
}

export function openContainer(s: GameState, id: string): GameEvent[] {
  const c = s.level.containers.find((k) => k.id === id);
  if (s.over || !c || s.opened[id]) return [];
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
    .filter((it) => (s.status[it.uid] === 'field' || s.status[it.uid] === 'hidden') && trayFor(s, it.cat) >= 0)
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
    absorb(s, ev);
    checkOver(s, ev);
  }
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
      return uid;
    }
  }
  return null;
}

export function expandBag(s: GameState): boolean {
  if (s.over || s.capacity > BASE_CAPACITY) return false;
  s.capacity = BASE_CAPACITY + 1;
  return true;
}

export function revive(s: GameState): boolean {
  if (s.revived || (s.over !== 'full' && s.over !== 'time')) return false;
  if (s.over === 'time') s.timeLeft = 45;
  for (const uid of s.waiting) s.status[uid] = 'field';
  s.waiting = [];
  s.parkStack = [];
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

export function starsFor(s: GameState): number {
  if (s.peakWaiting <= 3 && !s.revived) return 3;
  return s.peakWaiting <= 5 ? 2 : 1;
}

export function coinsFor(s: GameState): number {
  return 20 + starsFor(s) * 10 + (s.mode === 'rush' ? 15 + Math.floor(s.timeLeft / 10) : 0);
}
