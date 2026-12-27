// Lớp mờ cắt lỗ sáng + bàn tay + một dòng ngắn. Không chặn cảm ứng: luật chặn nằm ở PlayScreen.
import { useLayoutEffect, useRef, useState } from 'react';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  /** các vùng cần soi, đo lại mỗi khung hình theo toạ độ client */
  targets(): Box[];
  /** tap: nhún tại ô đầu (hoặc `point`); drag: trượt từ ô đầu sang ô cuối */
  gesture: 'tap' | 'drag';
  point?(): Box | null;
  caption: string;
  step: string;
}

interface Shot {
  w: number;
  h: number;
  holes: Box[];
  point: Box;
}

export function Spotlight({ targets, gesture, point, caption, step }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const read = useRef({ targets, point });
  read.current = { targets, point };

  useLayoutEffect(() => {
    let raf = 0;
    let last = '';
    const measure = () => {
      raf = requestAnimationFrame(measure);
      const host = root.current?.getBoundingClientRect();
      if (!host) return;
      const local = (b: Box) => ({ x: Math.round(b.x - host.left), y: Math.round(b.y - host.top), w: Math.round(b.w), h: Math.round(b.h) });
      const holes = read.current.targets().map(local);
      if (!holes.length) return;
      const own = read.current.point?.();
      const next = { w: host.width, h: host.height, holes, point: own ? local(own) : holes[0] };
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
    const { w, h, holes, point: p } = shot;
    const last = holes[holes.length - 1];
    const top = Math.min(...holes.map((b) => b.y));
    const bottom = Math.max(...holes.map((b) => b.y + b.h));
    // chữ nằm ngoài lỗ sáng: phía trên nếu đủ chỗ, không thì phía dưới
    const above = top > 72;
    // đầu ngón trỏ đặt ở mép dưới món, không che hình
    const tip = (b: Box) => ({ x: b.x + b.w * 0.56, y: b.y + b.h * 0.78 });
    const a = tip(p);
    const z = tip(last);
    const mid = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    const m = mid(holes[0]);
    const n = mid(last);
    const len = Math.hypot(n.x - m.x, n.y - m.y) || 1;
    const bend = { x: (m.x + n.x) / 2 + ((n.y - m.y) / len) * p.w * 0.75, y: (m.y + n.y) / 2 - ((n.x - m.x) / len) * p.w * 0.75 };
    return (
      <>
        <svg width={w} height={h}>
          <defs>
            <mask id="ftue-mask">
              <rect width={w} height={h} fill="#fff" />
              {holes.map((b, i) => (
                <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={14} fill="#000" />
              ))}
            </mask>
            <marker id="ftue-head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto">
              <path d="M0 0 L10 5 L0 10 z" fill="#fff" />
            </marker>
          </defs>
          <rect className="ftue-dim" width={w} height={h} mask="url(#ftue-mask)" />
          {holes.map((b, i) => (
            <rect key={i} className="ftue-ring" x={b.x} y={b.y} width={b.w} height={b.h} rx={14} />
          ))}
          {gesture === 'drag' && <path className="ftue-arrow" d={`M${m.x} ${m.y} Q${bend.x} ${bend.y} ${n.x} ${n.y}`} markerEnd="url(#ftue-head)" />}
        </svg>
        <div
          key={step}
          className={`ftue-hand ftue-${gesture}`}
          style={{ left: a.x, top: a.y, '--dx': `${z.x - a.x}px`, '--dy': `${z.y - a.y}px` } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 58" width="48" height="58">
            <path d="M14 3c3 0 5 2 5 5v17l3-.6c2-3 7-3 8.500 .2 3-2 7-1 8 2 3-1 6 1 6 5v10c0 10-7 17-16 17h-4c-6 0-9-3-13-9l-8-12c-2-3-1-6 1-7s5 0 7 3l1 1.500V8c0-3 2-5 4.500-5z" />
          </svg>
        </div>
        <p className="ftue-caption" style={above ? { bottom: h - top + 10 } : { top: bottom + 12 }}>
          {caption}
        </p>
      </>
    );
  };

  return (
    <div ref={root} className="ftue" data-ftue={step} aria-live="polite">
      {content()}
    </div>
  );
}
