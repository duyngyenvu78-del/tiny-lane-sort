// Nối engine thuần với canvas, HUD, âm thanh và hiệu ứng.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ads, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { DESIGNED_LEVELS, makeLevel } from '../game/buildings';
import * as engine from '../game/engine';
import { BOOSTER_PRICE, REVIVE_PRICE } from '../game/prices';
import type { ShopTab } from './ShopModal';
import { legalActions, smartMove } from '../game/solver';
import type { BoosterId, CategoryId, GameEvent, GameState, SaveData } from '../game/types';
import { useI18n, type TKey } from '../i18n';
import { vibrate } from '../render/device';
import { keySprite } from '../render/gadgets';
import { FxLayer, type Spot } from '../render/particles';
import { Scene } from '../render/sceneCanvas';
import { prewarmSprites, sprite } from '../render/spriteAtlas';
import { BottomBar } from './BottomBar';
import { Modal } from './Modal';
import { ResultModal, type Result } from './ResultModal';
import { SettingsModal } from './SettingsModal';
import { TopHud, type Flash } from './TopHud';

interface Props {
  index: number;
  save: SaveData;
  update(patch: Partial<SaveData> | ((s: SaveData) => Partial<SaveData>)): void;
  onLanguage(): void;
  onReset(): void;
  onReplay(): void;
  onNext(): void;
  /** chơi lại từ màn kết quả (có thể kèm interstitial) */
  onRetry(): void;
  onMap(): void;
  onRewarded(p: Placement): Promise<boolean>;
  onLevelEnd(): void;
  onHome(): void;
  onIntro(): void;
  onShop(tab?: ShopTab): void;
  /** App đang mở hộp nào đó (cửa hàng, ngôn ngữ): dừng đồng hồ */
  overlay: boolean;
}

function elementSpot(selector: string): Spot | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, size: Math.min(b.width, b.height, 46) };
}

export function PlayScreen(props: Props) {
  const { index, save, update, onLanguage, onReset, onReplay, onNext, onRetry, onMap, onRewarded, onLevelEnd, onHome, onIntro, onShop, overlay } = props;
  const adActive = useSyncExternalStore(ads.subscribe, ads.isShowingAd);
  const { t } = useI18n();
  const [game] = useState<GameState>(() => {
    const level = makeLevel(index);
    prewarmSprites(level.items.map((i) => i.itemId));
    return engine.createGame(level, save.mode);
  });
  const [, setVersion] = useState(0);
  const [flashes, setFlashes] = useState<(Flash | null)[]>([null, null, null]);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [menu, setMenu] = useState(false);
  const [shop, setShop] = useState<BoosterId | null>(null);
  const incoming = useRef(new Set<number>());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const fx = useRef<FxLayer | null>(null);
  const timers = useRef(new Set<number>());
  const taps = useRef(0);
  const saveRef = useRef(save);
  saveRef.current = save;

  const later = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  /** máy không rung được (iOS): rung nhẹ màn chơi thay thế */
  const buzz = useCallback((enabled: boolean, pattern: number | number[]) => {
    if (!enabled || vibrate(enabled, pattern)) return;
    const el = document.querySelector('.playfield');
    el?.classList.remove('micro-shake');
    void (el as HTMLElement | null)?.offsetWidth;
    el?.classList.add('micro-shake');
  }, []);

  const say = useCallback((key: TKey) => setToast({ text: t(key), key: performance.now() }), [t]);

  const counted = useRef(false);
  const acted = useRef(false);
  const refresh = () => {
    audio.setDanger(!game.over && game.waiting.length >= game.capacity - 1);
    scene.current?.refresh();
    setVersion((v) => v + 1);
  };

  const finish = (outcome: NonNullable<GameState['over']>) => {
    const peak = game.peakWaiting;
    const capacity = game.capacity;
    const win = outcome === 'win';
    const stars = win ? engine.starsFor(game) : 0;
    const coins = win ? engine.coinsFor(game) : 0;
    if (win) {
      update((s) => ({
        coins: s.coins + coins,
        stars: { ...s.stars, [index]: Math.max(s.stars[index] ?? 0, stars) },
        best: { ...s.best, [index]: Math.max(s.best[index] ?? 0, game.score) },
      }));
    }
    if (!counted.current) onLevelEnd();
    counted.current = true;
    later(900, () => {
      (win ? audio.win : audio.lose)();
      setResult({ outcome, stars, coins, score: game.score, combo: game.maxCombo, clean: engine.cleanliness(game), peak, capacity });
    });
  };

  /** phát lại các sự kiện engine thành đường bay, âm thanh, hoa giấy */
  const play = (events: GameEvent[]) => {
    const settings = saveRef.current;
    let delay = 0;
    idleSince.current = performance.now();
    if (events.some((e) => e.t === 'tray' || e.t === 'wait' || e.t === 'container')) acted.current = true;
    for (const ev of events) {
      if (ev.t === 'blocked') {
        scene.current?.shake(ev.uid);
        audio.knock();
        buzz(settings.haptics, 30);
        say('toast.covered');
      } else if (ev.t === 'tether') {
        scene.current?.shake(ev.uid);
        scene.current?.tug(ev.uid);
        audio.twang();
        buzz(settings.haptics, 20);
        say('toast.pair');
      } else if (ev.t === 'unwrap') {
        scene.current?.popIn(ev.uid);
        audio.rustle();
      } else if (ev.t === 'key') {
        const from = scene.current?.spotOf(ev.uid);
        const to = scene.current?.containerSpot(ev.id);
        if (from && to) fx.current?.fly(keySprite(), from, { ...to, size: 40 });
        say('toast.key');
      } else if (ev.t === 'unlock') {
        later(delay + 250, () => {
          audio.unlatch();
          const spot = scene.current?.containerSpot(ev.id);
          if (spot) fx.current?.confetti(spot.x, spot.y, 16);
        });
      } else if (ev.t === 'locked') {
        audio.knock();
        buzz(settings.haptics, 30);
        say('toast.locked');
      } else if (ev.t === 'tray') {
        const item = game.level.items[ev.uid];
        const origin =
          ev.fromSlot !== undefined
            ? elementSpot(`[data-slot="${ev.fromSlot}"]`)
            : (scene.current?.spotOf(ev.uid) ?? null);
        const to = elementSpot(`[data-tray="${ev.tray}"] .tray-sample`);
        incoming.current.delete(ev.uid);
        if (origin && to) fx.current?.fly(sprite(item.itemId), origin, to, delay);
        const combo = game.combo;
        later(delay, () => {
          audio.pop(item.layer);
          if (combo >= 2) audio.combo(combo);
        });
        delay += 90;
      } else if (ev.t === 'wait') {
        const item = game.level.items[ev.uid];
        const from = scene.current?.spotOf(ev.uid);
        const to = elementSpot(`[data-slot="${ev.slot}"]`);
        if (from && to) {
          incoming.current.add(ev.uid);
          fx.current?.fly(sprite(item.itemId), from, to, 0, () => {
            incoming.current.delete(ev.uid);
            setVersion((v) => v + 1);
          });
        }
        audio.park();
        if (game.waiting.length >= game.capacity - 1) {
          audio.heartbeat();
          buzz(settings.haptics, [30, 60, 30]);
          say('toast.danger');
        } else if (game.waiting.length >= game.capacity - 2) {
          buzz(settings.haptics, [20, 40, 20]);
          say('toast.full');
        }
      } else if (ev.t === 'complete') {
        const flash = { cat: ev.cat as CategoryId, key: performance.now() + ev.tray };
        const set = (v: Flash | null) => setFlashes((f) => f.map((old, i) => (i === ev.tray ? v : old)));
        set(flash);
        later(delay + 420, () => {
          const spot = elementSpot(`[data-tray="${ev.tray}"]`);
          if (spot) fx.current?.confetti(spot.x, spot.y);
          audio.chime();
          scene.current?.celebrate();
          buzz(saveRef.current.haptics, 45);
        });
        later(delay + 1100, () => setFlashes((f) => f.map((old, i) => (i === ev.tray && old?.key === flash.key ? null : old))));
      } else if (ev.t === 'container') {
        scene.current?.opened(ev.id);
        if (ev.kind === 'drawer') audio.wood();
        else if (ev.kind === 'curtain') audio.curtain();
        else audio.lid();
      } else if (ev.t === 'fever') {
        audio.fever();
        audio.boost();
        say('toast.fever');
      } else if (ev.t === 'over') {
        finish(ev.result);
      }
    }
    refresh();
  };

  useEffect(() => () => audio.setDanger(false), []);

  // tên phòng hiện thoáng ở mép dưới khi vào màn
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setEntering(false), 1500);
    return () => clearTimeout(id);
  }, []);
  const place = index < DESIGNED_LEVELS ? t(`floor.${game.level.theme}`) : t('map.bonus');

  /** màn 1 dạy bằng bàn tay: một cú nhặt đúng khay (đang đè món khác) rồi ngăn kéo */
  const updateTutorial = () => {
    if (!scene.current) return;
    const active = index === 0 && !saveRef.current.tutorialDone && !game.over;
    const match = () =>
      engine.accessibleItems(game).find((u) => engine.trayFor(game, game.level.items[u].cat) >= 0) ?? null;
    scene.current.tutorialUid = active && taps.current < 2 ? match() : null;
    scene.current.tutorialBox = active && taps.current >= 2 ? game.level.containers[0].id : null;
  };

  const handlers = useRef({ item: (_: number) => {}, box: (_: string) => {} });
  handlers.current = {
    item: (uid) => {
      if (result || menu || ads.isShowingAd()) return;
      const events = engine.tapItem(game, uid);
      if (events.length && events[0].t !== 'blocked' && ++taps.current >= 8 && index === 0 && !saveRef.current.tutorialDone) {
        update({ tutorialDone: true });
      }
      play(events);
      updateTutorial();
    },
    box: (id) => {
      if (result || menu || ads.isShowingAd()) return;
      const events = engine.openContainer(game, id);
      if (index === 0 && events[0]?.t === 'container' && !saveRef.current.tutorialDone) update({ tutorialDone: true });
      play(events);
      updateTutorial();
    },
  };

  useEffect(() => {
    const s = new Scene(canvasRef.current!, game, {
      onItem: (uid) => handlers.current.item(uid),
      onContainer: (id) => handlers.current.box(id),
      onTouch: (x, y) => fx.current?.ripple(x, y),
    });
    scene.current = s;
    fx.current = new FxLayer(fxRef.current!);
    updateTutorial();
    if (new URLSearchParams(location.search).has('debug')) {
      // cửa hậu cho smoke test
      (window as unknown as { __tls?: unknown }).__tls = {
        game,
        scene: s,
        accessible: () => engine.accessibleItems(game),
        legal: () => legalActions(game),
        smart: () => smartMove(game),
        trayFor: (uid: number) => engine.trayFor(game, game.level.items[uid].cat),
      };
    }
    const pending = timers.current;
    return () => {
      s.destroy();
      fx.current?.destroy();
      pending.forEach(clearTimeout);
      pending.clear();
    };
    // game cố định trong suốt vòng đời màn
  }, [game]);

  useEffect(updateTutorial, [save.tutorialDone]);
  useEffect(() => {
    if (fx.current) fx.current.style = save.equippedTapFx;
  }, [save.equippedTapFx, game]);

  // màn làm quen: đứng yên 5 giây hoặc khay chờ 5/7 thì nháy một món đang lộ, đúng khay
  const [beat, setBeat] = useState(0);
  const idleSince = useRef(performance.now());
  useEffect(() => {
    if (index !== 0) return;
    const id = setInterval(() => setBeat((b) => b + 1), 1000);
    return () => clearInterval(id);
  }, [index]);
  useEffect(() => {
    if (index !== 0 || game.over || menu || shop || overlay || adActive) {
      idleSince.current = performance.now();
      return;
    }
    const crowded = game.waiting.length >= game.capacity - 2;
    if (!crowded && performance.now() - idleSince.current < 5000) return;
    const uid = engine.accessibleItems(game).find((u) => engine.trayFor(game, game.level.items[u].cat) >= 0 && !engine.isWrapped(game, u));
    if (uid === undefined) return;
    scene.current?.highlight([uid], 1800);
    idleSince.current = performance.now() - 2500;
  }, [beat, game.waiting.length]);

  const paused = menu || shop !== null || result !== null || adActive || overlay;
  useEffect(() => {
    if (game.mode !== 'rush' || paused) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = document.hidden ? 0 : Math.min(1, (now - last) / 1000);
      last = now;
      const events = engine.tick(game, dt);
      if (events.length) play(events);
      else setVersion((v) => v + 1);
    }, 250);
    return () => clearInterval(id);
  }, [game, paused]);

  /** trả về false nếu booster không có tác dụng (không trừ lượt) */
  const runBooster = (id: BoosterId): boolean => {
    if (game.over || ads.isShowingAd()) return false;
    if (id === 'hint') {
      const uids = engine.hintItems(game);
      if (!uids.length) return say('toast.noTarget'), false;
      game.boosterUses++;
      scene.current?.highlight(uids);
      audio.combo(3);
    } else if (id === 'magnet') {
      const hidden = new Map(
        game.level.items
          .filter((i) => game.status[i.uid] === 'hidden')
          .map((i) => [i.uid, scene.current!.containerSpot(i.hiddenInsideContainerId!)] as const),
      );
      const events = engine.useMagnet(game);
      if (!events.length) return say('toast.noTarget'), false;
      // món hút từ ngăn kéo đóng: bay ra từ ngăn
      for (const ev of events) {
        if (ev.t === 'tray' && hidden.has(ev.uid)) {
          const to = elementSpot(`[data-tray="${ev.tray}"]`);
          if (to) fx.current?.fly(sprite(game.level.items[ev.uid].itemId), hidden.get(ev.uid)!, to);
        }
      }
      play(events.filter((ev) => !(ev.t === 'tray' && hidden.has(ev.uid))));
    } else if (id === 'undo') {
      const slotsBefore = game.waiting.slice();
      const uid = engine.useUndo(game);
      if (uid === null) return say('toast.noUndo'), false;
      const from = elementSpot(`[data-slot="${slotsBefore.indexOf(uid)}"]`);
      const to = scene.current?.spotOf(uid);
      if (from && to) fx.current?.fly(sprite(game.level.items[uid].itemId), from, to);
      scene.current?.popIn(uid);
      acted.current = true;
      audio.park();
      refresh();
    } else {
      if (!engine.expandBag(game)) return false;
      audio.lid();
      refresh();
    }
    updateTutorial();
    return true;
  };

  const useBooster = (id: BoosterId) => {
    if (save.boosters[id] <= 0) return setShop(id);
    if (runBooster(id)) update((s) => ({ boosters: { ...s.boosters, [id]: s.boosters[id] - 1 } }));
  };

  /** nhận 1 booster từ quảng cáo */
  const grant = (id: BoosterId) => {
    update((s) => ({ boosters: { ...s.boosters, [id]: s.boosters[id] + 1 } }));
    setShop(null);
  };
  /** mua rồi dùng luôn; nếu lúc này chưa dùng được thì cất vào túi */
  const buyAndUse = (id: BoosterId) => {
    const price = BOOSTER_PRICE[id];
    if (saveRef.current.coins < price) return;
    setShop(null);
    audio.coin();
    const used = runBooster(id);
    update((s) => ({ coins: s.coins - price, boosters: used ? s.boosters : { ...s.boosters, [id]: s.boosters[id] + 1 } }));
  };

  const revive = async (kind: engine.ReviveKind, coins: boolean) => {
    if (coins) {
      if (saveRef.current.coins < REVIVE_PRICE) return;
    } else if (!(await onRewarded('revive'))) return;
    if (engine.revive(game, kind)) {
      if (coins) update((s) => ({ coins: s.coins - REVIVE_PRICE }));
      incoming.current.clear();
      setResult(null);
      refresh();
    }
  };

  return (
    <div className="play">
      <TopHud
        game={game}
        coins={save.coins}
        accessory={save.equippedAccessory}
        frame={save.equippedFrame}
        onShop={() => onShop()}
        flashes={flashes}
        incoming={incoming.current}
        combo={game.combo}
        clean={engine.cleanliness(game)}
        onPause={() => setMenu(true)}
      />
      <main className="playfield">
        <canvas ref={canvasRef} className="room" />
        {entering && <div className="room-tag">{place}</div>}
        {toast && (
          <div key={toast.key} className="toast" role="status">
            {toast.text}
          </div>
        )}
      </main>
      <BottomBar boosters={save.boosters} bagUsed={game.capacity > engine.BASE_CAPACITY} onUse={useBooster} />
      <canvas ref={fxRef} className="fx" />
      {menu && (
        <SettingsModal
          save={save}
          update={update}
          onClose={() => setMenu(false)}
          place={place}
          onLanguage={onLanguage}
          onReset={onReset}
          onRestart={onReplay}
          onMap={onMap}
          onHome={onHome}
          onIntro={onIntro}
          dirty={acted.current && !game.over}
        />
      )}
      {shop && (
        <Modal title={t('booster.get', { name: t(`booster.${shop}`) })} onClose={() => setShop(null)}>
          <div className="stack">
            <button className="btn3d btn-primary wide booster-buy" disabled={save.coins < BOOSTER_PRICE[shop]} onClick={() => buyAndUse(shop)}>
              {t('shop.buyUse', { price: BOOSTER_PRICE[shop] })}
            </button>
            {save.coins < BOOSTER_PRICE[shop] && (
              <button
                className="btn3d wide booster-earn"
                onClick={() => {
                  setShop(null);
                  onShop('coins');
                }}
              >
                {t('booster.noCoins')} · {t('shop.earn')}
              </button>
            )}
            {ads.canReward() && (
              <button
                className="btn3d btn-sky wide booster-watch"
                onClick={async () => {
                  if (await onRewarded(shop)) grant(shop);
                }}
              >
                {t('shop.watchOne')}
              </button>
            )}
          </div>
        </Modal>
      )}
      {result && (
        <ResultModal
          result={result}
          canRevive={result.outcome !== 'win' && !game.revived}
          price={REVIVE_PRICE}
          coins={save.coins}
          accessory={save.equippedAccessory}
          onShop={() => onShop('coins')}
          onHome={onHome}
          onRevive={revive}
          onNext={onNext}
          onReplay={onRetry}
          onMap={onMap}
          canAd={ads.canReward()}
          onDouble={async () => {
            if (!(await onRewarded('doubleCoins'))) return;
            update((s) => ({ coins: s.coins + result.coins }));
            setResult((r) => r && { ...r, doubled: true });
          }}
        />
      )}
    </div>
  );
}
