// Splash ngắn: tranh thủ pre-render sprite theo từng mẻ nhỏ, chạm để bỏ qua.
import { useEffect, useRef, useState } from 'react';
import { ALL_ITEMS } from '../game/mergeChains';
import { useI18n } from '../i18n';
import { itemIcon } from '../render/itemArt';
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
      for (const id of ALL_ITEMS.slice(loaded, loaded + BATCH)) itemIcon(id);
      loaded = Math.min(ALL_ITEMS.length, loaded + BATCH);
      const progress = Math.min((now - start) / MIN_MS, loaded / ALL_ITEMS.length);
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
      <div className="sunburst" />
      <i className="cloud" style={{ left: '-6%', top: '12%' }} />
      <i className="cloud" style={{ right: '-4%', top: '66%' }} />
      {['8% 30%', '86% 20%', '16% 70%', '80% 52%', '52% 9%'].map((p, i) => (
        <i key={p} className="star" style={{ left: p.split(' ')[0], top: p.split(' ')[1], animationDelay: `${-i * 0.4}s` }} />
      ))}
      <div className="splash-logo">
        <Mascot id="cat" mood="cheer" className="splash-peek" />
        <div className="sign">
          <Logo />
        </div>
      </div>
      <div className="splash-progress" role="status">
        <span className="candy">
          <i ref={bar}>
            <b />
          </i>
        </span>
        <span className="pop-label">{t('splash.loading')}</span>
      </div>
    </div>
  );
}
