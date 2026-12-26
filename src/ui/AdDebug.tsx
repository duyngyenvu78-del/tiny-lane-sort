// Bảng soi quảng cáo, chỉ có khi ?debug=ads ở chế độ demo.
import { useEffect, useState } from 'react';
import { ads, giftState, interstitialWait } from '../game/ads';
import type { SaveData } from '../game/types';

const enabled = ads.mode === 'demo' && new URLSearchParams(location.search).get('debug') === 'ads';

export function AdDebug({ save, update }: { save: SaveData; update(patch: (s: SaveData) => Partial<SaveData>): void }) {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [open]);
  if (!enabled) return null;
  const wait = interstitialWait(save.adStats);
  return (
    <div className="ad-debug">
      <button className="ad-debug-pill" onClick={() => setOpen(!open)}>
        ADS
      </button>
      {open && (
        <div className="ad-debug-panel">
          <code>mode: {ads.mode}</code>
          <code data-k="completed">completedLevels: {Object.keys(save.stars).length}</code>
          <code data-k="cooldown">
            interstitialCooldown: {wait.seconds}s · {wait.levels} màn
          </code>
          <code data-k="today">rewardedToday: {giftState(save.adStats).used}</code>
          <code data-k="totals">
            watched {save.adStats.totalRewardedWatched} · shown {save.adStats.totalInterstitialShown}
          </code>
          <button
            className="ad-debug-reset"
            onClick={() => update((s) => ({ adStats: { ...s.adStats, lastInterstitialAt: 0, levelsSinceInterstitial: 99, lastGiftAt: 0, rewardedToday: 0 } }))}
          >
            reset cooldown
          </button>
          <button className="ad-debug-noads" onClick={() => update((s) => ({ removeAds: !s.removeAds }))}>
            removeAds: {String(save.removeAds)}
          </button>
        </div>
      )}
    </div>
  );
}
