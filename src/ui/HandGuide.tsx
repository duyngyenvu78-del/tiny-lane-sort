// Bàn tay hướng dẫn: không chữ, không lớp mờ, không chặn cảm ứng.
import { useLayoutEffect, useRef, useState } from 'react';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** có `to` thì bàn tay trượt từ `from` sang `to` kèm nét đứt mảnh, không thì nhún tại `from` */
export function HandGuide({ step, from, to }: { step: string; from(): Box | null; to?(): Box | null }) {
  const root = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState<{ a: Box; z: Box | null } | null>(null);
  const read = useRef({ from, to });
  read.current = { from, to };

  // đo lại mỗi khung hình: bàn và phiếu có thể đổi cỡ bất cứ lúc nào
  useLayoutEffect(() => {
    let raf = 0;
    let last = '';
    const measure = () => {
      raf = requestAnimationFrame(measure);
      const host = root.current?.getBoundingClientRect();
      const a = read.current.from();
      if (!host || !a) return;
      const local = (b: Box) => ({ x: Math.round(b.x - host.left), y: Math.round(b.y - host.top), w: Math.round(b.w), h: Math.round(b.h) });
      const z = read.current.to?.();
      const next = { a: local(a), z: z ? local(z) : null };
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setShot(next);
      }
    };
    measure();
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const content = () => {
    if (!shot) return null;
    const { a, z } = shot;
    // đầu ngón trỏ đặt ở phần dưới của món, không che hình
    const tip = (b: Box) => ({ x: b.x + b.w * 0.56, y: b.y + b.h * 0.76 });
    const p = tip(a);
    const q = z ? tip(z) : p;
    return (
      <>
        {z && (
          <svg className="ftue-line">
            <path d={`M${a.x + a.w / 2} ${a.y + a.h / 2}L${z.x + z.w / 2} ${z.y + z.h / 2}`} />
          </svg>
        )}
        <div
          key={step}
          className={`ftue-hand ${z ? 'ftue-drag' : 'ftue-tap'}`}
          data-x={p.x}
          data-y={p.y}
          style={{ left: p.x, top: p.y, '--dx': `${q.x - p.x}px`, '--dy': `${q.y - p.y}px` } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 58" width="48" height="58">
            <path d="M14 3c3 0 5 2 5 5v17l3-.6c2-3 7-3 8.500 .2 3-2 7-1 8 2 3-1 6 1 6 5v10c0 10-7 17-16 17h-4c-6 0-9-3-13-9l-8-12c-2-3-1-6 1-7s5 0 7 3l1 1.500V8c0-3 2-5 4.500-5z" />
          </svg>
        </div>
      </>
    );
  };

  return (
    <div ref={root} className="ftue" data-ftue={step} aria-hidden="true">
      {content()}
    </div>
  );
}
