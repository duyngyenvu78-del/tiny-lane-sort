// Màn chơi Merge-2: nối engine thuần với bàn canvas, hàng khách, thanh đáy, âm thanh và hiệu ứng.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DiscoveryAlbumModal, unclaimed } from '../components/DiscoveryAlbumModal';
import { IconBag, IconBolt, IconBook, IconGear, IconHome, IconMap, IconShop } from '../components/Icons';
import { AD_RULES } from '../game/adConfig';
import { ads, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { albumReward, buildingOf, ENDLESS, NIGHT_BONUS, nextItem, PAR, parseItem, RULES, sellValue, shiftStars, shopKey, SHOPS, starBonus } from '../game/mergeChains';
import * as engine from '../game/mergeEngine';
import { ftueSpawn, ftueStep, ftueUnwrap, idleHint, uiStage, type FtueStep } from '../game/ftue';
import { CELLS, type Boost, type Energy, type ItemKey, type Order, type ShopId, type ShopState, type ToolId } from '../game/mergeTypes';
import { addEventPoints, bumpQuest, chestReward, dailyNow, dayKey, eventNow, questsDone, type Reward } from '../game/progress';
import type { SaveData } from '../game/types';
import { reached, TOOL_GIFTS, unlockedBoosts } from '../game/unlocks';
import { useI18n, type TKey } from '../i18n';
import { vibrate } from '../render/device';
import { itemIcon, itemUrl } from '../render/itemArt';
import { MergeBoard } from '../render/mergeBoardCanvas';
import { FxLayer, type Spot } from '../render/particles';
import { CoinPill } from './CoinPill';
import { Modal } from './Modal';
import { OrderCard } from './OrderCard';
import { ProgressRow, rewardLabel, TOOL_ICON } from './ProgressBar';
import { QuestModal } from './QuestModal';
import { SettingsModal } from './SettingsModal';
import { ShiftReceipt } from './ShiftReceipt';
import { Spotlight, type Box } from './Spotlight';
import type { ShopTab } from './ShopModal';

interface Props {
  save: SaveData;
  update(patch: Partial<SaveData> | ((s: SaveData) => Partial<SaveData>)): void;
  onLanguage(): void;
  onReset(): void;
  onMap(): void;
  onHome(): void;
  onIntro(): void;
  onShop(tab?: ShopTab): void;
  onRewarded(p: Placement): Promise<boolean>;
  /** đã nhận hóa đơn; `next` là tiệm vừa mở */
  onClaimed(shop: ShopId, next: ShopId | null, watched: boolean): void;
  /** App đang mở hộp nào đó (cửa hàng, ngôn ngữ): dừng thanh tiền bo */
  overlay: boolean;
  onTutorial(): void;
  /** bàn tập "Xem lại hướng dẫn": `save` là bản nháp, không đụng tiến trình thật */
  practice?: boolean;
  /** hướng dẫn vừa xong hoặc bị bỏ qua */
  onFtueEnd?(): void;
}

const clone = (s: ShopState): ShopState => JSON.parse(JSON.stringify(s));
/** cộng phần thưởng vào bản lưu; ⚡ thưởng được phép vượt trần */
function give(s: SaveData, r: Reward, now = Date.now()): Partial<SaveData> {
  const out: Partial<SaveData> = {};
  if (r.coins) out.coins = s.coins + r.coins;
  if (r.energy) {
    const e = engine.energyNow(s.energy, now);
    out.energy = { value: e.value + r.energy, at: e.at };
  }
  if (r.tool) out.tools = { ...s.tools, [r.tool]: s.tools[r.tool] + 1 };
  return out;
}
const wrapsOn = (s: ShopState) => s.board.filter((c) => c?.t === 'wrap').length;

const clock = (ms: number) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

function elementSpot(selector: string): Spot | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, size: Math.min(b.width, b.height, 44) };
}

export function PlayScreen({ save, update, onLanguage, onReset, onMap, onHome, onIntro, onShop, onRewarded, onClaimed, overlay, onTutorial, practice, onFtueEnd }: Props) {
  const { t, formatNumber } = useI18n();
  const adActive = useSyncExternalStore(ads.subscribe, ads.isShowingAd);
  const [st] = useState<ShopState>(() => {
    const id = save.merge.shop;
    const saved = save.merge.shops[id];
    if (!saved) return engine.createShop(id);
    const s = clone(saved);
    if (s.claimed && id === ENDLESS) {
      // đêm mới: bàn mới, kho tạm mang theo
      const next = engine.createShop(id, (s.night ?? 0) + 1);
      next.bag = s.bag;
      return next;
    }
    if (s.claimed) engine.restartShift(s);
    else engine.callOrders(s);
    return s;
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [, setVersion] = useState(0);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [sale, setSale] = useState<(engine.Sale & { until: number }) | null>(null);
  const [leaving, setLeaving] = useState<Order[]>([]);
  const [menu, setMenu] = useState(false);
  const [bag, setBag] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const [album, setAlbum] = useState(false);
  const [refill, setRefill] = useState(false);
  const [bubble, setBubble] = useState<number | null>(null);
  const [quests, setQuests] = useState(false);
  const [armed, setArmed] = useState<ToolId | null>(null);
  const [ghost, setGhost] = useState<{ tool?: ToolId; slot?: number; x: number; y: number } | null>(null);
  const holding = useRef<ToolId | null>(null);
  holding.current = ghost?.tool ?? armed;
  const press = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const warned = useRef(0);
  /** bước phụ 2b đang tự diễn: khóa thao tác */
  const [demo, setDemo] = useState<{ from: number; to: number } | null>(null);
  const [tip, setTip] = useState<{ id: string; text: string; x: number; y: number; arrow: number; below: boolean } | null>(null);
  const [reveal, setReveal] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const hint = useRef<number[]>([]);
  const touched = useRef(performance.now());
  const held = useRef(false);
  const streak = useRef(save.streak);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const board = useRef<MergeBoard | null>(null);
  const fx = useRef<FxLayer | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const flash = useRef({ cells: [] as number[], until: 0 });
  const saveRef = useRef(save);
  saveRef.current = save;
  const energyRef = useRef<Energy>(save.energy);
  energyRef.current = save.energy;
  const chain = useRef({ step: 0, at: 0 });
  const claiming = useRef(false);
  const timers = useRef(new Set<number>());

  const later = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  /** cất bàn của tiệm này (kèm năng lượng, vàng…) vào bản lưu */
  const commit = useCallback(
    (extra: (s: SaveData) => Partial<SaveData> = () => ({})) => {
      const snapshot = clone(st);
      const fire = { ...streak.current };
      const made = engine.ownedIds(snapshot);
      update((s) => {
        const patch = extra(s);
        return {
          ...patch,
          streak: fire,
          album: engine.discover(patch.album ?? s.album, made),
          merge: { ...s.merge, shops: { ...s.merge.shops, [snapshot.shop]: snapshot } },
        };
      });
      setVersion((v) => v + 1);
    },
    [st, update],
  );

  const say = (key: TKey, vars?: Record<string, string | number>) => setToast({ text: t(key, vars), key: performance.now() });
  const buzz = (pattern: number | number[]) => void vibrate(saveRef.current.haptics, pattern);
  const busy = () => receipt || menu || bag || album || refill || quests || bubble !== null || ads.isShowingAd();

  const guiding = !save.ftueDone && st.shop === 0 && st.served === 0;
  const step: FtueStep | null = guiding && !demo ? ftueStep(st) : null;
  const stage = uiStage(save, st);
  const finishFtue = () => {
    if (saveRef.current.ftueDone) return;
    update({ ftueDone: true, tutorialDone: true });
    setDemo(null);
    onFtueEnd?.();
  };

  /** chú thích một dòng, mỗi loại chỉ hiện một lần trong đời bản lưu */
  const showTip = (id: 'paper' | 'crate' | 'glass' | 'conv' | 'bag' | 'full', box: Box | null, vars?: Record<string, string>) => {
    const host = rootRef.current?.getBoundingClientRect();
    if (!box || !host || guiding || saveRef.current.seenTips.includes(id)) return;
    update((s) => ({ seenTips: [...new Set([...s.seenTips, id])] }));
    const cx = box.x + box.w / 2 - host.left;
    const x = Math.max(136, Math.min(host.width - 136, cx));
    const below = box.y - host.top < 90;
    setTip({ id, text: t(`tip.${id}`, vars), x, y: below ? box.y + box.h - host.top + 10 : box.y - host.top - 10, arrow: cx - x, below });
    later(2500, () => setTip((now) => (now?.id === id ? null : now)));
  };
  const cellBox = (i: number): Box | null => {
    const p = board.current?.spotOf(i);
    if (!p) return null;
    const w = p.size / 0.82;
    return { x: p.x - w / 2, y: p.y - w / 2, w, h: w };
  };
  const elementBox = (selector: string): Box | null => {
    const b = document.querySelector(selector)?.getBoundingClientRect();
    return b?.width ? { x: b.x, y: b.y, w: b.width, h: b.height } : null;
  };

  /** ghép một cú: nuôi cùng lúc Thanh Sự Kiện và Nhiệm Vụ Ngày */
  const feed = (level: number, opened: number) => {
    const hot = streak.current.level === 3;
    const now = Date.now();
    for (const r of addEventPoints(saveRef.current.event, level, hot, now).rewards) {
      audio.win();
      say('event.reward', { r: rewardLabel(r) });
    }
    return (s: SaveData): Partial<SaveData> => {
      const { event, rewards } = addEventPoints(s.event, level, hot, now);
      let daily = bumpQuest(dailyNow(s.daily, wrapsOn(st), now), 'merge');
      if (opened) daily = bumpQuest(daily, 'unwrap', opened);
      return rewards.reduce<Partial<SaveData>>((patch, r) => ({ ...patch, ...give({ ...s, ...patch }, r, now) }), { event, daily });
    };
  };
  const quest = (s: SaveData, kind: 'serve' | 'spawn') => bumpQuest(dailyNow(s.daily, wrapsOn(st)), kind);

  const boosts = unlockedBoosts(save.merge, st.served);
  const boost = boosts.filter((b) => b <= save.boost).pop() ?? 1;
  const cycleBoost = () => {
    if (boosts.length === 1) return say('boost.locked2');
    const next = boosts[(boosts.indexOf(boost) + 1) % boosts.length];
    // đang mở ×2 nhưng chưa tới Tiệm 2: nhắc mốc ×4 khi quay về ×1
    update({ boost: next });
    say(next === 1 ? (boosts.length === 2 ? 'boost.locked4' : 'boost.x1') : next === 2 ? 'boost.x2' : 'boost.x4');
  };

  const tutorialDone = () => {
    if (!saveRef.current.tutorialDone) update({ tutorialDone: true });
  };

  /** âm thanh, tia sáng, sự kiện và nhiệm vụ sau một cú thả đã được engine xử lý */
  const landed = (from: number, to: number, done: ReturnType<typeof engine.drop>) => {
    if (!done) {
      board.current?.shake(from);
      return audio.knock();
    }
    const { kind, hits } = done;
    let extra: ((s: SaveData) => Partial<SaveData>) | undefined;
    if (kind === 'merge' || kind === 'unwrap') {
      const level = parseItem((st.board[to] as { id: ItemKey }).id).level;
      const time = performance.now();
      chain.current = { step: time - chain.current.at < 2500 ? chain.current.step + 1 : 0, at: time };
      audio.mergePop(chain.current.step);
      if (kind === 'unwrap') audio.tear();
      board.current?.merged(to, level, kind === 'unwrap');
      for (const h of hits) board.current?.hit(h.at, h.kind, h.open);
      if (hits.some((h) => h.open)) audio.tear();
      else if (hits.length) audio.knock();
      const copy = engine.makeBubble(st, to);
      if (copy !== null) {
        board.current?.spawn(to, copy);
        say('toast.bubble');
      }
      if (level >= 4) {
        audio.sparkle();
        buzz(35);
        const spot = board.current?.spotOf(to);
        if (spot) fx.current?.ripple(spot.x, spot.y);
      } else buzz(12);
      extra = feed(level, (kind === 'unwrap' ? 1 : 0) + hits.filter((h) => h.open && h.kind !== 'scrap').length);
    } else if (kind === 'feed') {
      audio.lid();
      audio.sparkle();
      buzz(30);
      board.current?.merged(to, 3, false);
      say('toast.fed');
    } else audio.click();
    flash.current.until = 0;
    setSelected(to);
    commit(extra);
  };
  const dropCells = (from: number, to: number) => {
    if (demo) return;
    if (step && !(step.kind === 'merge' && [from, to].includes(step.from) && [from, to].includes(step.to))) return;
    landed(from, to, engine.drop(st, from, to));
    if (!step) return;
    // 2b: tự ghép một món trùng vào túi giấy bên cạnh cho thấy ô khóa mở ra
    setSelected(null);
    const next = ftueUnwrap(st);
    if (!next) return;
    setDemo(next);
    later(1900, () => {
      landed(next.from, next.to, engine.drop(st, next.from, next.to));
      setSelected(null);
      later(450, () => setDemo(null));
    });
  };

  /** bước 1: cú chạm lò có kịch bản */
  const guidedSpawn = (at: number) => {
    const res = ftueSpawn(st, at, energyRef.current, Date.now());
    if (!res) return finishFtue();
    energyRef.current = res.energy;
    board.current?.spawn(at, res.at);
    audio.pop(1);
    buzz(8);
    commit((s) => ({ energy: res.energy, daily: quest(s, 'spawn') }));
  };

  const tapGen = (at: number) => {
    setSelected(at);
    const have = engine.energyNow(energyRef.current, Date.now()).value;
    // không đủ ⚡ cho hệ số đang chọn: hạ về ×1; cạn hẳn thì mời nạp
    let mult: Boost = boost;
    if (have < mult && have >= 1) {
      mult = 1;
      update({ boost: 1 });
    }
    const rush = streak.current.rush > 0;
    const res = engine.spawn(st, at, energyRef.current, Date.now(), Math.random, mult, rush);
    if (res.ok) {
      energyRef.current = res.energy;
      board.current?.spawn(at, res.at);
      const level = parseItem(res.id).level;
      audio.pop(level - 1);
      buzz(8);
      flash.current.until = 0;
      if (rush) {
        streak.current = { ...streak.current, rush: streak.current.rush - 1 };
        if (res.boosted) st.feverUps = (st.feverUps ?? 0) + 1;
      }
      if (res.jackpot) {
        audio.sparkle();
        buzz([20, 40, 30]);
        board.current?.merged(res.at, level, false);
        say('toast.jackpot');
      } else if (res.scrapAt !== null) {
        board.current?.spawn(at, res.scrapAt);
        audio.knock();
        say('toast.scrap');
      } else if (res.hot && Date.now() - warned.current > RULES.heatMs) {
        warned.current = Date.now();
        say('toast.heat');
      } else if (mult !== boost) say('boost.lowered');
      else if (res.tired) say('toast.rest');
      commit((s) => ({ energy: res.energy, daily: quest(s, 'spawn') }));
      if (engine.nearestEmpty(st, at) === null) showTip('full', cellBox(at));
      return;
    }
    if (res.reason === 'none') return;
    if (res.reason === 'full') showTip('full', cellBox(at));
    board.current?.shake(at);
    audio.knock();
    buzz(30);
    if (res.reason === 'rest') say('toast.rest');
    else if (res.reason === 'energy') {
      if (ads.canReward() && refills > 0) setRefill(true);
      else if (ads.canReward()) say('energy.limit');
      else say('toast.energy', { t: clock(energyRef.current.at + RULES.energyMs - Date.now()) });
    } else {
      const cells = [...new Set(engine.mergePairs(st).flat())];
      flash.current = { cells, until: Date.now() + 2600 };
      say(cells.length ? 'toast.boardFull' : 'toast.boardFullNoPair');
    }
  };

  /** dùng Sao Hợp Nhất / Kéo Tách Đôi lên một ô */
  const useTool = (tool: ToolId, at: number) => {
    setArmed(null);
    if (busy()) return;
    if (saveRef.current.tools[tool] < 1) return onShop('tools');
    const result = tool === 'star' ? engine.useStar(st, at) : engine.useSplit(st, at);
    if (result !== 'ok') {
      board.current?.shake(at);
      audio.knock();
      return say(result === 'full' ? 'toast.noRoom' : tool === 'star' ? 'tool.hintStar' : 'tool.hintSplit');
    }
    audio.sparkle();
    buzz(30);
    board.current?.merged(at, parseItem((st.board[at] as { id: ItemKey }).id).level, false);
    setSelected(at);
    flash.current.until = 0;
    commit((s) => ({ tools: { ...s.tools, [tool]: Math.max(0, s.tools[tool] - 1) } }));
  };
  const toolTargets = () => {
    const tool = holding.current;
    if (!tool) return [];
    return Array.from({ length: CELLS }, (_, i) => i).filter((i) => {
      const c = st.board[i];
      return c?.t === 'item' && (tool === 'star' ? !!nextItem(c.id) : parseItem(c.id).level > 1);
    });
  };

  const tapConv = (at: number) => {
    setSelected(at);
    const out = engine.eject(st, at);
    if (out === null) {
      const c = st.board[at];
      if (c?.t === 'conv') say(c.batches ? 'conv.need' : 'conv.spent', { name: t(`item.${engine.convNeed(c)}` as TKey) });
      return audio.click();
    }
    if (out === 'full') {
      board.current?.shake(at);
      audio.knock();
      return say('toast.noRoom');
    }
    board.current?.spawn(at, out.at);
    audio.pop(parseItem(out.id).level - 1);
    buzz(10);
    commit();
  };

  const tap = (at: number) => {
    if (busy() || demo) return;
    if (step) {
      // đang hướng dẫn: chỉ nhận đúng ô được soi
      if (step.kind === 'tap' && at === step.cell) return guidedSpawn(at);
      if (step.kind !== 'merge' || (at !== step.from && at !== step.to)) return;
      const other = at === step.from ? step.to : step.from;
      if (selectedRef.current === other) return dropCells(other, at);
      audio.click();
      return setSelected(at);
    }
    if (armed) return useTool(armed, at);
    const cell = st.board[at];
    const from = selectedRef.current;
    if (from !== null && from !== at && engine.accepts(st, from, at)) return dropCells(from, at);
    if (cell?.t === 'gen') return tapGen(at);
    if (cell?.t === 'conv') return tapConv(at);
    if (cell?.t === 'scrap') {
      engine.clearScrap(st, at);
      board.current?.hit(at, 'scrap', true);
      audio.tear();
      setSelected(null);
      return commit();
    }
    if (cell?.t === 'wrap' || cell?.t === 'crate' || cell?.t === 'glass') showTip(cell.t === 'wrap' ? 'paper' : cell.t, cellBox(at));
    if (cell?.t === 'bubble') {
      setSelected(null);
      return setBubble(at);
    }
    setSelected(cell && from !== at ? at : null);
    if (cell) audio.click();
  };

  const store = (at: number) => {
    if (st.board[at]?.t !== 'item') return;
    if (!engine.toBag(st, at)) return say('toast.bagFull');
    audio.lid();
    setSelected(null);
    commit();
  };

  const targetsRef = useRef(toolTargets);
  targetsRef.current = toolTargets;

  const handlers = useRef({ tap, drop: dropCells, store, start: (_: number) => {} });
  handlers.current = {
    tap,
    drop: (from, to) => !busy() && dropCells(from, to),
    store,
    start: (from) => setSelected(from),
  };

  useEffect(() => {
    const b = new MergeBoard(canvasRef.current!, () => ({ state: st, selected: selectedRef.current, flash: flash.current, rush: streak.current.level === 3, zone: buildingOf(st.shop), skin: saveRef.current.boardSkin, targets: targetsRef.current(), hint: hint.current }), {
      onTap: (i) => handlers.current.tap(i),
      onDrop: (a, z) => handlers.current.drop(a, z),
      onDropOutside: (from, x, y) => {
        if (document.elementFromPoint(x, y)?.closest('[data-bag],[data-shelf]')) handlers.current.store(from);
      },
      onDragStart: (i) => handlers.current.start(i),
    });
    board.current = b;
    fx.current = new FxLayer(fxRef.current!);
    if (new URLSearchParams(location.search).has('debug')) {
      // cửa hậu cho ảnh soát
      (window as unknown as { __tls?: unknown }).__tls = {
        state: st,
        board: b,
        save: () => saveRef.current,
        pairs: () => engine.mergePairs(st),
        hint: () => hint.current,
        ready: () => st.orders.filter((o) => engine.orderSources(st, o)).map((o) => o.n),
      };
    }
    const pending = timers.current;
    return () => {
      b.destroy();
      fx.current?.destroy();
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, [st]);
  useEffect(() => {
    if (fx.current) fx.current.style = save.equippedTapFx;
  }, [save.equippedTapFx]);

  // lưu bàn mới ngay khi vào, và lần cuối khi rời (giữ thanh tiền bo)
  useEffect(() => {
    commit();
    const hidden = () => document.hidden && commit();
    const hide = () => commit();
    document.addEventListener('visibilitychange', hidden);
    addEventListener('pagehide', hide);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      removeEventListener('pagehide', hide);
      commit();
    };
  }, [commit]);

  const paused = menu || bag || receipt || album || refill || quests || bubble !== null || adActive || overlay;
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const time = performance.now();
      if (!paused && !document.hidden) {
        const ms = Math.min(1000, time - last);
        engine.tickTips(st, ms);
        streak.current = engine.feverTick(streak.current, ms);
        const popped = engine.tickBubbles(st, ms);
        if (popped.length) {
          for (const i of popped) {
            const spot = board.current?.spotOf(i);
            if (spot) fx.current?.ripple(spot.x, spot.y);
          }
          audio.coin();
          say('toast.popped', { n: popped.length * RULES.bubbleCoins });
          commit((s) => ({ coins: s.coins + popped.length * RULES.bubbleCoins }));
        }
      }
      last = time;
      setNow(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [st, paused, commit]);

  // nhiệm vụ hôm nay, chu kỳ sự kiện và đạo cụ tặng khi mới mở tới tiệm
  useEffect(() => {
    update((s) => {
      const gifts = TOOL_GIFTS.filter((g) => reached(s.merge) >= g.shop && !s.toolGifts.includes(g.shop));
      const tools = { ...s.tools };
      for (const g of gifts) tools[g.tool]++;
      return { daily: dailyNow(s.daily, wrapsOn(st)), event: eventNow(s.event), tools, toolGifts: [...s.toolGifts, ...gifts.map((g) => g.shop)] };
    });
    if (st.shop === ENDLESS) say('night.title', { n: (st.night ?? 0) + 1 });
  }, [st, update]);
  // mua thêm ô Kho Tạm giữa chừng
  useEffect(() => {
    if (st.bag.length >= save.bagSlots) return;
    while (st.bag.length < save.bagSlots) st.bag.push(null);
    commit();
  }, [save.bagSlots, st, commit]);

  const done = engine.shiftDone(st);

  // chạm màn hình: tắt ngay gợi ý và chú thích, đếm lại 4 giây
  useEffect(() => {
    const down = () => {
      held.current = true;
      touched.current = performance.now();
      hint.current = [];
      setTip(null);
    };
    const up = () => {
      held.current = false;
      touched.current = performance.now();
    };
    addEventListener('pointerdown', down, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
    return () => {
      removeEventListener('pointerdown', down, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', up, true);
    };
  }, []);
  const quiet = !paused && !guiding && !demo && !done && !armed;
  useEffect(() => {
    hint.current = [];
    touched.current = performance.now();
    if (!quiet) return;
    const id = setInterval(() => {
      if (!held.current && !document.hidden && !hint.current.length && performance.now() - touched.current >= 4000) hint.current = idleHint(st, Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [quiet, st]);

  // mở dần giao diện: nhún nhẹ lúc hiện lần đầu, đủ 2 đơn thì ghi nhớ mở hẳn
  const lastStage = useRef(stage);
  useEffect(() => {
    if (stage > lastStage.current) {
      setReveal(stage === 1 ? 'reveal-bag' : 'reveal');
      later(2200, () => setReveal(''));
    }
    lastStage.current = stage;
    if (stage === 2 && !saveRef.current.uiFull && !practice) update({ uiFull: true });
  }, [stage]);

  // lần đầu thấy Máy Chế Biến
  useEffect(() => {
    later(900, () => {
      const at = st.board.findIndex((c) => c?.t === 'conv');
      const c = st.board[at];
      if (c?.t === 'conv') showTip('conv', cellBox(at), { name: t(`item.${engine.convNeed(c)}` as TKey) });
    });
  }, [st]);
  useEffect(() => {
    if (!done || st.claimed) return;
    later(1100, () => {
      audio.win();
      setSelected(null);
      setReceipt(true);
    });
  }, [done]);

  const serve = (order: Order) => {
    if (busy() || demo || (step && !(step.kind === 'serve' && step.order === order.n))) return;
    if (!engine.orderSources(st, order)) return say('toast.need', { items: order.items.map((i) => t(`item.${i}` as TKey)).join(' + ') });
    const to = elementSpot(`[data-order="${order.n}"] .mascot`);
    const result = engine.deliver(st, order.n);
    if (!result) return;
    result.from.forEach((src, i) => {
      const from = src.cell !== undefined ? board.current?.spotOf(src.cell) : elementSpot(document.documentElement.dataset.layout === 'wide' ? `[data-shelf="${src.bag}"]` : '[data-bag]');
      if (from && to) fx.current?.fly(itemIcon(order.items[i]), from, to, i * 90);
    });
    setLeaving((l) => [...l, result.order]);
    later(1100, () => setLeaving((l) => l.filter((o) => o.n !== order.n)));
    later(430, () => {
      audio.coin();
      audio.chime();
      if (to) fx.current?.confetti(to.x, to.y);
      buzz(45);
    });
    setSelected(null);
    tutorialDone();
    // chốt xong đơn đầu là hết hướng dẫn; chờ pháo hoa rồi mới rời bàn tập
    if (guiding) {
      if (practice) later(1800, finishFtue);
      else finishFtue();
    }
    const before = streak.current.level;
    streak.current = engine.feverDeliver(streak.current, result.tip > 0);
    // chốt trúng Đơn Nóng: lửa lên thêm một nấc
    if (result.hot) {
      streak.current = engine.feverDeliver(streak.current, true);
      if (stage === 2) say('toast.hot');
    }
    st.bestStreak = Math.max(st.bestStreak ?? 1, streak.current.level);
    if (streak.current.level === 3) {
      audio.win();
      later(500, () => say('toast.rush', { n: RULES.rushTaps }));
    } else if (stage === 2 && streak.current.level > before) later(500, () => say('toast.streak', { n: streak.current.level }));
    commit((s) => ({ coins: s.coins + result.base + result.tip, hearts: s.hearts + result.hearts, daily: quest(s, 'serve') }));
  };

  const sellSelected = () => {
    if (selected === null) return;
    const sold = engine.sell(st, selected);
    if (!sold) return;
    audio.coin();
    setSale({ ...sold, until: Date.now() + RULES.undoMs });
    setSelected(null);
    commit((s) => ({ coins: s.coins + sold.price }));
  };
  const undo = () => {
    if (!sale || save.coins < sale.price) return;
    const at = engine.undoSell(st, sale);
    if (at === null) return say('toast.noRoom');
    board.current?.spawn(at, at);
    setSale(null);
    setSelected(at);
    commit((s) => ({ coins: s.coins - sale.price }));
  };

  const recharge = async () => {
    if (selected === null || !(await onRewarded('recharge'))) return;
    engine.recharge(st, selected);
    audio.sparkle();
    commit();
  };

  const takeOut = (slot: number, target?: number) => {
    const at = engine.fromBag(st, slot, target);
    if (at === null) return say('toast.noRoom');
    board.current?.spawn(at, at);
    setSelected(at);
    setBag(false);
    commit();
  };

  const refills = save.adStats.refillDate === dayKey(now) ? Math.max(0, AD_RULES.dailyRefills - save.adStats.refillsToday) : AD_RULES.dailyRefills;
  const addEnergy = async () => {
    if (refills <= 0 || !(await onRewarded('refill'))) return;
    const time = Date.now();
    commit((s) => {
      const e = engine.energyNow(s.energy, time);
      const used = s.adStats.refillDate === dayKey(time) ? s.adStats.refillsToday : 0;
      return {
        energy: { value: Math.max(e.value, Math.min(RULES.energyMax, e.value + RULES.adEnergy)), at: e.at },
        adStats: { ...s.adStats, refillsToday: used + 1, refillDate: dayKey(time) },
      };
    });
    audio.sparkle();
    setRefill(false);
  };
  const openChest = () => {
    audio.win();
    commit((s) => {
      if (s.daily.opened || !questsDone(s.daily)) return {};
      return { ...give(s, chestReward(s.daily.date)), daily: { ...s.daily, opened: true } };
    });
  };

  const popBubble = async (pay: boolean) => {
    if (bubble === null) return;
    const c = st.board[bubble];
    if (c?.t !== 'bubble') return setBubble(null);
    const price = engine.bubblePrice(c.id);
    if (pay ? saveRef.current.coins < price : !(await onRewarded('bubble'))) return;
    if (!engine.openBubble(st, bubble)) return;
    audio.sparkle();
    board.current?.merged(bubble, parseItem(c.id).level, false);
    setSelected(bubble);
    setBubble(null);
    commit(pay ? (s) => ({ coins: s.coins - price }) : undefined);
  };

  const claimAlbum = (id: ItemKey) => {
    const time = Date.now();
    audio.coin();
    commit((s) => {
      if (s.album.claimed.includes(id) || !s.album.found.includes(id)) return {};
      const r = albumReward(id);
      const e = engine.energyNow(s.energy, time);
      return {
        album: { ...s.album, claimed: [...s.album.claimed, id] },
        coins: s.coins + r.coins,
        energy: { value: Math.max(e.value, Math.min(RULES.energyMax, e.value + r.energy)), at: e.at },
      };
    });
  };

  const firstClear = st.shop !== ENDLESS && !save.merge.cleared.includes(st.shop);
  const nextShop = firstClear ? ((st.shop + 1) as ShopId) : null;
  const bonus = st.shop === ENDLESS ? NIGHT_BONUS : firstClear ? SHOPS[st.shop].bonus : 0;
  const stars = shiftStars(st.shop, st.spent ?? 0);
  const starCoins = starBonus(st.shop, stars);
  const claim = async (double: boolean) => {
    if (claiming.current) return;
    claiming.current = true;
    if (double && !(await onRewarded('doubleCoins'))) return void (claiming.current = false);
    st.claimed = true;
    audio.coin();
    const extra = bonus + starCoins + (double ? st.goods + st.tips + bonus + starCoins : 0);
    const time = Date.now();
    commit((s) => {
      const e = engine.energyNow(s.energy, time);
      return {
        coins: s.coins + extra,
        stars: { ...s.stars, [`shop${st.shop}`]: Math.max(stars, s.stars[`shop${st.shop}`] ?? 0) },
        energy: nextShop === null ? e : { value: Math.max(e.value, Math.min(RULES.energyMax, e.value + RULES.openEnergy)), at: e.at },
      };
    });
    onClaimed(st.shop, nextShop, double);
  };

  // ---------- phần hiển thị ----------
  const energy = engine.energyNow(save.energy, now);
  const cell = selected === null ? null : st.board[selected];
  const have = new Set<string>([...st.board.flatMap((c) => (c?.t === 'item' ? [c.id] : [])), ...(st.bag.filter(Boolean) as string[])]);
  // chưa chốt đơn nào: chỉ một phiếu cho đỡ rối
  const shown = [...leaving, ...st.orders.filter((o) => !leaving.some((l) => l.n === o.n))].sort((a, b) => a.n - b.n).slice(0, stage === 0 ? 1 : Math.max(st.orders.length, 1));
  const name = (id: ItemKey) => t(`item.${id}` as TKey);
  const place = t(`floor.${shopKey(st.shop)}`);
  const bagSize = st.bag.length;
  const tools = (['star', 'split'] as const).filter((id) => save.tools[id] > 0 || reached(save.merge) >= TOOL_GIFTS.find((g) => g.tool === id)!.shop);
  const fire = streak.current;
  const news = unclaimed(save.album).length;
  const bubbled = bubble === null ? null : st.board[bubble];
  const tutorial = !save.tutorialDone && st.shop === 0 && !done ? (engine.mergePairs(st).length ? 'tut.merge' : 'tut.tap') : null;
  const selling = sale && sale.until > now ? sale : null;

  const strip = () => {
    if (cell?.t === 'item') {
      const { level } = parseItem(cell.id);
      const max = !nextItem(cell.id);
      return (
        <>
          <img src={itemUrl(cell.id)} alt="" />
          <span className="strip-name">
            <b>{name(cell.id)}</b>
            <small>{max ? t('sel.max', { n: level }) : t('sel.level', { n: level })}</small>
          </span>
          <button className="btn3d strip-store" onClick={() => store(selected!)}>
            {t('sel.store')}
          </button>
          <button className="btn3d btn-primary strip-sell" onClick={sellSelected}>
            {t('sel.sell', { n: sellValue(cell.id) })} 🪙
          </button>
        </>
      );
    }
    if (selling) {
      return (
        <>
          <img src={itemUrl(selling.id)} alt="" />
          <span className="strip-name">
            <b>{t('sel.sold', { name: name(selling.id) })}</b>
          </span>
          <button className="btn3d btn-sky strip-undo" disabled={save.coins < selling.price} onClick={undo}>
            {t('sel.undo', { n: Math.ceil((selling.until - now) / 1000) })}
          </button>
        </>
      );
    }
    if (cell?.t === 'gen') {
      const rest = cell.until - now;
      return (
        <>
          <img src={itemUrl(`gen-${cell.g}`)} alt="" />
          <span className="strip-name">
            <b>{t(`gen.${cell.g}`)}</b>
            <small>{rest > 0 ? t('sel.rest', { n: Math.ceil(rest / 1000) }) : t('sel.gen', { n: RULES.genUses - (cell.until ? 0 : cell.uses) })}</small>
          </span>
          {rest > 0 && ads.canReward() && (
            <button className="btn3d btn-sky strip-recharge" onClick={() => void recharge()}>
              ▶ {t('sel.recharge')}
            </button>
          )}
        </>
      );
    }
    if (cell?.t === 'wrap') {
      return (
        <>
          <img src={itemUrl(cell.id)} alt="" className="ghost" />
          <span className="strip-name">
            <small>{t('sel.wrap', { name: name(cell.id) })}</small>
          </span>
        </>
      );
    }
    if (cell?.t === 'crate' || cell?.t === 'glass') {
      return (
        <>
          <img src={itemUrl(cell.id)} alt="" className="ghost" />
          <span className="strip-name">
            <b>{t(`cell.${cell.t}`)}</b>
            <small>{t(`sel.${cell.t}`, { n: cell.hp })}</small>
          </span>
        </>
      );
    }
    if (cell?.t === 'conv') {
      const need = engine.convNeed(cell);
      return (
        <>
          <img src={itemUrl(need)} alt="" className={cell.left ? '' : 'ghost'} />
          <span className="strip-name">
            <b>{t('cell.conv')}</b>
            <small>{cell.left ? t('conv.ready', { n: cell.left }) : cell.batches ? t('conv.need', { name: name(need) }) : t('conv.spent')}</small>
          </span>
        </>
      );
    }
    if (cell?.t === 'scrap') return <span className="strip-hint">{t('sel.scrap')}</span>;
    return <span className="strip-hint">{t(tutorial ?? 'sel.hint')}</span>;
  };

  const par = PAR[st.shop][0];
  const parMeter = () => (
    <small className="par" data-stars={stars} aria-label={t('stars.par', { used: st.spent ?? 0, par })}>
      <i>{'★'.repeat(stars)}<u>{'★'.repeat(3 - stars)}</u></i> ⚡{formatNumber(st.spent ?? 0)}/{formatNumber(par)}
    </small>
  );
  /** kéo món từ Kệ Kho lên bàn (iPad / màn rộng) */
  const shelfDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, dragged: false };
  };
  const shelfMove = (slot: number) => (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || (!p.dragged && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 9)) return;
    p.dragged = true;
    setGhost({ slot, x: e.clientX, y: e.clientY });
  };
  const shelfUp = (slot: number) => (e: React.PointerEvent) => {
    if (!press.current?.dragged) return;
    setGhost(null);
    const at = board.current?.cellAtClient(e.clientX, e.clientY);
    if (busy() || at === null || at === undefined) return;
    if (st.board[at]) {
      const done = engine.bagDrop(st, slot, at);
      if (done) return landed(at, at, done);
    }
    takeOut(slot, at);
  };

  return (
    <div ref={rootRef} className={`play ${reveal} ${practice ? 'practice' : ''}`} data-zone={buildingOf(st.shop)} data-stage={stage}>
      <header className="topbar">
        <button className="btn-round go-town" onClick={onHome} aria-label={t('hud.town')}>
          <IconHome />
          <small>{t('hud.town')}</small>
        </button>
        <span className="chip energy">
          <IconBolt />
          <span>
            <b>
              {formatNumber(energy.value)}/{formatNumber(RULES.energyMax)}
            </b>
            {energy.value < RULES.energyMax && <small>+1 {clock(energy.at + RULES.energyMs - now)}</small>}
          </span>
        </span>
        <CoinPill coins={save.coins} onClick={() => onShop()} />
        <span className="chip shift" title={t('stars.title')}>
          <b>{t('hud.shift', { n: st.served, max: engine.orderCount(st.shop) })}</b>
          {parMeter()}
        </span>
        <button className="btn-round open-settings" onClick={() => setMenu(true)} aria-label={t('settings.title')}>
          <IconGear />
        </button>
        {guiding && !paused && (
          <button className="ftue-skip" onClick={finishFtue}>
            {t('intro.skip')}
          </button>
        )}
      </header>

      <div className="shift-card">
        <b>{place}</b>
        <span>{t('hud.shift', { n: st.served, max: engine.orderCount(st.shop) })}</span>
        <i className="shift-bar">
          <i style={{ width: `${(st.served / engine.orderCount(st.shop)) * 100}%` }} />
        </i>
        {parMeter()}
      </div>

      <ProgressRow event={save.event} daily={save.daily} fire={fire} onQuests={() => setQuests(true)} />

      <section className="orders" aria-label={place} style={{ '--n': Math.max(1, shown.length) } as React.CSSProperties}>
        {shown.map((o) => (
          <OrderCard
            key={o.n}
            order={o}
            have={have}
            ready={!!engine.orderSources(st, o)}
            served={leaving.some((l) => l.n === o.n)}
            hot={st.hot === o.n}
            accessory={save.equippedAccessory}
            frame={save.equippedFrame}
            onServe={() => serve(o)}
          />
        ))}
        {done && !leaving.length && <p className="orders-done">{place} ✓</p>}
      </section>

      <main className="boardwrap">
        <canvas ref={canvasRef} className="board" />
        {toast && (
          <div key={toast.key} className="toast" role="status">
            {toast.text}
          </div>
        )}
      </main>

      <div className="shelf" aria-label={t('bag.title', { n: engine.bagCount(st), max: bagSize })}>
        <span className="shelf-name">{t('bag.title', { n: engine.bagCount(st), max: bagSize })}</span>
        <div className="shelf-slots" style={{ '--n': bagSize } as React.CSSProperties}>
          {st.bag.map((id, i) => (
            <button
              key={i}
              className={`shelf-slot ${id ? 'full' : ''}`}
              data-shelf={i}
              aria-label={id ? name(id) : undefined}
              onPointerDown={id ? shelfDown : undefined}
              onPointerMove={id ? shelfMove(i) : undefined}
              onPointerUp={id ? shelfUp(i) : undefined}
              onPointerCancel={() => setGhost(null)}
              onClick={(e) => {
                if (press.current?.dragged) return void (press.current = null);
                const b = e.currentTarget.getBoundingClientRect();
                if (!id && selected === null) showTip('bag', { x: b.x, y: b.y, w: b.width, h: b.height });
                if (id) takeOut(i);
                else if (selected !== null) store(selected);
              }}
            >
              {id && <img src={itemUrl(id)} alt="" />}
              {id && <small>{parseItem(id).level}</small>}
            </button>
          ))}
        </div>
      </div>

      <footer className="dock">
        <div className={`strip ${tutorial && !cell ? 'strip-tutorial' : ''}`}>
          {/* đang chọn một ô thì nhường chỗ: chỉ giữ đạo cụ còn hàng */}
          {tools.filter((id) => !cell || save.tools[id] > 0).map((id) => (
            <button
              key={id}
              className={`tool-btn tool-${id} ${armed === id ? 'on' : ''}`}
              aria-label={t(`tool.${id}`)}
              aria-pressed={armed === id}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                press.current = { x: e.clientX, y: e.clientY, dragged: false };
              }}
              onPointerMove={(e) => {
                const p = press.current;
                if (!p || (!p.dragged && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 9)) return;
                p.dragged = true;
                setGhost({ tool: id, x: e.clientX, y: e.clientY });
              }}
              onPointerUp={(e) => {
                if (!press.current?.dragged) return;
                setGhost(null);
                const at = board.current?.cellAtClient(e.clientX, e.clientY);
                if (at !== null && at !== undefined) useTool(id, at);
              }}
              onPointerCancel={() => setGhost(null)}
              onClick={() => {
                // vừa kéo xong thì không tính là bấm
                if (press.current?.dragged) return void (press.current = null);
                if (save.tools[id] < 1) return onShop('tools');
                setArmed(armed === id ? null : id);
                if (armed !== id) say(id === 'star' ? 'tool.hintStar' : 'tool.hintSplit');
              }}
            >
              <span aria-hidden="true">{TOOL_ICON[id]}</span>
              <b>{save.tools[id]}</b>
            </button>
          ))}
          {strip()}
        </div>
        <nav className="navrow">
          <button className={`btn3d boost-btn boost-${boost}`} onClick={cycleBoost} aria-label={t('boost.label', { n: boost })}>
            <IconBolt />
            <b>×{boost}</b>
          </button>
          <button
            className="btn3d open-bag"
            data-bag
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              if (!engine.bagCount(st)) showTip('bag', { x: b.x, y: b.y, w: b.width, h: b.height });
              setBag(true);
            }}
          >
            <IconBag />
            <span>{t('bag.title', { n: engine.bagCount(st), max: bagSize })}</span>
          </button>
          <button className="btn3d open-album" onClick={() => setAlbum(true)}>
            <IconBook />
            <span>{t('nav.album')}</span>
            {news > 0 && <i className="new-dot" aria-label={t('album.new', { n: news })} />}
          </button>
          <button className="btn3d btn-sky open-map" onClick={onMap}>
            <IconMap />
            <span>{t('nav.map')}</span>
          </button>
          <button className="btn3d open-shop" onClick={() => onShop()}>
            <IconShop />
            <span>{t('nav.shop')}</span>
          </button>
        </nav>
      </footer>
      <canvas ref={fxRef} className="fx" />
      {!paused && demo && (
        <Spotlight step="unwrap" gesture="drag" caption={t('ftue.unwrap')} targets={() => [cellBox(demo.from), cellBox(demo.to)].filter((b) => b !== null)} />
      )}
      {!paused && step && (
        <Spotlight
          step={step.kind}
          gesture={step.kind === 'merge' ? 'drag' : 'tap'}
          caption={t(`ftue.${step.kind}`)}
          targets={() => (step.kind === 'tap' ? [cellBox(step.cell)] : step.kind === 'merge' ? [cellBox(step.from), cellBox(step.to)] : [elementBox(`[data-order="${step.order}"]`)]).filter((b) => b !== null)}
          point={step.kind === 'serve' ? () => elementBox(`[data-order="${step.order}"] .serve`) : undefined}
        />
      )}
      {tip && !paused && (
        <p key={tip.id} className={`micro ${tip.below ? 'below' : ''}`} data-tip={tip.id} style={{ left: tip.x, top: tip.y, transform: tip.below ? undefined : 'translateY(-100%)', '--arrow': `calc(50% + ${tip.arrow}px)` } as React.CSSProperties} role="status">
          {tip.text}
        </p>
      )}
      {ghost && (
        <span className="tool-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
          {ghost.tool ? TOOL_ICON[ghost.tool] : st.bag[ghost.slot!] && <img src={itemUrl(st.bag[ghost.slot!]!)} alt="" />}
        </span>
      )}

      {bag && (
        <Modal title={t('bag.title', { n: engine.bagCount(st), max: bagSize })} onClose={() => setBag(false)}>
          <p className="note">{t('bag.hint')}</p>
          <div className="bag-slots">
            {st.bag.map((id, i) => (
              <button key={i} className="bag-slot" disabled={!id} onClick={() => takeOut(i)} aria-label={id ? name(id) : undefined}>
                {id && <img src={itemUrl(id)} alt="" />}
                {id && <small>{t('sel.level', { n: parseItem(id).level })}</small>}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {album && <DiscoveryAlbumModal album={save.album} onClaim={claimAlbum} onClose={() => setAlbum(false)} />}
      {quests && <QuestModal daily={save.daily} onOpenChest={openChest} onClose={() => setQuests(false)} />}
      {refill && (
        <Modal title={t('energy.title')} onClose={() => setRefill(false)}>
          <p className="note">{t('toast.energy', { t: clock(energy.at + RULES.energyMs - now) })}</p>
          <button className="btn3d btn-sky wide refill-btn" onClick={() => void addEnergy()}>
            ▶ {t('energy.watch', { n: RULES.adEnergy })}
          </button>
          <p className="note">{t('energy.left', { n: refills, max: AD_RULES.dailyRefills })}</p>
        </Modal>
      )}
      {bubbled?.t === 'bubble' && (
        <Modal title={t('bubble.title')} onClose={() => setBubble(null)}>
          <div className="bubble-view">
            <img src={itemUrl(bubbled.id)} alt="" />
            <b>{name(bubbled.id)}</b>
            <small>{t('bubble.hint', { n: Math.ceil(bubbled.left / 1000) })}</small>
          </div>
          <div className="stack">
            <button className="btn3d btn-primary wide bubble-buy" disabled={save.coins < engine.bubblePrice(bubbled.id)} onClick={() => void popBubble(true)}>
              {t('bubble.buy', { n: engine.bubblePrice(bubbled.id) })} 🪙
            </button>
            {ads.canReward() && (
              <button className="btn3d btn-sky wide bubble-watch" onClick={() => void popBubble(false)}>
                ▶ {t('bubble.watch')}
              </button>
            )}
          </div>
        </Modal>
      )}
      {menu && (
        <SettingsModal save={save} update={update} onClose={() => setMenu(false)} place={place} onLanguage={onLanguage} onReset={onReset} onMap={onMap} onHome={onHome} onIntro={onIntro} onTutorial={onTutorial} />
      )}
      {receipt && (
        <ShiftReceipt
          place={place}
          goods={st.goods}
          tips={st.tips}
          bonus={bonus}
          stars={stars}
          starBonus={starCoins}
          spent={st.spent ?? 0}
          par={PAR[st.shop][0]}
          energy={nextShop === null ? 0 : RULES.openEnergy}
          hearts={save.hearts}
          streak={st.bestStreak ?? 1}
          feverUps={st.feverUps ?? 0}
          canAd={ads.canReward()}
          onClaim={(double) => void claim(double)}
        />
      )}
    </div>
  );
}
