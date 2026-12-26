// Cửa hàng: quà xu xem quảng cáo, booster, gói bỏ quảng cáo (stub, CHƯA nối thanh toán).
import { useEffect, useState } from 'react';
import { IconBag, IconCoin, IconHint, IconMagnet, IconUndo } from '../components/Icons';
import { AD_RULES } from '../game/adConfig';
import { ads, giftState, today, type Placement } from '../game/ads';
import { BOOSTER_PRICE } from '../game/prices';
import type { BoosterId, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { Modal } from './Modal';

const LIST: [BoosterId, () => React.JSX.Element][] = [
  ['hint', IconHint],
  ['magnet', IconMagnet],
  ['undo', IconUndo],
  ['bag', IconBag],
];

interface Props {
  save: SaveData;
  update(patch: (s: SaveData) => Partial<SaveData>): void;
  onRewarded(p: Placement): Promise<boolean>;
  onClose(): void;
}

export function ShopModal({ save, update, onRewarded, onClose }: Props) {
  const { t, formatNumber } = useI18n();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const gift = giftState(save.adStats, now);
  const canAd = ads.canReward();

  const claimGift = async () => {
    if (giftState(save.adStats).left <= 0 || !(await onRewarded('dailyGift'))) return;
    update((s) => ({
      coins: s.coins + AD_RULES.giftCoins,
      adStats: { ...s.adStats, rewardedToday: giftState(s.adStats).used + 1, rewardedDate: today(), lastGiftAt: Date.now() },
    }));
  };
  const give = (id: BoosterId, cost: number) =>
    update((s) => ({ coins: s.coins - cost, boosters: { ...s.boosters, [id]: s.boosters[id] + 1 } }));

  return (
    <Modal title={t('shop.title')} onClose={onClose}>
      <div className="chip chip-center shop-coins">
        <IconCoin />
        {formatNumber(save.coins)}
      </div>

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
        <h3>{t('shop.boosters')}</h3>
        {LIST.map(([id, Icon]) => (
          <div key={id} className="shop-row" data-shop={id}>
            <span className="shop-icon">
              <Icon />
            </span>
            <span className="shop-name">
              <b>{t(`booster.${id}`)}</b>
              <small>{t('shop.own', { n: save.boosters[id] })}</small>
            </span>
            <button className="btn3d shop-buy" disabled={save.coins < BOOSTER_PRICE[id]} onClick={() => give(id, BOOSTER_PRICE[id])}>
              <IconCoin />
              {formatNumber(BOOSTER_PRICE[id])}
            </button>
            {canAd && (
              <button
                className="btn3d btn-sky shop-watch"
                aria-label={t('booster.watch')}
                onClick={async () => {
                  if (await onRewarded(id)) give(id, 0);
                }}
              >
                ▶ +1
              </button>
            )}
          </div>
        ))}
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
    </Modal>
  );
}
