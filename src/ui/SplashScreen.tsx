// Splash ngắn: tranh thủ pre-render sprite theo từng mẻ nhỏ, chạm để bỏ qua.
import { useEffect, useRef, useState } from 'react';
import { CATALOG } from '../game/catalog';
import { useI18n } from '../i18n';
import { mascotUrl } from '../render/mascots';
import { sprite } from '../render/spriteAtlas';

const MIN_MS = 1150;
const LEAVE_MS = 260;
const BATCH = 6;

export function SplashScreen({ onDone }: { onDone(): void }) {
  const { t } = useI18n();
  const [leaving, setLeaving] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let raf = 0;
    let loaded = 0;
    const start = performance.now();
    const frame = (now: number) => {
      for (const item of CATALOG.slice(loaded, loaded + BATCH)) sprite(item.id);
      loaded = Math.min(CATALOG.length, loaded + BATCH);
      const progress = Math.min((now - start) / MIN_MS, loaded / CATALOG.length);
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
      if (progress >= 1) setLeaving(true);
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const skip = () => setLeaving(true);
    addEventListener('keydown', skip);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', skip);
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => done.current(), LEAVE_MS);
    return () => clearTimeout(id);
  }, [leaving]);

  return (
    <div className={`splash screen ${leaving ? 'leaving' : ''}`} onClick={() => setLeaving(true)}>
      <div className="splash-logo">
        <div className="sign">
          <h1>{t('app.name')}</h1>
        </div>
      </div>
      <div className="splash-mascot">
        <img src={mascotUrl('cat', 'happy')} alt="" />
        <svg className="paw" viewBox="0 0 48 48" aria-hidden="true">
          <g fill="#f6dfae" stroke="#593822" strokeWidth="3" strokeLinejoin="round">
            <circle cx="11" cy="17" r="6" />
            <circle cx="24" cy="11" r="6" />
            <circle cx="37" cy="17" r="6" />
            <path d="M12 34q0-13 12-13t12 13q0 9-12 9t-12-9Z" />
          </g>
        </svg>
      </div>
      <div className="splash-progress" role="status">
        <span className="wood-bar">
          <i ref={bar} />
        </span>
        <span>{t('splash.loading')}</span>
      </div>
    </div>
  );
}
