import { IconBack, IconCoin, IconGift, IconLock, IconStar } from '../components/Icons';
import { BUILDINGS, DIFFICULTY } from '../game/buildings';
import type { GameMode, SaveData } from '../game/types';
import { useI18n } from '../i18n';

interface Props {
  save: SaveData;
  onBack(): void;
  onPick(index: number): void;
  onBonus(): void;
  onMode(m: GameMode): void;
  onShop(): void;
}

export const isUnlocked = (save: SaveData, i: number) => i === 0 || (save.stars[i - 1] ?? 0) > 0;

export function BuildingMap({ save, onBack, onPick, onBonus, onMode, onShop }: Props) {
  const { t, formatNumber } = useI18n();
  return (
    <div className="map">
      <div className="hud-bar">
        <button className="btn-round" onClick={onBack} aria-label={t('common.back')}>
          <IconBack />
        </button>
        <div className="hud-title">
          <b>{t('map.title')}</b>
        </div>
        <button className="chip coin-btn" onClick={onShop} aria-label={t('shop.title')}>
          <IconCoin />
          {formatNumber(save.coins)}
          <IconGift />
        </button>
      </div>
      <div className="seg seg-wide">
        {(['chill', 'rush'] as const).map((m) => (
          <button key={m} className={save.mode === m ? 'on' : ''} onClick={() => onMode(m)}>
            {t(`mode.${m}`)}
          </button>
        ))}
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
                <button key={f} className="floor" disabled={!open} onClick={() => onPick(index)}>
                  <span className="floor-num">{formatNumber(index + 1)}</span>
                  <span className="window" aria-hidden="true" />
                  <span className="floor-name">
                    <b>{t(`floor.${b.floors[f].theme}`)}</b>
                    <span className="diff" role="img" aria-label={t('map.difficulty', { n: DIFFICULTY[index] })}>
                      {[1, 2, 3].map((n) => (
                        <i key={n} className={n <= DIFFICULTY[index] ? 'on' : ''} />
                      ))}
                    </span>
                    {!open && <small>{t('map.locked')}</small>}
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
    </div>
  );
}
