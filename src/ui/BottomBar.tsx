import { IconBag, IconHint, IconMagnet, IconUndo } from '../components/Icons';
import type { BoosterId, Boosters } from '../game/types';
import { useI18n } from '../i18n';

const LIST: [BoosterId, () => React.JSX.Element][] = [
  ['hint', IconHint],
  ['magnet', IconMagnet],
  ['undo', IconUndo],
  ['bag', IconBag],
];

interface Props {
  boosters: Boosters;
  clean: number;
  bagUsed: boolean;
  onUse(id: BoosterId): void;
}

export function BottomBar({ boosters, clean, bagUsed, onUse }: Props) {
  const { t, formatNumber } = useI18n();
  const pct = Math.round(clean * 100);
  return (
    <footer className="bottom-bar">
      <div className="clean">
        <div className="meter meter-clean">
          <i style={{ width: `${pct}%` }} />
        </div>
        <span>{t('hud.clean', { n: pct })}</span>
      </div>
      <div className="boosters">
        {LIST.map(([id, Icon]) => (
          <button key={id} className="btn3d booster" data-booster={id} disabled={id === 'bag' && bagUsed} onClick={() => onUse(id)}>
            <span className="booster-icon">
              <Icon />
            </span>
            <span className="booster-name">{t(`booster.${id}`)}</span>
            <span key={boosters[id]} className={`badge bump ${boosters[id] > 0 ? '' : 'badge-plus'}`}>
              {boosters[id] > 0 ? formatNumber(boosters[id]) : '+'}
            </span>
          </button>
        ))}
      </div>
    </footer>
  );
}
