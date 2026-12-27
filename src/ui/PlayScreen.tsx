// Màn chơi Merge-2: nối engine thuần với bàn canvas, hàng khách, thanh đáy, âm thanh và hiệu ứng.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { IconBag, IconBolt, IconGear, IconHome, IconMap } from '../components/Icons';
import { ads, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { parseItem, RULES, sellValue, SHOPS } from '../game/mergeChains';
import * as engine from '../game/mergeEngine';
import { BAG_SIZE, type Energy, type ItemKey, type Order, type ShopId, type ShopState } from '../game/mergeTypes';
import type { SaveData } from '../game/types';
import { useI18n, type TKey } from '../i18n';
import { vibrate } from '../render/device';
import { itemIcon, itemUrl } from '../render/itemArt';
import { MergeBoard } from '../render/mergeBoardCanvas';
import { FxLayer, type Spot } from '../render/particles';
import { CoinPill } from './CoinPill';
import { Modal } from './Modal';
import { OrderCard } from './OrderCard';
import { SettingsModal } from './SettingsModal';
import { ShiftReceipt } from './ShiftReceipt';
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
}

const clone = (s: ShopState): ShopState => JSON.parse(JSON.stringify(s));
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

export function PlayScreen({ save, update, onLanguage, onReset, onMap, onHome, onIntro, onShop, onRewarded, onClaimed, overlay }: Props) {
  const { t, formatNumber } = useI18n();
  const adActive = useSyncExternalStore(ads.subscribe, ads.isShowingAd);
  const [st] = useState<ShopState>(() => {
    const id = save.merge.shop;
    const saved = save.merge.shops[id];
    if (!saved) return engine.createShop(id);
    const s = clone(saved);
    if (s.claimed) engine.restartShift(s);
    else engine.callOrders(s);
    return s;
  });
  const def = SHOPS[st.shop];
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [, setVersion] = useState(0);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [sale, setSale] = useState<(engine.Sale & { until: number }) | null>(null);
  const [leaving, setLeaving] = useState<Order[]>([]);
  const [menu, setMenu] = useState(false);
  const [bag, setBag] = useState(false);
  const [receipt, setReceipt] = useState(false);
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
      update((s) => ({ ...extra(s), merge: { ...s.merge, shops: { ...s.merge.shops, [snapshot.shop]: snapshot } } }));
      setVersion((v) => v + 1);
    },
    [st, update],
  );

  const say = (key: TKey, vars?: Record<string, string | number>) => setToast({ text: t(key, vars), key: performance.now() });
  const buzz = (pattern: number | number[]) => void vibrate(saveRef.current.haptics, pattern);
  const busy = () => receipt || menu || bag || ads.isShowingAd();

  const tutorialDone = () => {
    if (!saveRef.current.tutorialDone) update({ tutorialDone: true });
  };

  const dropCells = (from: number, to: number) => {
    const kind = engine.drop(st, from, to);
    if (!kind) {
      board.current?.shake(from);
      return audio.knock();
    }
    if (kind === 'merge' || kind === 'unwrap') {
      const level = parseItem((st.board[to] as { id: ItemKey }).id).level;
      const time = performance.now();
      chain.current = { step: time - chain.current.at < 2500 ? chain.current.step + 1 : 0, at: time };
      audio.mergePop(chain.current.step);
      if (kind === 'unwrap') audio.tear();
      board.current?.merged(to, level, kind === 'unwrap');
      if (level >= 4) {
        audio.sparkle();
        buzz(35);
        const spot = board.current?.spotOf(to);
        if (spot) fx.current?.ripple(spot.x, spot.y);
      } else buzz(12);
    } else audio.click();
    flash.current.until = 0;
    setSelected(to);
    commit();
  };

  const tapGen = (at: number) => {
    setSelected(at);
    const res = engine.spawn(st, at, energyRef.current, Date.now());
    if (res.ok) {
      energyRef.current = res.energy;
      board.current?.spawn(at, res.at);
      audio.pop(parseItem(res.id).level - 1);
      buzz(8);
      flash.current.until = 0;
      if (res.tired) say('toast.rest');
      commit(() => ({ energy: res.energy }));
      return;
    }
    if (res.reason === 'none') return;
    board.current?.shake(at);
    audio.knock();
    buzz(30);
    if (res.reason === 'rest') say('toast.rest');
    else if (res.reason === 'energy') say('toast.energy', { t: clock(energyRef.current.at + RULES.energyMs - Date.now()) });
    else {
      const cells = [...new Set(engine.mergePairs(st).flat())];
      flash.current = { cells, until: Date.now() + 2600 };
      say(cells.length ? 'toast.boardFull' : 'toast.boardFullNoPair');
    }
  };

  const tap = (at: number) => {
    if (busy()) return;
    const cell = st.board[at];
    const from = selectedRef.current;
    if (cell?.t === 'gen') return tapGen(at);
    if (cell && from !== null && from !== at && engine.canMerge(st, from, at)) return dropCells(from, at);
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

  const handlers = useRef({ tap, drop: dropCells, store, start: (_: number) => {} });
  handlers.current = {
    tap,
    drop: (from, to) => !busy() && dropCells(from, to),
    store,
    start: (from) => setSelected(from),
  };

  useEffect(() => {
    const b = new MergeBoard(canvasRef.current!, () => ({ state: st, selected: selectedRef.current, flash: flash.current }), {
      onTap: (i) => handlers.current.tap(i),
      onDrop: (a, z) => handlers.current.drop(a, z),
      onDropOutside: (from, x, y) => {
        if (document.elementFromPoint(x, y)?.closest('[data-bag]')) handlers.current.store(from);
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
        pairs: () => engine.mergePairs(st),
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

  const paused = menu || bag || receipt || adActive || overlay;
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const time = performance.now();
      if (!paused && !document.hidden) engine.tickTips(st, Math.min(1000, time - last));
      last = time;
      setNow(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [st, paused]);

  const done = engine.shiftDone(st);
  useEffect(() => {
    if (!done || st.claimed) return;
    later(1100, () => {
      audio.win();
      setSelected(null);
      setReceipt(true);
    });
  }, [done]);

  const serve = (order: Order) => {
    if (busy()) return;
    if (!engine.orderSources(st, order)) return say('toast.need', { items: order.items.map((i) => t(`item.${i}` as TKey)).join(' + ') });
    const to = elementSpot(`[data-order="${order.n}"] .mascot`);
    const result = engine.deliver(st, order.n);
    if (!result) return;
    result.from.forEach((src, i) => {
      const from = src.cell !== undefined ? board.current?.spotOf(src.cell) : elementSpot('[data-bag]');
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
    commit((s) => ({ coins: s.coins + result.base + result.tip, hearts: s.hearts + result.hearts }));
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
    if (selected === null || !(await onRewarded('revive'))) return;
    engine.recharge(st, selected);
    audio.sparkle();
    commit();
  };

  const takeOut = (slot: number) => {
    const at = engine.fromBag(st, slot);
    if (at === null) return say('toast.noRoom');
    board.current?.spawn(at, at);
    setSelected(at);
    setBag(false);
    commit();
  };

  const firstClear = !save.merge.cleared.includes(st.shop);
  const nextShop = firstClear && st.shop < SHOPS.length - 1 ? ((st.shop + 1) as ShopId) : null;
  const bonus = firstClear ? def.bonus : 0;
  const claim = async (double: boolean) => {
    if (claiming.current) return;
    claiming.current = true;
    if (double && !(await onRewarded('doubleCoins'))) return void (claiming.current = false);
    st.claimed = true;
    audio.coin();
    const extra = bonus + (double ? st.goods + st.tips + bonus : 0);
    const time = Date.now();
    commit((s) => {
      const e = engine.energyNow(s.energy, time);
      return {
        coins: s.coins + extra,
        energy: nextShop === null ? e : { value: Math.min(RULES.energyMax, e.value + RULES.openEnergy), at: e.at },
      };
    });
    onClaimed(st.shop, nextShop, double);
  };

  // ---------- phần hiển thị ----------
  const energy = engine.energyNow(save.energy, now);
  const cell = selected === null ? null : st.board[selected];
  const have = new Set<string>([...st.board.flatMap((c) => (c?.t === 'item' ? [c.id] : [])), ...(st.bag.filter(Boolean) as string[])]);
  const shown = [...leaving, ...st.orders.filter((o) => !leaving.some((l) => l.n === o.n))].sort((a, b) => a.n - b.n).slice(0, Math.max(st.orders.length, 1));
  const name = (id: ItemKey) => t(`item.${id}` as TKey);
  const tutorial = !save.tutorialDone && st.shop === 0 && !done ? (engine.mergePairs(st).length ? 'tut.merge' : 'tut.tap') : null;
  const selling = sale && sale.until > now ? sale : null;

  const strip = () => {
    if (cell?.t === 'item') {
      const { level, chain: c } = parseItem(cell.id);
      const max = level === (c === def.side ? 4 : 6);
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
    return <span className="strip-hint">{t(tutorial ?? 'sel.hint')}</span>;
  };

  return (
    <div className="play">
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
        <span className="chip shift">
          {t('hud.shift', { n: st.served, max: engine.orderCount(st.shop) })}
        </span>
        <button className="btn-round open-settings" onClick={() => setMenu(true)} aria-label={t('settings.title')}>
          <IconGear />
        </button>
      </header>

      <section className="orders" aria-label={t(`floor.${def.key}`)}>
        {shown.map((o) => (
          <OrderCard
            key={o.n}
            order={o}
            have={have}
            ready={!!engine.orderSources(st, o)}
            served={leaving.some((l) => l.n === o.n)}
            accessory={save.equippedAccessory}
            frame={save.equippedFrame}
            onServe={() => serve(o)}
          />
        ))}
        {done && !leaving.length && <p className="orders-done">{t(`floor.${def.key}`)} ✓</p>}
      </section>

      <main className="boardwrap">
        <canvas ref={canvasRef} className="board" />
        {toast && (
          <div key={toast.key} className="toast" role="status">
            {toast.text}
          </div>
        )}
      </main>

      <footer className="dock">
        <div className={`strip ${tutorial && !cell ? 'strip-tutorial' : ''}`}>{strip()}</div>
        {/* chừa chỗ cho công tắc ⚡×N và nút Sổ ở đợt 2 */}
        <nav className="navrow">
          <button className="btn3d open-bag" data-bag onClick={() => setBag(true)}>
            <IconBag /> {t('bag.title', { n: engine.bagCount(st), max: BAG_SIZE })}
          </button>
          <button className="btn3d btn-sky open-map" onClick={onMap}>
            <IconMap /> {t('nav.map')}
          </button>
          <button className="btn3d open-shop" onClick={() => onShop()}>
            🛒 {t('shop.title')}
          </button>
        </nav>
      </footer>
      <canvas ref={fxRef} className="fx" />

      {bag && (
        <Modal title={t('bag.title', { n: engine.bagCount(st), max: BAG_SIZE })} onClose={() => setBag(false)}>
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
      {menu && (
        <SettingsModal save={save} update={update} onClose={() => setMenu(false)} place={t(`floor.${def.key}`)} onLanguage={onLanguage} onReset={onReset} onMap={onMap} onHome={onHome} onIntro={onIntro} />
      )}
      {receipt && (
        <ShiftReceipt
          place={t(`floor.${def.key}`)}
          goods={st.goods}
          tips={st.tips}
          bonus={bonus}
          energy={nextShop === null ? 0 : RULES.openEnergy}
          hearts={save.hearts}
          canAd={ads.canReward()}
          onClaim={(double) => void claim(double)}
        />
      )}
    </div>
  );
}
