import { IconCoin, IconHome, IconMap, IconStar } from '../components/Icons';
import type { AccessoryId } from '../game/shopCatalog';
import type { Outcome } from '../game/types';
import { useI18n } from '../i18n';
import { Mascot } from './Mascot';
import { Modal } from './Modal';

export interface Result {
  outcome: Outcome;
  stars: number;
  score: number;
  combo: number;
  clean: number;
  coins: number;
  peak: number;
  capacity: number;
  doubled?: boolean;
}

interface Props {
  result: Result;
  canRevive: boolean;
  price: number;
  coins: number;
  accessory: AccessoryId | null;
  onShop(): void;
  onHome(): void;
  onRevive(kind: 'push' | 'slot', coins: boolean): void;
  onNext(): void;
  onReplay(): void;
  onMap(): void;
  canAd: boolean;
  onDouble(): void;
}

export function ResultModal({ result, canRevive, price, coins, accessory, onShop, onHome, onRevive, onNext, onReplay, onMap, canAd, onDouble }: Props) {
  const { t, formatNumber } = useI18n();
  const win = result.outcome === 'win';
  const title = win ? t('result.win') : result.outcome === 'full' ? t('result.full', { n: result.capacity }) : t('result.time');
  return (
    <Modal title={title}>
      {win && (
        <div className="rain" aria-hidden="true">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 47) % 100}%`, animationDelay: `${(i * 0.19) % 2}s`, background: ['#ffc83d', '#ff7a2f', '#44c767', '#3ec6f5', '#ff5b6e', '#7b6dff'][i % 6] }} />
          ))}
        </div>
      )}
      <Mascot className={`result-mascot ${win ? '' : 'result-lose'}`} id={win ? 'bunny' : 'bear'} mood={win ? 'cheer' : 'impatient'} accessory={accessory} />
      {win && (
        <div className="stars">
          {[1, 2, 3].map((n) => (
            <span key={n} style={{ animationDelay: `${n * 0.18}s` }}>
              <IconStar on={n <= result.stars} />
            </span>
          ))}
        </div>
      )}
      <dl className="stats">
        <dt>{t('result.score')}</dt>
        <dd>{formatNumber(result.score)}</dd>
        <dt>{t('result.peak')}</dt>
        <dd>
          {formatNumber(result.peak)}/{formatNumber(result.capacity)}
        </dd>
        <dt>{t('result.combo')}</dt>
        <dd>×{formatNumber(result.combo)}</dd>
        <dt>{t('result.clean')}</dt>
        <dd>{formatNumber(Math.round(result.clean * 100))}%</dd>
      </dl>
      {win && (
        <p className="chip chip-center result-coins">
          <IconCoin />
          {t('result.coins', { n: result.coins * (result.doubled ? 2 : 1) })}
        </p>
      )}
      <div className="stack">
        {win &&
          canAd &&
          (result.doubled ? (
            <p className="note doubled">{t('ads.doubled')}</p>
          ) : (
            <button className="btn3d btn-sky wide double-coins" onClick={onDouble}>▶ {t('ads.x2')}</button>
          ))}
        {win && <button className="btn3d btn-primary wide result-next" onClick={onNext}>{t('result.next')}</button>}
        {!win && canRevive && (
          <>
            <button className="btn3d btn-primary wide coin-revive" disabled={coins < price} onClick={() => onRevive('push', true)}>
              {result.outcome === 'time' ? `${t('result.time45')} · ${t('booster.buy', { price })}` : t('result.coinRevive', { price })}
            </button>
            {coins < price && (
              <button className="btn3d wide revive-earn" onClick={onShop}>
                {t('booster.noCoins')} · {t('shop.earn')}
              </button>
            )}
            {canAd && (
              <div className="revive">
                {(result.outcome === 'full' ? (['push', 'slot'] as const) : (['push'] as const)).map((kind) => (
                  <button key={kind} className="btn3d btn-sky" data-revive={kind} onClick={() => onRevive(kind, false)}>
                    <b>{t(result.outcome === 'time' ? 'result.time45' : kind === 'push' ? 'result.push' : 'result.slot')}</b>
                    <small>{t('booster.watch')}</small>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <div className="result-nav">
          <button className="btn3d result-replay" onClick={onReplay}>{t('result.replay')}</button>
          <button className="btn3d result-map" onClick={onMap}>
            <IconMap /> {t('result.map')}
          </button>
          <button className="btn3d result-home" onClick={onHome} aria-label={t('home.title')}>
            <IconHome />
          </button>
        </div>
      </div>
    </Modal>
  );
}
