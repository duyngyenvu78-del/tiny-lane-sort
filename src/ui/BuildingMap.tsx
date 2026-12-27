import { IconCoin, IconGift, IconHome, IconLock } from '../components/Icons';
import { itemKey, SHOPS } from '../game/mergeChains';
import { orderCount } from '../game/mergeEngine';
import type { ShopId } from '../game/mergeTypes';
import type { SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { itemUrl } from '../render/itemArt';
import { CoinPill } from './CoinPill';

interface Props {
  save: SaveData;
  onBack(): void;
  onPick(shop: ShopId): void;
  onShop(): void;
}

export const isOpen = (save: SaveData, shop: ShopId) => shop === 0 || save.merge.cleared.includes((shop - 1) as ShopId);

export function BuildingMap({ save, onBack, onPick, onShop }: Props) {
  const { t, formatNumber } = useI18n();
  return (
    <div className="map">
      <div className="hud-bar">
        <button className="btn-round go-home" onClick={onBack} aria-label={t('home.title')}>
          <IconHome />
        </button>
        <div className="hud-title">
          <b>{t('map.title')}</b>
        </div>
        <CoinPill coins={save.coins} onClick={onShop} />
      </div>
      <div className="map-tools">
        <span className="chip">💗 {formatNumber(save.hearts)}</span>
        <button className="btn3d shop-btn" onClick={onShop}>
          <IconGift /> {t('shop.title')}
        </button>
      </div>
      <div className="map-scroll">
        <section className="building building-0">
          <div className="roof">
            <h3>{t('b1.name')}</h3>
          </div>
          {[...SHOPS].reverse().map((shop) => {
            const open = isOpen(save, shop.id);
            const cleared = save.merge.cleared.includes(shop.id);
            const state = save.merge.shops[shop.id];
            const served = state && !state.claimed ? state.served : 0;
            return (
              <button key={shop.id} className="floor" data-shop={shop.id} data-locked={!open || undefined} disabled={!open} onClick={() => onPick(shop.id)}>
                <span className="floor-num">{formatNumber(shop.id + 1)}</span>
                <img className="window" src={itemUrl(itemKey(shop.main, 5))} alt="" />
                <span className="floor-name">
                  <b>{t(`floor.${shop.key}`)}</b>
                  <small>
                    {!open ? t('map.locked') : cleared && !served ? t('map.replay') : t('map.orders', { n: served, max: orderCount(shop.id) })}
                  </small>
                </span>
                <span className="floor-stars">
                  {!open ? <IconLock /> : cleared ? '✅' : <IconCoin />}
                </span>
              </button>
            );
          })}
        </section>
        {([2, 3] as const).map((n) => (
          <section key={n} className={`building building-${n - 1}`}>
            <div className="roof">
              <h3>{t(`b${n}.name`)}</h3>
            </div>
            <p className="soon">
              <IconLock /> {t('map.soon')}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
