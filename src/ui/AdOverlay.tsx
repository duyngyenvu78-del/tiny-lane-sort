// Quảng cáo MÔ PHỎNG cho VITE_AD_MODE=demo. Chế độ thật do SDK tự vẽ.
import { useEffect, useState } from 'react';
import { AD_RULES } from '../game/adConfig';
import { ads, type DemoRequest } from '../game/ads';
import { useI18n } from '../i18n';

export function AdOverlay() {
  const [req, setReq] = useState<DemoRequest | null>(null);
  useEffect(() => {
    ads.onPresent(setReq);
    return () => ads.onPresent(null);
  }, []);
  return req ? <Ad req={req} /> : null;
}

function Ad({ req }: { req: DemoRequest }) {
  const { t, formatNumber } = useI18n();
  const rewarded = req.kind === 'rewarded';
  const total = rewarded ? AD_RULES.demoRewardedSeconds : AD_RULES.demoInterstitialSeconds;
  const [left, setLeft] = useState(total);

  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => {
      const next = Math.max(0, Math.ceil(total - (performance.now() - start) / 1000));
      setLeft(next);
      if (!next) clearInterval(id);
    }, 200);
    return () => clearInterval(id);
  }, [total]);

  return (
    <div className="ad-overlay" role="dialog" aria-modal="true" aria-label={t('ads.sample')}>
      <div className="modal ad-card" data-ad={req.kind}>
        <span className="ad-tag">{rewarded ? 'TEST REWARDED AD' : 'TEST INTERSTITIAL AD'}</span>
        <div className="ad-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <p className="note">{t('ads.sample')}</p>
        <div className="ad-progress">
          <i style={{ animationDuration: `${total}s` }} />
        </div>
        <b className="ad-count" aria-live="polite">
          {formatNumber(left)}s
        </b>
        <div className="stack">
          {rewarded ? (
            <>
              <button className="btn3d btn-primary wide ad-claim" disabled={left > 0} onClick={() => req.done(true)}>
                {t('ads.claim')}
              </button>
              {left > 0 && (
                <button className="btn3d wide ad-cancel" onClick={() => req.done(false)}>
                  {t('ads.closeEarly')}
                </button>
              )}
            </>
          ) : (
            <button className="btn3d wide ad-close" disabled={left > 0} onClick={() => req.done(false)}>
              ✕ {t('common.close')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
