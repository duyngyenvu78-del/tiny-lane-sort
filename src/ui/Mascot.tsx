// Mascot sống trong DOM: canvas nhỏ, vẽ ~15 khung/giây (chớp mắt, vẫy tai).
import { useEffect, useRef } from 'react';
import type { AccessoryId } from '../game/shopCatalog';
import type { MascotId, Mood } from '../game/types';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';

interface Props {
  id: MascotId;
  mood: Mood;
  label?: string;
  className?: string;
  accessory?: AccessoryId | null;
}

export function Mascot({ id, mood, label, className = '', accessory = null }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = -1000;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 66) return;
      last = now;
      const px = Math.round(Math.min(cv.clientWidth, cv.clientHeight) * dprCap());
      if (!px) return;
      if (cv.width !== px) cv.width = cv.height = px;
      g.clearRect(0, 0, px, px);
      drawMascot(g, id, mood, px / 2, px / 2, px, still ? 0 : now, accessory);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id, mood, accessory]);
  return <canvas ref={ref} data-accessory={accessory ?? undefined} className={`mascot ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
