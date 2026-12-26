// Cửa hàng 3 tab: booster, trang trí mascot, xu & gói (gói bỏ quảng cáo là stub, CHƯA nối thanh toán).
import { useEffect, useState } from 'react';
import { IconBag, IconCoin, IconHint, IconMagnet, IconUndo } from '../components/Icons';
import { AD_RULES } from '../game/adConfig';
import { ads, giftState, today, type Placement } from '../game/ads';
import { audio } from '../game/audio';
import { ACCESSORY_IDS, ACCESSORY_PRICE, BOOSTER_PRICE, COMBO_EACH, COMBO_PRICE, type AccessoryId } from '../game/prices';
import type { BoosterId, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { Mascot } from './Mascot';
import { Modal } from './Modal';

const LIST: [BoosterId, () => React.JSX.Element][] = [
  ['undo', IconUndo],
  ['hint', IconHint],
  ['magnet', IconMagnet],
  ['bag', IconBag],
];

export type ShopTab = 'boosters' | 'decor' | 'coins';
const TABS: [ShopTab, 'shop.tabBoosters' | 'shop.tabDecor' | 'shop.tabCoins'][] = [
  ['boosters', 'shop.tabBoosters'],
  ['decor', 'shop.tabDecor'],
  ['coins', 'shop.tabCoins'],
];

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
  const [short, setShort] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const gift = giftState(save.adStats, now);
  const canAd = ads.canReward();

  const open = (next: ShopTab) => {
    setTab(next);
    setShort(false);
  };
  /** trừ xu và nhận hàng trong một lần cập nhật; thiếu xu thì chỉ đường đi kiếm */
  const pay = (price: number, give: (s: SaveData) => Partial<SaveData>) => {
    if (save.coins < price) return setShort(true);
    setShort(false);
    audio.coin();
    update((s) => (s.coins < price ? {} : { ...give(s), coins: s.coins - price }));
  };
  const add = (s: SaveData, id: BoosterId, n: number) => ({ ...s.boosters, [id]: s.boosters[id] + n });
  const addAll = (s: SaveData): SaveData['boosters'] => ({
    undo: s.boosters.undo + COMBO_EACH,
    hint: s.boosters.hint + COMBO_EACH,
    magnet: s.boosters.magnet + COMBO_EACH,
    bag: s.boosters.bag + COMBO_EACH,
  });

  const claimGift = async () => {
    if (giftState(save.adStats).left <= 0 || !(await onRewarded('dailyGift'))) return;
    audio.coin();
    setShort(false);
    update((s) => ({
      coins: s.coins + AD_RULES.giftCoins,
      adStats: { ...s.adStats, rewardedToday: giftState(s.adStats).used + 1, rewardedDate: today(), lastGiftAt: Date.now() },
    }));
  };

  const accessory = (id: AccessoryId) => {
    const owned = save.ownedAccessories.includes(id);
    const worn = save.equippedAccessory === id;
    return (
      <div key={id} className={`shop-acc ${worn ? 'worn' : ''}`} data-acc={id}>
        <Mascot id="bunny" mood="happy" accessory={id} />
        <b>{t(`acc.${id}`)}</b>
        {owned ? (
          <button className={`btn3d shop-equip ${worn ? '' : 'btn-sky'}`} aria-pressed={worn} onClick={() => update(() => ({ equippedAccessory: worn ? null : id }))}>
            {worn ? t('shop.remove') : t('shop.equip')}
          </button>
        ) : (
          <button
            className="btn3d shop-buy"
            onClick={() => pay(ACCESSORY_PRICE[id], (s) => ({ ownedAccessories: [...s.ownedAccessories, id], equippedAccessory: id }))}
          >
            <IconCoin />
            {formatNumber(ACCESSORY_PRICE[id])}
          </button>
        )}
        {worn && <small>{t('shop.equipped')}</small>}
      </div>
    );
  };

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

      {tab === 'boosters' && (
        <section className="shop-card">
          {LIST.map(([id, Icon]) => (
            <div key={id} className="shop-row" data-shop={id}>
              <span className="shop-icon">
                <Icon />
              </span>
              <span className="shop-name">
                <b>{t(`booster.${id}`)}</b>
                <small key={save.boosters[id]} className="bump">
                  {t('shop.own', { n: save.boosters[id] })}
                </small>
              </span>
              <button className="btn3d shop-buy" onClick={() => pay(BOOSTER_PRICE[id], (s) => ({ boosters: add(s, id, 1) }))}>
                <IconCoin />
                {formatNumber(BOOSTER_PRICE[id])}
              </button>
              {canAd && (
                <button
                  className="btn3d btn-sky shop-watch"
                  aria-label={t('booster.watch')}
                  onClick={async () => {
                    if (await onRewarded(id)) update((s) => ({ boosters: add(s, id, 1) }));
                  }}
                >
                  ▶ +1
                </button>
              )}
            </div>
          ))}
          <div className="shop-row shop-combo">
            <span className="shop-name">
              <b>{t('shop.combo')}</b>
              <small>{t('shop.comboDesc', { n: COMBO_EACH })}</small>
            </span>
            <button className="btn3d btn-primary shop-buy shop-buy-combo" onClick={() => pay(COMBO_PRICE, (s) => ({ boosters: addAll(s) }))}>
              <IconCoin />
              {formatNumber(COMBO_PRICE)}
            </button>
          </div>
        </section>
      )}

      {tab === 'decor' && <div className="shop-grid">{ACCESSORY_IDS.map(accessory)}</div>}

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
