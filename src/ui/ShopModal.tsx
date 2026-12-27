// Cửa hàng 5 tab. Dữ liệu và luật mua nằm ở game/shopCatalog.ts; chỉ tiêu Vàng trong game và video thưởng.
import { useEffect, useRef, useState } from 'react';
import { IconBolt, IconCoin } from '../components/Icons';
import { AD_RULES } from '../game/adConfig';
import { ads, giftState, today, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { RULES } from '../game/mergeChains';
import { energyNow } from '../game/mergeEngine';
import { dayKey } from '../game/progress';
import { affordable, canBuy, CHEST, consumable, grant, isEquipped, isOwned, SHOP_ITEMS, SHOP_TABS, toggleEquip, watched, type ShopItem, type ShopTab } from '../game/shopCatalog';
import type { BoardSkin, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { skinThumb } from '../render/mergeBoardCanvas';
import { FxLayer } from '../render/particles';
import { Mascot } from './Mascot';
import { Modal } from './Modal';
import { TOOL_ICON } from './ProgressBar';

export type { ShopTab };

const TAB_ICON: Record<ShopTab, string> = { energy: '⚡', board: '🎨', mascot: '🐾', fx: '✨', packs: '⭐' };
const FX_GLYPH = { sun: '✦', sakura: '🌸', star: '★', bubble: '○', fireworks: '✺', leaf: '❦', gems: '◆' };
const FX_COLOR = { sun: '#ffb02e', sakura: '#ff7fa9', star: '#f2a60c', bubble: '#ff9d52', fireworks: '#7b6dff', leaf: '#2f9d55', gems: '#e0245e' };
const PACK_ICON = { removeAds: '🚫', bigTank: '🔋', fastRegen: '⏱️', starter: '🎁', decor: '🎨' };

const VideoIcon = () => (
  <svg width="1.2em" height="1.2em" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="4" fill="#ffffff" />
    <path d="M10 9l6 3-6 3Z" fill="#2b7f9e" />
  </svg>
);

function SkinThumb({ skin }: { skin: BoardSkin }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => skinThumb(ref.current!, skin), [skin]);
  return <canvas ref={ref} className="skin-thumb" aria-hidden="true" />;
}

/** mascot mẫu mặc thử đồ đang chọn; tab hiệu ứng bắn thử hạt */
function Preview({ save, picked, showFx }: { save: SaveData; picked: ShopItem | null; showFx: boolean }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const acc = picked?.kind === 'accessory' ? picked.acc : save.equippedAccessory;
  const fx = picked?.kind === 'tapFx' ? picked.fx : save.equippedTapFx;

  useEffect(() => {
    if (!showFx) return;
    const layer = new FxLayer(canvas.current!);
    layer.style = fx;
    const fire = () => {
      const b = box.current!.getBoundingClientRect();
      layer.confetti(b.left + b.width * (0.2 + Math.random() * 0.6), b.top + b.height * 0.55, 18);
    };
    const first = window.setTimeout(fire, 80);
    const id = window.setInterval(fire, 1300);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      layer.destroy();
    };
  }, [fx, showFx]);

  return (
    <div ref={box} className="shop-preview" data-preview={picked?.id ?? ''}>
      <div className={`preview-tray fr-${save.equippedFrame}`}>
        <Mascot id="bunny" mood="happy" accessory={acc} />
      </div>
      {picked && <span className="preview-name">{t(picked.name)}</span>}
      <canvas ref={canvas} className="preview-fx" />
    </div>
  );
}

interface Props {
  save: SaveData;
  initialTab: ShopTab;
  update(patch: (s: SaveData) => Partial<SaveData>): void;
  onRewarded(p: Placement): Promise<boolean>;
  onClose(): void;
}

export function ShopModal({ save, initialTab, update, onRewarded, onClose }: Props) {
  const { t, formatNumber } = useI18n();
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [picked, setPicked] = useState<ShopItem | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean; key: number } | null>(null);
  const [now, setNow] = useState(Date.now);
  const locked = useRef(new Map<string, number>());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 1600);
    return () => clearTimeout(id);
  }, [note]);
  // ghé cửa hàng là đã thấy các món đủ tiền: chấm xanh ngoài màn chính chỉ bật cho món mới
  useEffect(() => {
    update((s) => {
      const fresh = affordable(s).filter((id) => !s.shopSeen.includes(id));
      return fresh.length ? { shopSeen: [...s.shopSeen, ...fresh] } : {};
    });
  }, [save.coins]);

  const gift = giftState(save.adStats, now);
  const canAd = ads.canReward();
  const chestSeen = save.shopAdProgress[CHEST.id] ?? 0;
  const refills = save.adStats.refillDate === dayKey(now) ? Math.max(0, AD_RULES.dailyRefills - save.adStats.refillsToday) : AD_RULES.dailyRefills;
  const energy = energyNow(save.energy, now);
  const say = (text: string, ok = true) => setNote({ text, ok, key: performance.now() });
  const title = (item: ShopItem) =>
    item.kind === 'bagSlots' ? t(item.name, { n: item.slots }) : item.kind === 'tool' && item.qty > 1 ? `${t(item.name)} ×${item.qty}` : t(item.name);
  const desc = (item: ShopItem) => {
    if (item.kind === 'energy') return t(item.desc, { n: item.amount });
    if (item.kind !== 'pack') return t(item.desc);
    const l = item.loot;
    if (l.items) return SHOP_ITEMS.filter((i) => l.items!.includes(i.id)).map((i) => t(i.name)).join(' · ');
    return [l.coins && `${l.coins}🪙`, l.energy && `${l.energy}⚡`, ...Object.entries(l.tools ?? {}).map(([k, n]) => `${TOOL_ICON[k as keyof typeof TOOL_ICON]}×${n}`)].filter(Boolean).join(' · ');
  };

  /** trừ Vàng và trao hàng trong một lần cập nhật; bấm đúp chỉ tính một */
  const buy = (item: ShopItem) => {
    const time = performance.now();
    if (time - (locked.current.get(item.id) ?? -1000) < 700) return;
    locked.current.set(item.id, time);
    if (save.coins < item.price) {
      audio.knock();
      return say(t('shop.noCoins'), false);
    }
    audio.coin();
    say(t('shop.bought'));
    setPicked(item);
    update((s) => {
      if (s.coins < item.price || (!consumable(item) && !canBuy(s, item))) return {};
      // gói có kèm Vàng: cộng phần thưởng rồi mới trừ giá
      const patch = grant(s, item);
      return { ...patch, coins: (patch.coins ?? s.coins) - item.price };
    });
  };
  const watch = async (item: ShopItem) => {
    // bình +25 dùng chung hạn mức nạp ⚡ mỗi ngày
    const refill = item.kind === 'energy';
    if (refill && refills <= 0) return say(t('energy.limit'), false);
    if (!(await onRewarded(refill ? 'refill' : 'shopItem'))) return;
    audio.coin();
    const done = (save.shopAdProgress[item.id] ?? 0) + 1 >= item.videos;
    if (done) say(t('shop.bought'));
    update((s) => {
      const patch = watched(s, item);
      if (!refill) return patch;
      const day = dayKey(Date.now());
      const used = s.adStats.refillDate === day ? s.adStats.refillsToday : 0;
      return { ...patch, adStats: { ...s.adStats, refillsToday: used + 1, refillDate: day } };
    });
  };

  const claimGift = async () => {
    if (giftState(save.adStats).left <= 0 || !(await onRewarded('dailyGift'))) return;
    audio.coin();
    update((s) => ({
      coins: s.coins + AD_RULES.giftCoins,
      adStats: { ...s.adStats, rewardedToday: giftState(s.adStats).used + 1, rewardedDate: today(), lastGiftAt: Date.now() },
    }));
  };
  const claimChest = async () => {
    if (!(await onRewarded('coinChest'))) return;
    audio.coin();
    update((s) => {
      const seen = (s.shopAdProgress[CHEST.id] ?? 0) + 1;
      const shopAdProgress = { ...s.shopAdProgress, [CHEST.id]: seen % CHEST.videos };
      return seen < CHEST.videos ? { shopAdProgress } : { shopAdProgress, coins: s.coins + CHEST.coins };
    });
  };

  const picture = (item: ShopItem) => {
    switch (item.kind) {
      case 'energy':
        return <i className="tool-pic">{item.amount >= 100 ? '🔋' : '⚡'}</i>;
      case 'tool':
        return <i className="tool-pic">{TOOL_ICON[item.tool]}</i>;
      case 'bagSlots':
        return <i className="tool-pic">🎒</i>;
      case 'boardSkin':
        return <SkinThumb skin={item.skin} />;
      case 'frame':
        return <i className={`swatch fr-${item.frame}`} />;
      case 'accessory':
        return <Mascot id="bunny" mood="happy" accessory={item.acc} />;
      case 'tapFx':
        return (
          <i className="fx-dot" style={{ color: FX_COLOR[item.fx ?? 'sun'] }}>
            {FX_GLYPH[item.fx ?? 'sun']}
          </i>
        );
      default:
        return <i className="tool-pic">{PACK_ICON[item.id.split('.')[1] as keyof typeof PACK_ICON]}</i>;
    }
  };

  const action = (item: ShopItem) => {
    const owned = isOwned(save, item);
    const cosmetic = item.kind === 'boardSkin' || item.kind === 'frame' || item.kind === 'accessory' || item.kind === 'tapFx';
    if (owned && !cosmetic) return <span className="shop-owned">✓ {t('shop.owned')}</span>;
    if (owned) {
      // gỗ sồi và khung gỗ luôn phải có một cái đang dùng; "Nắng mai" nghĩa là không đeo hiệu ứng nào
      const fallback = item.id === 'skin.oak' || item.id === 'frame.wood' || item.id === 'fx.sun';
      const worn = item.id === 'fx.sun' ? save.equippedTapFx === null : isEquipped(save, item);
      return (
        <button
          className={`btn3d shop-equip ${worn ? 'btn-on' : 'btn-sky'}`}
          aria-pressed={worn}
          disabled={worn && fallback}
          onClick={() => {
            setPicked(item);
            update((s) => (item.id === 'fx.sun' ? { equippedTapFx: null } : toggleEquip(s, item)));
          }}
        >
          {t(worn ? 'shop.using' : 'shop.use')}
        </button>
      );
    }
    const open = consumable(item) || canBuy(save, item);
    return (
      <>
        <button className={`btn3d shop-buy ${item.payment === 'coin_only' ? 'btn-primary' : ''}`} disabled={!open} onClick={() => buy(item)} aria-label={`${t('shop.buy')} ${title(item)}`}>
          <IconCoin />
          {formatNumber(item.price)}
        </button>
        {item.payment === 'coin_or_ad' && canAd && open && (
          <button className="btn3d btn-sky shop-video" disabled={item.kind === 'energy' && refills <= 0} onClick={() => void watch(item)}>
            <VideoIcon />
            {t('shop.video')}
            {item.videos > 1 && ` ${save.shopAdProgress[item.id] ?? 0}/${item.videos}`}
          </button>
        )}
      </>
    );
  };

  const card = (item: ShopItem) => (
    <article
      key={item.id}
      className={`shop-item ${item.payment === 'coin_only' ? 'vip' : ''} ${isEquipped(save, item) ? 'worn' : ''}`}
      data-item={item.id}
      data-payment={item.payment}
      onClick={() => (item.kind === 'accessory' || item.kind === 'tapFx') && setPicked(item)}
    >
      {item.payment === 'coin_only' && <span className="tag tag-promax">{t('shop.promax')}</span>}
      {item.kind === 'tool' && save.tools[item.tool] > 0 && <span className="shop-have">×{save.tools[item.tool]}</span>}
      <span className="shop-pic">{picture(item)}</span>
      <b className="shop-name">{title(item)}</b>
      <small className="shop-desc">{desc(item)}</small>
      <div className="shop-actions">{action(item)}</div>
    </article>
  );

  // ô kho chỉ bày ô kế tiếp; món bỏ bán chỉ hiện với người đã có
  const items = SHOP_ITEMS.filter((i) => i.tab === tab && (!i.legacy || isOwned(save, i)) && (i.kind !== 'bagSlots' || i.slots === Math.min(8, save.bagSlots + 1)));

  return (
    <Modal title={t('shop.title')} onClose={onClose}>
      <div className="shop-top">
        <div className="shop-wallet">
          <span className="chip shop-coins">
            <IconCoin />
            <span key={save.coins} className="bump">
              {formatNumber(save.coins)}
            </span>
          </span>
          <span className="chip shop-energy">
            <IconBolt />
            {formatNumber(energy.value)}/{formatNumber(RULES.energyMax)}
          </span>
        </div>

        <div className="shop-tabs" role="tablist">
          {SHOP_TABS.map((id) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              data-tab={id}
              className={tab === id ? 'on' : ''}
              onClick={(e) => {
                setTab(id);
                setPicked(null);
                e.currentTarget.closest('.modal-body')!.scrollTop = 0;
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
              }}
            >
              <span aria-hidden="true">{TAB_ICON[id]}</span> {t(`shop.tab.${id}`)}
            </button>
          ))}
        </div>

        {note && (
          <div key={note.key} className={`shop-note ${note.ok ? 'ok' : 'no'}`} role="status">
            {note.text}
          </div>
        )}
      </div>

      {(tab === 'mascot' || tab === 'fx') && <Preview save={save} picked={picked} showFx={tab === 'fx'} />}

      {tab === 'packs' && (
        <section className="shop-card shop-free">
          <h3>{t('shop.free')}</h3>
          <button className="btn3d btn-primary wide shop-gift" disabled={!canAd || !gift.left || gift.wait > 0} onClick={claimGift}>
            {!gift.left ? t('shop.soldOut') : gift.wait > 0 ? t('shop.wait', { n: gift.wait }) : t('shop.gift', { n: AD_RULES.giftCoins })}
          </button>
          <p className="note shop-left" data-left={gift.left}>
            {t('shop.left', { n: gift.left, max: AD_RULES.dailyGifts })}
          </p>
          <button className="btn3d btn-sky wide shop-chest" disabled={!canAd} onClick={claimChest}>
            <VideoIcon /> {t('shop.chest')} +{CHEST.coins} · {chestSeen}/{CHEST.videos}
          </button>
        </section>
      )}

      <div className="shop-list">{items.filter((i) => i.kind !== 'frame').map(card)}</div>
      {tab === 'board' && (
        <>
          <h3 className="shop-section">{t('shop.frames')}</h3>
          <div className="shop-list">{items.filter((i) => i.kind === 'frame').map(card)}</div>
        </>
      )}
    </Modal>
  );
}
