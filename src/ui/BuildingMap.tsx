import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { IconCoin, IconGift, IconHome, IconLock, IconStar } from '../components/Icons';
import { audio } from '../game/audio';
import { BUILDINGS, DIFFICULTY } from '../game/buildings';
import { UNLOCK_PRICE } from '../game/prices';
import type { GameMode, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { layoutFor } from '../game/roomLayout';
import { drawRoomCard } from '../render/isoRoom';
import { ROOMS } from '../render/roomThemes';
import { CoinPill } from './CoinPill';
import { Modal } from './Modal';

interface Props {
  save: SaveData;
  onBack(): void;
  onPick(index: number): void;
  onBonus(): void;
  onMode(m: GameMode): void;
  onShop(): void;
  onUnlock(index: number): void;
  onEarn(): void;
}

export const isUnlocked = (save: SaveData, i: number) => i === 0 || (save.stars[i - 1] ?? 0) > 0 || save.unlockedEarly.includes(i);

/** ô cửa nhìn vào đúng căn phòng của tầng */
function RoomThumb({ index }: { index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const dpr = dprCap();
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRoomCard(g, ROOMS[index], layoutFor(index, 0), w, h, { x: 40, y: 20, w: 280, h: 340 });
  }, [index]);
  return <canvas ref={ref} className="window" aria-hidden="true" />;
}

export function BuildingMap({ save, onBack, onPick, onBonus, onMode, onShop, onUnlock, onEarn }: Props) {
  const { t, formatNumber } = useI18n();
  const [locked, setLocked] = useState<number | null>(null);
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
        <div className="seg seg-wide">
          {(['chill', 'rush'] as const).map((m) => (
            <button key={m} className={save.mode === m ? 'on' : ''} onClick={() => onMode(m)}>
              {t(`mode.${m}`)}
            </button>
          ))}
        </div>
        <button className="btn3d shop-btn" onClick={onShop}>
          <IconGift /> {t('shop.title')}
        </button>
      </div>
      <div className="map-scroll">
        {BUILDINGS.map((b) => (
          <section key={b.id} className={`building building-${b.id}`}>
            <div className="roof">
              <h3>{t(`b${(b.id + 1) as 1 | 2 | 3}.name`)}</h3>
            </div>
            {[2, 1, 0].map((f) => {
              const index = b.id * 3 + f;
              const open = isUnlocked(save, index);
              const stars = save.stars[index] ?? 0;
              return (
                <button key={f} className="floor" data-locked={!open || undefined} style={{ '--room': ROOMS[index].counter } as CSSProperties} onClick={() => (open ? onPick(index) : setLocked(index))}>
                  <span className="floor-num">{formatNumber(index + 1)}</span>
                  <RoomThumb index={index} />
                  <span className="floor-name">
                    <b>{t(`floor.${b.floors[f].theme}`)}</b>
                    <span className="diff" role="img" aria-label={t('map.difficulty', { n: DIFFICULTY[index] })}>
                      {[1, 2, 3].map((n) => (
                        <i key={n} className={n <= DIFFICULTY[index] ? 'on' : ''} />
                      ))}
                    </span>
                    {!open && (
                      <small>
                        {t('map.locked')} · <IconCoin />
                        {formatNumber(UNLOCK_PRICE)}
                      </small>
                    )}
                  </span>
                  <span className="floor-stars">{open ? [1, 2, 3].map((n) => <IconStar key={n} on={n <= stars} />) : <IconLock />}</span>
                </button>
              );
            })}
          </section>
        ))}
        <button className="btn3d btn-primary wide bonus" onClick={onBonus}>
          <b>{t('map.bonus')}</b>
          <small>{t('map.bonusDesc')}</small>
        </button>
      </div>
      {locked !== null && (
        <Modal title={t('hud.level', { n: locked + 1 })} onClose={() => setLocked(null)}>
          <p className="note">{t('map.unlockBody')}</p>
          <div className="stack">
            <button
              className="btn3d btn-primary wide unlock-early"
              disabled={save.coins < UNLOCK_PRICE}
              onClick={() => {
                audio.coin();
                onUnlock(locked);
                setLocked(null);
              }}
            >
              {t('map.unlockEarly', { price: UNLOCK_PRICE })}
            </button>
            {save.coins < UNLOCK_PRICE && (
              <button
                className="btn3d wide unlock-earn"
                onClick={() => {
                  setLocked(null);
                  onEarn();
                }}
              >
                {t('booster.noCoins')} · {t('shop.earn')}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
