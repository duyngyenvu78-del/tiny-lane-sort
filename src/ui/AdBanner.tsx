// Khe banner riêng ở đáy ngoài cùng, cách booster một khoảng để không bấm nhầm.
import { useEffect, useState } from 'react';
import { ads } from '../game/ads';
import { useI18n } from '../i18n';

export function useBanner(wanted: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!wanted) return;
    ads.banner(true, setHeight);
    return () => ads.banner(false, setHeight);
  }, [wanted]);
  return wanted ? height : 0;
}

export function AdBanner({ height }: { height: number }) {
  const { t } = useI18n();
  if (!height) return null;
  return (
    <aside className="ad-banner-slot">
      {/* admob/web: SDK vẽ đè đúng lên khoảng trống này */}
      <div className="ad-banner" style={{ height }}>
        {ads.mode === 'demo' && (
          <>
            <b>QUẢNG CÁO MẪU · TEST AD</b>
            <small>{t('ads.sample')}</small>
          </>
        )}
      </div>
    </aside>
  );
}
