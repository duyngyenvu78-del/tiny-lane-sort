import { IconCoin, IconGift, IconHome, IconLock } from '../components/Icons';
import { useEffect, useRef } from 'react';
import { ENDLESS, itemKey, nightShops, SHOPS } from '../game/mergeChains';
import { orderCount } from '../game/mergeEngine';
import type { ShopId } from '../game/mergeTypes';
import type { SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { itemUrl } from '../render/itemArt';
import { CoinPill } from './CoinPill';
import { Mascot } from './Mascot';

interface Props {
  save: SaveData;
  onBack(): void;
  onPick(shop: ShopId): void;
  onShop(): void;
  onCoins(): void;
}

export const isOpen = (save: SaveData, shop: ShopId) => shop === 0 || save.merge.cleared.includes((shop - 1) as ShopId);

const GREETERS = ['cat', 'owl', 'bunny', 'bear', 'fox', 'duck'] as const;
/** màu tường và mái hiên từng tiệm */
const PAINT = [
  ['#ffe3b3', '#f5a67e'], ['#d9d2ff', '#6fccb6'], ['#c9f2e0', '#ff8fa8'],
  ['#cfe3ff', '#8f9fe8'], ['#ffd2c2', '#ff6f61'], ['#f6dcc4', '#c9824a'],
  ['#c4ecff', '#4fbfd0'], ['#e8dcff', '#b58ae8'], ['#dff7d8', '#7ccf7a'],
];

/** mặt tiền tiệm: khóa thì tối, chưa chốt ca thì mộc, chốt rồi thì đèn dây, mái hiên sọc, chậu hoa và khách nhún trước cửa */
function Facade({ shop, look, accessory }: { shop: (typeof SHOPS)[number]; look: 'locked' | 'plain' | 'lit'; accessory: SaveData['equippedAccessory'] }) {
  return (
    <span className={`facade facade-${look}`} style={{ '--wall-c': PAINT[shop.id][0], '--stripe': PAINT[shop.id][1] } as React.CSSProperties} data-look={look} aria-hidden="true">
      <span className="fa-window">
        {[1, 3, 5].map((n) => (
          <img key={n} src={itemUrl(itemKey(shop.main, n))} alt="" />
        ))}
      </span>
      <span className="fa-door" />
      <span className="fa-awning" />
      {look === 'lit' && (
        <>
          <span className="fa-lights">
            {Array.from({ length: 11 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
          <span className="fa-sign">
            <img src={itemUrl(itemKey(shop.side, 2))} alt="" />
          </span>
          <span className="fa-pot fa-pot-l">🌷</span>
          <span className="fa-pot fa-pot-r">🪴</span>
          <Mascot id={GREETERS[shop.id % GREETERS.length]} mood="happy" className="fa-greeter" accessory={accessory} />
        </>
      )}
    </span>
  );
}

export function BuildingMap({ save, onBack, onPick, onShop, onCoins }: Props) {
  const { t, formatNumber } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  // mở bản đồ là thấy ngay tiệm đang chơi
  useEffect(() => {
    scroller.current?.querySelector(`[data-shop="${save.merge.shop}"]`)?.scrollIntoView({ block: 'center' });
  }, []);
  const endlessOpen = isOpen(save, ENDLESS);
  const night = save.merge.shops[ENDLESS];
  const nightNo = night ? (night.night ?? 0) + (night.claimed ? 2 : 1) : 1;
  return (
    <div className="map">
      <div className="hud-bar">
        <button className="btn-round go-home" onClick={onBack} aria-label={t('home.title')}>
          <IconHome />
        </button>
        <div className="hud-title">
          <b>{t('map.title')}</b>
        </div>
        <CoinPill coins={save.coins} onClick={onCoins} />
      </div>
      <div className="map-tools">
        <span className="chip">💗 {formatNumber(save.hearts)}</span>
        <button className="btn3d shop-btn" onClick={onShop}>
          <IconGift /> {t('shop.title')}
        </button>
      </div>
      <div className="map-scroll" ref={scroller}>
        {[0, 1, 2].map((b) => (
        <section key={b} className={`building building-${b}`}>
          <div className="roof">
            <h3>{t(`b${(b + 1) as 1 | 2 | 3}.name`)}</h3>
          </div>
          {SHOPS.slice(b * 3, b * 3 + 3).reverse().map((shop) => {
            const open = isOpen(save, shop.id);
            const cleared = save.merge.cleared.includes(shop.id);
            const state = save.merge.shops[shop.id];
            const max = orderCount(shop.id);
            const running = !!state && !state.claimed && state.served > 0;
            const served = running ? state.served : cleared ? max : 0;
            return (
              <button key={shop.id} className="floor" data-shop={shop.id} data-locked={!open || undefined} disabled={!open} onClick={() => onPick(shop.id)}>
                <Facade shop={shop} look={!open ? 'locked' : cleared ? 'lit' : 'plain'} accessory={save.equippedAccessory} />
                <span className="floor-info">
                  <span className="floor-num">{formatNumber(shop.id + 1)}</span>
                  <span className="floor-name">
                    <b>{t(`floor.${shop.key}`)}</b>
                    <small>
                      {!open ? t('map.locked') : `${t('map.orders', { n: served, max })} · ${t(running ? 'map.inShift' : cleared ? 'map.lit' : 'map.ready')}`}
                    </small>
                    {open && (
                      <span className="floor-bar">
                        <i style={{ width: `${(served / max) * 100}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="floor-stars">{!open ? <IconLock /> : save.stars[`shop${shop.id}`] ? <b>{'★'.repeat(save.stars[`shop${shop.id}`])}</b> : cleared ? '✨' : <IconCoin />}</span>
                </span>
              </button>
            );
          })}
        </section>
        ))}
        <button className="night-card" data-shop={ENDLESS} disabled={!endlessOpen} onClick={() => onPick(ENDLESS)}>
          <span className="night-icons" aria-hidden="true">
            {nightShops(nightNo - 1).map((s) => (
              <img key={s.id} src={itemUrl(itemKey(s.main, 5))} alt="" />
            ))}
          </span>
          <b>🌙 {t('floor.night')}</b>
          <small>{endlessOpen ? t('night.title', { n: nightNo }) : t('night.locked')}</small>
        </button>
      </div>
    </div>
  );
}
