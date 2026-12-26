import type { CSSProperties } from 'react';
import { IconCheck, IconClock, IconCoin, IconPause } from '../components/Icons';
import { TRAY_SIZE } from '../game/engine';
import type { CategoryId, GameState, Mood } from '../game/types';
import { useI18n } from '../i18n';
import { mascotUrl } from '../render/mascots';
import { spriteUrl } from '../render/spriteAtlas';

export interface Flash {
  cat: CategoryId;
  key: number;
}

interface Props {
  game: GameState;
  coins: number;
  flashes: (Flash | null)[];
  incoming: Set<number>;
  combo: number;
  onPause(): void;
}

export function TopHud({ game, coins, flashes, incoming, combo, onPause }: Props) {
  const { t, formatNumber } = useI18n();
  const nervous = game.waiting.length >= game.capacity - 2;
  const hurry = game.mode === 'rush' && game.timeLeft <= 20;

  return (
    <>
      <header className="hud-top">
        <div className="hud-bar">
          <button className="btn-round" onClick={onPause} aria-label={t('hud.menu')}>
            <IconPause />
          </button>
          <div className="hud-title">
            <b>{t('hud.level', { n: game.level.index + 1 })}</b>
            <span>{t(`floor.${game.level.theme}`)}</span>
          </div>
          {game.mode === 'rush' ? (
            <div className={`chip ${hurry ? 'chip-hot' : ''}`}>
              <IconClock />
              {formatNumber(Math.ceil(game.timeLeft))}
            </div>
          ) : (
            <div className="chip">
              <IconCoin />
              {formatNumber(coins)}
            </div>
          )}
        </div>
        <div className="trays">
          {game.trays.map((tray, i) => {
            const flash = flashes[i];
            const cat = flash?.cat ?? tray.cat;
            const count = flash ? TRAY_SIZE : tray.count;
            const mood: Mood = flash ? 'cheer' : nervous || hurry ? 'impatient' : count >= 3 ? 'happy' : 'idle';
            return (
              <div key={i} className={`tray ${cat ? '' : 'tray-empty'} ${flash ? 'tray-done' : ''}`} data-tray={i} data-cat={cat ?? ''}>
                <img className={`mascot mood-${mood}`} src={mascotUrl(tray.mascot, mood)} alt={t(`mascot.${tray.mascot}`)} />
                {cat ? (
                  <>
                    <img className="tray-sample" src={spriteUrl(`${cat}-0`)} alt="" />
                    <span className="tray-label">{t(`cat.${cat}`)}</span>
                    <span className={`badge ${flash ? 'badge-done' : ''}`}>{flash ? <IconCheck /> : `${count}/${TRAY_SIZE}`}</span>
                    <span className="tray-pips" style={{ '--fill': count / TRAY_SIZE } as CSSProperties} />
                  </>
                ) : (
                  <span className="tray-label">✓</span>
                )}
                {flash && (
                  <span key={flash.key} className="nice">
                    {t('hud.nice')}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </header>

      <div className="hud-wait">
        <div className={`wait-row ${nervous ? 'wait-warn' : ''}`} aria-label={t('hud.waiting')}>
          {Array.from({ length: game.capacity }, (_, n) => {
            const uid = game.waiting[n];
            return (
              <div key={n} className={`slot ${n >= 7 ? 'slot-extra' : ''}`} data-slot={n}>
                {uid !== undefined && !incoming.has(uid) && <img src={spriteUrl(game.level.items[uid].itemId)} alt="" />}
              </div>
            );
          })}
        </div>
        <div className="fever">
          <span>{t('hud.fever')}</span>
          <div className="meter">
            <i style={{ width: `${game.fever}%` }} />
          </div>
          <em>{combo >= 2 ? t('hud.combo', { n: combo }) : ''}</em>
        </div>
      </div>
    </>
  );
}
