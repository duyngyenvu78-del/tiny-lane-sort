// Ba thanh tiến độ cùng lớn lên từ một thao tác: Sự Kiện Mini, Nhiệm Vụ Ngày (và đơn trong ca).
// Thuần TS; phần thưởng trả về dạng dữ liệu để nơi gọi cộng vào bản lưu.
import { rng } from './rng';
import type { Daily, EventState, QuestKind, ToolId } from './mergeTypes';

export interface Reward {
  coins?: number;
  energy?: number;
  tool?: ToolId;
}

/** ngày theo giờ máy, dạng 2026-12-27 */
export const dayKey = (now = Date.now()) => new Date(now).toLocaleDateString('sv');
const dayNumber = (now: number) => Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / 86_400_000);

// ---------- Sự Kiện Mini ----------

export const EVENT_DAYS = 3;
export const EVENT_THEMES = ['bread', 'lantern', 'wave'] as const;
export const EVENT_STEPS: { at: number; reward: Reward }[] = [
  { at: 40, reward: { energy: 15 } },
  { at: 120, reward: { coins: 100 } },
  { at: 240, reward: { tool: 'split' } },
  { at: 400, reward: { coins: 250 } },
  { at: 650, reward: { tool: 'star' } },
];
/** điểm theo cấp của món vừa ghép ra */
const EVENT_POINTS = [0, 0, 1, 2, 4, 8, 16];

export const eventId = (now = Date.now()) => Math.floor(dayNumber(now) / EVENT_DAYS);
export const eventTheme = (id: number) => EVENT_THEMES[id % EVENT_THEMES.length];
/** sang chu kỳ mới thì đếm lại từ đầu */
export const eventNow = (e: EventState, now = Date.now()): EventState => (e.id === eventId(now) ? e : { id: eventId(now), points: 0, claimed: 0 });

/** cộng điểm cho một cú ghép (`hot` = đang Giờ Cao Điểm, +50%) và trao ngay các mốc vừa đầy */
export function addEventPoints(e: EventState, level: number, hot: boolean, now = Date.now()) {
  const next = { ...eventNow(e, now) };
  next.points += Math.round((EVENT_POINTS[level] ?? 0) * (hot ? 1.5 : 1));
  const rewards: Reward[] = [];
  while (next.claimed < EVENT_STEPS.length && next.points >= EVENT_STEPS[next.claimed].at) rewards.push(EVENT_STEPS[next.claimed++].reward);
  return { event: next, rewards };
}

// ---------- Nhiệm Vụ Ngày ----------

const GOALS: Record<QuestKind, number[]> = { merge: [20, 25, 30], serve: [3, 4, 5], unwrap: [2, 3], spawn: [25, 30] };
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

/** 3 nhiệm vụ của hôm nay. `wraps` = số ô giấy còn trên bàn: hết giấy thì không giao việc xé. */
export function dailyNow(d: Daily, wraps: number, now = Date.now()): Daily {
  const date = dayKey(now);
  if (d.date === date && d.quests.length === 3) return d;
  const r = rng(hash(date));
  const kinds: QuestKind[] = ['merge', 'serve', wraps >= 3 ? 'unwrap' : 'spawn'];
  return { date, opened: false, quests: kinds.map((kind) => ({ kind, goal: GOALS[kind][Math.floor(r() * GOALS[kind].length)], done: 0 })) };
}

export function bumpQuest(d: Daily, kind: QuestKind, n = 1): Daily {
  if (!d.quests.some((q) => q.kind === kind && q.done < q.goal)) return d;
  return { ...d, quests: d.quests.map((q) => (q.kind === kind ? { ...q, done: Math.min(q.goal, q.done + n) } : q)) };
}

export const questsDone = (d: Daily) => d.quests.length === 3 && d.quests.every((q) => q.done >= q.goal);

/** Rương Bất Ngờ: mỗi ngày một kết quả */
export function chestReward(date: string): Reward {
  const r = rng(hash(date) ^ 0x5eed);
  return { coins: 150 + Math.floor(r() * 4) * 50, energy: 20, tool: r() < 0.5 ? 'star' : 'split' };
}
