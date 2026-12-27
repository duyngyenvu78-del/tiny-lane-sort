// Cửa hàng 4 tab (đồ đeo · khung & hiệu ứng · bàn & đạo cụ · xu & gói). Dữ liệu và luật mua nằm ở game/shopCatalog.ts; gói bỏ quảng cáo là stub, CHƯA nối thanh toán.
import { useEffect, useRef, useState } from 'react';
import { IconCoin } from '../components/Icons';
import { AD_RULES } from '../game/adConfig';
import { ads, giftState, today, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { CHEST, grant, isEquipped, isOwned, SHOP_ITEMS, toggleEquip, watched, type ShopItem } from '../game/shopCatalog';
import type { SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { FxLayer } from '../render/particles';
import { Mascot } from './Mascot';
import { Modal } from './Modal';

const FX_GLYPH = { bubble: '○', leaf: '❦', fireworks: '★', gems: '◆' };
const FX_COLOR = { bubble: '#ff9d52', leaf: '#2f9d55', fireworks: '#7b6dff', gems: '#e0245e' };

export type ShopTab = 'decor' | 'fx' | 'tools' | 'coins';
const TABS: [ShopTab, 'shop.tabDecor' | 'shop.tabFx' | 'shop.tabTools' | 'shop.tabCoins'][] = [
  ['decor', 'shop.tabDecor'],
  ['fx', 'shop.tabFx'],
  ['tools', 'shop.tabTools'],
  ['coins', 'shop.tabCoins'],
];

const VideoIcon = () => (
  <svg width="1.2em" height="1.2em" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="3" fill="#fff8ea" stroke="#492818" strokeWidth="2" />
    <path d="M10 9l6 3-6 3Z" fill="#492818" />
  </svg>
);
const Shine = ({ second }: { second?: boolean }) => (
  <svg className={`shine ${second ? 'shine-2' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#fff6b0" stroke="#492818" strokeWidth="1.5" />
  </svg>
);

/** mascot mẫu mặc thử đồ đang chọn; tab Khung & FX bắn thử hạt */
function Preview({ save, picked, showFx }: { save: SaveData; picked: ShopItem | null; showFx: boolean }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const acc = picked?.kind === 'accessory' ? picked.acc : save.equippedAccessory;
  const frame = picked?.kind === 'frame' ? picked.frame : save.equippedFrame;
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
      <div className={`preview-tray fr-${frame}`}>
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
  const [short, setShort] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const gift = giftState(save.adStats, now);
  const canAd = ads.canReward();
  const chestSeen = save.shopAdProgress[CHEST.id] ?? 0;

  const open = (next: ShopTab) => {
    setTab(next);
    setPicked(null);
    setShort(false);
  };

  /** trừ vàng và trao hàng trong một lần cập nhật; thiếu thì chỉ đường đi kiếm */
  const buy = (item: ShopItem) => {
    if (save.coins < item.price) return setShort(true);
    setShort(false);
    audio.coin();
    update((s) => (s.coins < item.price || (item.kind !== 'tool' && isOwned(s, item)) ? {} : { ...grant(s, item), coins: s.coins - item.price }));
  };
  const watch = async (item: ShopItem) => {
    if (!(await onRewarded('shopItem'))) return;
    audio.coin();
    update((s) => watched(s, item));
  };

  const claimGift = async () => {
    if (giftState(save.adStats).left <= 0 || !(await onRewarded('dailyGift'))) return;
    audio.coin();
    setShort(false);
    update((s) => ({
      coins: s.coins + AD_RULES.giftCoins,
      adStats: { ...s.adStats, rewardedToday: giftState(s.adStats).used + 1, rewardedDate: today(), lastGiftAt: Date.now() },
    }));
  };
  const claimChest = async () => {
    if (!(await onRewarded('coinChest'))) return;
    audio.coin();
    setShort(false);
    update((s) => {
      const seen = (s.shopAdProgress[CHEST.id] ?? 0) + 1;
      const shopAdProgress = { ...s.shopAdProgress, [CHEST.id]: seen % CHEST.videos };
      return seen < CHEST.videos ? { shopAdProgress } : { shopAdProgress, coins: s.coins + CHEST.coins };
    });
  };

  const card = (item: ShopItem) => {
    const vip = item.payment === 'coin_only';
    const stock = item.kind === 'tool';
    const slots = item.kind === 'bagSlots';
    const owned = !stock && isOwned(save, item);
    const worn = !stock && isEquipped(save, item);
    return (
      <article
        key={item.id}
        className={`shop-item ${vip ? 'vip' : ''} ${worn ? 'worn' : ''}`}
        data-item={item.id}
        data-payment={item.payment}
        onClick={() => !stock && !slots && setPicked(item)}
      >
        {vip && <Shine />}
        {vip && item.rarity === 'promax' && <Shine second />}
        <div className="shop-head">
          <span className="shop-pic">
            {item.kind === 'accessory' ? (
              <Mascot id="bunny" mood="happy" accessory={item.acc} />
            ) : item.kind === 'frame' ? (
              <i className={`swatch fr-${item.frame}`} />
            ) : item.kind === 'boardSkin' ? (
              <i className={`swatch skin-${item.skin}`} />
            ) : item.kind === 'tool' ? (
              <i className="tool-pic">{item.tool === 'star' ? '⭐' : '✂️'}</i>
            ) : item.kind === 'bagSlots' ? (
              <i className="tool-pic">🎒</i>
            ) : item.kind === 'tapFx' ? (
              <i className="fx-dot" style={{ color: FX_COLOR[item.fx] }}>
                {FX_GLYPH[item.fx]}
              </i>
            ) : null}
          </span>
          <span className="shop-name">
            <b>{item.kind === 'bagSlots' ? t(item.name, { n: item.slots }) : t(item.name)}</b>
            {item.kind === 'tool' && <small>{t('shop.own', { n: save.tools[item.tool] })}</small>}
            {(vip || item.rarity !== 'common') && (
              <span className="tags">
                {vip && item.rarity === 'promax' ? (
                  <span className="tag tag-promax">VIP · PROMAX</span>
                ) : (
                  <span className={`tag tag-${item.rarity}`}>{t(`rarity.${item.rarity}`)}</span>
                )}
                {vip && <span className="tag tag-vip">{t('shop.coinOnly')}</span>}
              </span>
            )}
          </span>
        </div>
        <div className="shop-actions">
          {owned && slots ? (
            <span className="tag tag-common shop-owned">✓</span>
          ) : owned ? (
            <button
              className={`btn3d shop-equip ${worn ? '' : 'btn-sky'}`}
              aria-pressed={worn}
              disabled={(item.id === 'frame.wood' || item.id === 'skin.oak') && worn}
              onClick={() => {
                setPicked(item);
                update((s) => toggleEquip(s, item));
              }}
            >
              {worn ? (item.id === 'frame.wood' || item.id === 'skin.oak' ? t('shop.equipped') : `${t('shop.equipped')} · ${t('shop.remove')}`) : t('shop.equip')}
            </button>
          ) : (
            <>
              <button className={`btn3d shop-buy ${vip ? 'btn-primary' : ''}`} onClick={() => buy(item)}>
                <IconCoin />
                {formatNumber(item.price)}
              </button>
              {!vip && canAd && (
                <button className="btn3d btn-sky shop-video" onClick={() => void watch(item)}>
                  <VideoIcon />
                  {t('booster.watch')}
                  {item.videos > 1 && ` ${save.shopAdProgress[item.id] ?? 0}/${item.videos}`}
                </button>
              )}
            </>
          )}
        </div>
      </article>
    );
  };

  const list = (kinds: ShopItem['kind'][]) =>
    SHOP_ITEMS.filter((i) => kinds.includes(i.kind) && (!i.legacy || isOwned(save, i)) && !(i.kind === 'bagSlots' && i.slots > save.bagSlots + 2)).map(card);

  return (
    <Modal title={t('shop.title')} onClose={onClose}>
      <div className="chip chip-center shop-coins">
        <IconCoin />
        <span key={save.coins} className="bump">
          {formatNumber(save.coins)}
        </span>
      </div>

      <div className="seg seg-wide shop-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} data-tab={id} className={tab === id ? 'on' : ''} onClick={() => open(id)}>
            {t(label)}
          </button>
        ))}
      </div>

      {(tab === 'decor' || tab === 'fx') && <Preview save={save} picked={picked} showFx={tab === 'fx'} />}

      {short && (
        <div className="shop-short" role="alert">
          <b>{t('booster.noCoins')}</b>
          {tab !== 'coins' && (
            <button className="btn3d btn-primary shop-earn" onClick={() => open('coins')}>
              {t('shop.earn')}
            </button>
          )}
        </div>
      )}

      {tab === 'decor' && <div className="shop-list">{list(['accessory'])}</div>}
      {tab === 'fx' && <div className="shop-list">{list(['frame', 'tapFx'])}</div>}
      {tab === 'tools' && <div className="shop-list">{list(['boardSkin', 'tool', 'bagSlots'])}</div>}

      {tab === 'coins' && (
        <>
          <section className="shop-card">
            <h3>{t('shop.daily')}</h3>
            <button className="btn3d btn-primary wide shop-gift" disabled={!canAd || !gift.left || gift.wait > 0} onClick={claimGift}>
              {!gift.left ? t('shop.soldOut') : gift.wait > 0 ? t('shop.wait', { n: gift.wait }) : t('shop.gift', { n: AD_RULES.giftCoins })}
            </button>
            <p className="note shop-left" data-left={gift.left}>
              {t('shop.left', { n: gift.left, max: AD_RULES.dailyGifts })}
            </p>
          </section>

          <section className="shop-card">
            <h3>{t('shop.chest')}</h3>
            <button className="btn3d btn-sky wide shop-chest" disabled={!canAd} onClick={claimChest}>
              <VideoIcon /> {t('shop.gift', { n: CHEST.coins })} · {chestSeen}/{CHEST.videos}
            </button>
          </section>

          <section className="shop-card shop-noads">
            <h3>{t('shop.noAds')}</h3>
            <p className="note">{t('shop.noAdsDesc')}</p>
            <span className="ad-tag">{t('shop.stub')}</span>
            {/* chỉ bản demo mới được bật/tắt chùa; bản thật phải đi qua Google Play Billing */}
            <button className="btn3d wide shop-noads-btn" disabled={ads.mode !== 'demo'} onClick={() => update((s) => ({ removeAds: !s.removeAds }))}>
              {ads.mode !== 'demo' ? t('shop.soon') : save.removeAds ? t('shop.disable') : t('shop.enable')}
            </button>
          </section>
        </>
      )}
    </Modal>
  );
}
