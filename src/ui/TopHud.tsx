import type { CSSProperties } from 'react';
import { IconCheck, IconClock, IconPause, IconSound } from '../components/Icons';
import { nextUp, TRAY_SIZE } from '../game/engine';
import type { CategoryId, GameState, Mood } from '../game/types';
import { useI18n } from '../i18n';
import { spriteUrl } from '../render/spriteAtlas';
import type { AccessoryId, FrameId } from '../game/shopCatalog';
import { CoinPill } from './CoinPill';
import { Mascot } from './Mascot';

export interface Flash {
  cat: CategoryId;
  key: number;
}

interface Props {
  game: GameState;
  coins: number;
  accessory: AccessoryId | null;
  frame: FrameId;
  onShop(): void;
  flashes: (Flash | null)[];
  incoming: Set<number>;
  combo: number;
  muted: boolean;
  onSound(): void;
  onPause(): void;
}

export function TopHud({ game, coins, accessory, frame, onShop, flashes, incoming, combo, muted, onSound, onPause }: Props) {
  const { t, formatNumber } = useI18n();
  const nervous = game.waiting.length >= game.capacity - 2;
  const danger = game.waiting.length >= game.capacity - 1;
  const next = nextUp(game);
  const hurry = game.mode === 'rush' && game.timeLeft <= 20;

  return (
    <>
      <header className="hud-top">
        <div className={`hud-bar ${game.mode === 'rush' ? 'is-rush' : ''}`}>
          <button className="btn-round" onClick={onPause} aria-label={t('hud.menu')}>
            <IconPause />
          </button>
          <div className="hud-title">
            <b>{t('hud.level', { n: game.level.index + 1 })}</b>
            <span>{t(`floor.${game.level.theme}`)}</span>
          </div>
          <button className="btn-round quick-sound" onClick={onSound} aria-label={t('settings.sound')} aria-pressed={!muted}>
            <IconSound off={muted} />
          </button>
          <div className="next-up" data-next={next ?? ''}>
            <small>{t('hud.next')}</small>
            {next ? (
              <span>
                <img src={spriteUrl(`${next}-0`)} alt={t(`cat.${next}`)} />
                <b>×{formatNumber(TRAY_SIZE)}</b>
              </span>
            ) : (
              <span>
                <IconCheck />
              </span>
            )}
          </div>
          {game.mode === 'rush' && (
            <div className={`chip ${hurry ? 'chip-hot' : ''}`}>
              <IconClock />
              {formatNumber(Math.ceil(game.timeLeft))}
            </div>
          )}
          <CoinPill coins={coins} onClick={onShop} />
        </div>
        <div className="trays">
          {game.trays.map((tray, i) => {
            const flash = flashes[i];
            const cat = flash?.cat ?? tray.cat;
            const count = flash ? TRAY_SIZE : tray.count;
            const mood: Mood = flash ? 'cheer' : nervous || hurry ? 'impatient' : count >= 3 ? 'happy' : 'idle';
            return (
              <div key={i} className={`tray fr-${frame} ${accessory === 'lanternFrame' ? 'tray-lantern' : ''} ${cat ? '' : 'tray-empty'} ${flash ? 'tray-done' : ''}`} data-tray={i} data-cat={cat ?? ''}>
                <Mascot className={`mood-${mood}`} id={tray.mascot} mood={mood} accessory={accessory} label={t(`mascot.${tray.mascot}`)} />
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
        <div
          className={`wait-row ${nervous ? 'wait-warn' : ''} ${danger ? 'wait-danger' : ''}`}
          aria-label={t('hud.waiting')}
          data-count={game.waiting.length}
        >
          {Array.from({ length: Math.max(game.capacity, game.waiting.length) }, (_, n) => {
            const uid = game.waiting[n];
            return (
              <div key={n} className={`slot ${n >= 7 ? 'slot-extra' : ''}`} data-slot={n}>
                {uid !== undefined && !incoming.has(uid) && <img src={spriteUrl(game.level.items[uid].itemId)} alt="" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="fever">
        <span>{t('hud.fever')}</span>
        <div className="meter">
          <i style={{ width: `${game.fever}%` }} />
        </div>
        <em>{combo >= 2 ? t('hud.combo', { n: combo }) : ''}</em>
      </div>
    </>
  );
}
