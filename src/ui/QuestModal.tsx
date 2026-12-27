// 3 Nhiệm Vụ Ngày và Rương Bất Ngờ.
import { chestReward, questsDone } from '../game/progress';
import type { Daily } from '../game/mergeTypes';
import { useI18n } from '../i18n';
import { Modal } from './Modal';
import { rewardLabel } from './ProgressBar';

export function QuestModal({ daily, onOpenChest, onClose }: { daily: Daily; onOpenChest(): void; onClose(): void }) {
  const { t, formatNumber } = useI18n();
  const ready = questsDone(daily);
  return (
    <Modal title={t('quest.title')} onClose={onClose}>
      <ul className="quests">
        {daily.quests.map((q) => (
          <li key={q.kind} className={q.done >= q.goal ? 'done' : ''} data-quest={q.kind}>
            <span>{t(`quest.${q.kind}`, { n: q.goal })}</span>
            <b>
              {formatNumber(q.done)}/{formatNumber(q.goal)} {q.done >= q.goal ? '✓' : ''}
            </b>
            <span className="quest-bar">
              <i style={{ width: `${(q.done / q.goal) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="note">{t('quest.reset')}</p>
      <button className="btn3d btn-primary wide chest-btn" disabled={!ready || daily.opened} onClick={onOpenChest}>
        🎁 {daily.opened ? `${t('quest.opened')} · ${rewardLabel(chestReward(daily.date))}` : t('quest.chest')}
      </button>
    </Modal>
  );
}
