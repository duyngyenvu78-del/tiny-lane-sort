// Splash ngắn: tranh thủ pre-render sprite theo từng mẻ nhỏ, chạm để bỏ qua.
import { useEffect, useRef, useState } from 'react';
import { CATALOG } from '../game/catalog';
import { useI18n } from '../i18n';
import { sprite } from '../render/spriteAtlas';
import { Logo } from './Logo';
import { Mascot } from './Mascot';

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
      if (bar.current) bar.current.style.transform = `translateX(${(progress - 1) * 100}%)`;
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
        <Mascot id="cat" mood="happy" className="splash-peek" />
        <Logo />
      </div>
      <div className="splash-progress" role="status">
        <span className="candy">
          <i ref={bar} />
        </span>
        <span className="pop-label">{t('splash.loading')}</span>
      </div>
    </div>
  );
}
