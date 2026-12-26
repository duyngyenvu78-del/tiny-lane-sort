// Logo 2 dòng hơi cong vòm, phẳng, viền trắng mảnh. Tự co theo độ dài từng ngôn ngữ.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

const MAX_W = 326;

function Line({ text, y, size, arch, fill }: { text: string; y: number; size: number; arch: number; fill: string }) {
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

  const layer = (className: string) => (
    <text className={className} fontSize={fit} textAnchor="middle">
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
      {layer('logo-text logo-rim')}
      {layer(`logo-text ${fill}`)}
    </>
  );
}

export function Logo() {
  const { t, lang } = useI18n();
  // dấu chồng của chữ Thái dễ lệch trên đường cong
  const arch = lang === 'th' ? 0 : 8;
  return (
    <h1 className="logo" aria-label={t('app.name')}>
      <svg viewBox="0 0 360 160" aria-hidden="true">
        <Line text={t('logo.line1')} y={70} size={54} arch={arch} fill="logo-fill" />
        <Line text={t('logo.line2')} y={138} size={66} arch={arch} fill="logo-accent" />
      </svg>
    </h1>
  );
}
