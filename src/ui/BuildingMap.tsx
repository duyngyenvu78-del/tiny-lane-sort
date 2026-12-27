import { IconCoin, IconGift, IconHome, IconLock } from '../components/Icons';
import { itemKey, SHOPS } from '../game/mergeChains';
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
}

export const isOpen = (save: SaveData, shop: ShopId) => shop === 0 || save.merge.cleared.includes((shop - 1) as ShopId);

const GREETERS = ['cat', 'owl', 'bunny'] as const;

/** mặt tiền tiệm: khóa thì tối, chưa chốt ca thì mộc, chốt rồi thì đèn dây, mái hiên sọc, chậu hoa và khách nhún trước cửa */
function Facade({ shop, look, accessory }: { shop: (typeof SHOPS)[number]; look: 'locked' | 'plain' | 'lit'; accessory: SaveData['equippedAccessory'] }) {
  return (
    <span className={`facade facade-${look} facade-${shop.id}`} data-look={look} aria-hidden="true">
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
          <Mascot id={GREETERS[shop.id]} mood="happy" className="fa-greeter" accessory={accessory} />
        </>
      )}
    </span>
  );
}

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
                  <span className="floor-stars">{!open ? <IconLock /> : cleared ? '✨' : <IconCoin />}</span>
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
