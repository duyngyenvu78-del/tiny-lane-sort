import { IconCoin, IconStar } from '../components/Icons';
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
}

interface Props {
  result: Result;
  canRevive: boolean;
  onRevive(): void;
  onNext(): void;
  onReplay(): void;
  onMap(): void;
}

export function ResultModal({ result, canRevive, onRevive, onNext, onReplay, onMap }: Props) {
  const { t, formatNumber } = useI18n();
  const win = result.outcome === 'win';
  const title = win ? t('result.win') : result.outcome === 'full' ? t('result.full') : t('result.time');
  return (
    <Modal title={title}>
      {win && (
        <div className="rain" aria-hidden="true">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 47) % 100}%`, animationDelay: `${(i * 0.19) % 2}s`, background: ['#ffc83d', '#ff7a2f', '#44c767', '#3ec6f5', '#ff5b6e', '#7b6dff'][i % 6] }} />
          ))}
        </div>
      )}
      <Mascot className="result-mascot" id={win ? 'bunny' : 'bear'} mood={win ? 'cheer' : 'impatient'} />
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
        <dt>{t('result.combo')}</dt>
        <dd>×{formatNumber(result.combo)}</dd>
        <dt>{t('result.clean')}</dt>
        <dd>{formatNumber(Math.round(result.clean * 100))}%</dd>
      </dl>
      {win && (
        <p className="chip chip-center">
          <IconCoin />
          {t('result.coins', { n: result.coins })}
        </p>
      )}
      <div className="stack">
        {win && <button className="btn3d btn-primary wide" onClick={onNext}>{t('result.next')}</button>}
        {!win && canRevive && <button className="btn3d btn-primary wide" onClick={onRevive}>{t('result.revive')}</button>}
        <button className="btn3d wide" onClick={onReplay}>{t('result.replay')}</button>
        <button className="btn3d wide" onClick={onMap}>{t('result.map')}</button>
      </div>
    </Modal>
  );
}
