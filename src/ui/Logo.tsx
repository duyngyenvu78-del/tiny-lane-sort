// Logo 2 dòng hơi cong vòm: gradient kẹo, viền mực dày, khối đổ 3D. Tự co theo độ dài từng ngôn ngữ.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

const MAX_W = 326;

function Line({ text, y, size, arch }: { text: string; y: number; size: number; arch: number }) {
  const id = useId().replace(/:/g, '');
  const probe = useRef<SVGTextElement>(null);
  const [fit, setFit] = useState(size);

  useLayoutEffect(() => {
    let alive = true;
    const measure = () => {
      const w = probe.current?.getComputedTextLength() ?? 0;
      if (alive && w) setFit(Math.min(size, (size * MAX_W) / w));
    };
    measure();
    void document.fonts?.ready.then(measure);
    // font tải trễ sau lần đo đầu
    const late = setTimeout(measure, 900);
    return () => {
      alive = false;
      clearTimeout(late);
    };
  }, [text, size]);

  const layer = (className: string, dy = 0) => (
    <text className={className} fontSize={fit} textAnchor="middle" transform={`translate(0 ${dy})`}>
      <textPath href={`#${id}`} startOffset="50%">
        {text}
      </textPath>
    </text>
  );

  return (
    <>
      <path id={id} d={`M0 ${y}Q180 ${y - arch * 2} 360 ${y}`} fill="none" />
      <text ref={probe} className="logo-text" fontSize={size} opacity="0">
        {text}
      </text>
      {layer('logo-text logo-depth', 7)}
      {layer('logo-text logo-ink')}
      {layer('logo-text logo-rim')}
      {layer('logo-text logo-fill')}
    </>
  );
}

export function Logo() {
  const { t, lang } = useI18n();
  // dấu chồng của chữ Thái dễ lệch trên đường cong
  const arch = lang === 'th' ? 0 : 12;
  return (
    <h1 className="logo" aria-label={t('app.name')}>
      <svg viewBox="0 0 360 160" aria-hidden="true">
        <defs>
          <linearGradient id="logo-candy" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffdf0" />
            <stop offset="0.42" stopColor="#ffe36b" />
            <stop offset="0.5" stopColor="#ffc83d" />
            <stop offset="1" stopColor="#ff7a2f" />
          </linearGradient>
        </defs>
        <Line text={t('logo.line1')} y={70} size={58} arch={arch} />
        <Line text={t('logo.line2')} y={138} size={68} arch={arch} />
      </svg>
    </h1>
  );
}

/** mái hiên sọc kem - đất nung */
export function Awning() {
  return (
    <svg className="awning" viewBox="0 0 320 46" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${i * 40} 4h40v26a20 14 0 0 1-40 0Z`} fill={i % 2 ? '#fffaf0' : '#f08a5c'} stroke="rgba(140,80,40,0.28)" strokeWidth="1.5" />
      ))}
      <rect x="1.5" y="1.5" width="317" height="10" rx="5" fill="#c98a52" />
      <rect x="6" y="3" width="308" height="2.5" rx="1.25" fill="rgba(255,255,255,0.55)" />
    </svg>
  );
}
