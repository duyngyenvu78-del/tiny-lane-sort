// Hàng tiến độ trên đầu khách: nút Nhiệm Vụ Ngày, Thanh Mốc Sự Kiện Mini và Chuỗi Đỏ Lửa.
import { RULES } from '../game/mergeChains';
import { EVENT_STEPS, eventTheme, questsDone, type Reward } from '../game/progress';
import type { Daily, EventState, Streak } from '../game/mergeTypes';
import { useI18n } from '../i18n';

const THEME_ICON = { bread: '🥐', lantern: '🏮', wave: '🌊' };
export const TOOL_ICON = { star: '⭐', split: '✂️', mallet: '🔨', cooler: '🧊', chest: '🧰' };
export const rewardLabel = (r: Reward) =>
  [r.energy && `+${r.energy}⚡`, r.coins && `+${r.coins}🪙`, r.tool && `+1${TOOL_ICON[r.tool]}`].filter(Boolean).join(' ');

export function ProgressRow({ event, daily, fire, onQuests }: { event: EventState; daily: Daily; fire: Streak; onQuests(): void }) {
  const { t, formatNumber } = useI18n();
  const theme = eventTheme(event.id);
  const step = EVENT_STEPS[event.claimed];
  const from = EVENT_STEPS[event.claimed - 1]?.at ?? 0;
  const part = step ? Math.min(1, (event.points - from) / (step.at - from)) : 1;
  const done = daily.quests.filter((q) => q.done >= q.goal).length;
  return (
    <div className="progress-row">
      <button className="quest-btn" onClick={onQuests} aria-label={t('quest.title')}>
        🎯 {formatNumber(done)}/3
        {questsDone(daily) && !daily.opened && <i className="new-dot" />}
      </button>
      <div className={`event-bar event-${theme}`} data-points={event.points}>
        <i style={{ transform: `scaleX(${part})` }} />
        <span className="event-name">
          {THEME_ICON[theme]} {t(`event.${theme}`)}
        </span>
        <b>{step ? `${formatNumber(event.points)}/${formatNumber(step.at)} · ${rewardLabel(step.reward)}` : '✓'}</b>
      </div>
      {(fire.heat > 0 || fire.rush > 0) && (
        <span className={`fever fever-${fire.level}`} role="status" aria-label={t('fever.label', { n: fire.level })}>
          <b>🔥×{fire.level}</b>
          <span>
            <i style={{ transform: `scaleX(${fire.heat / RULES.fireMs})` }} />
          </span>
          {fire.rush > 0 && <em>+1·{fire.rush}</em>}
        </span>
      )}
    </div>
  );
}
