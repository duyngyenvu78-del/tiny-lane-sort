// Điện thoại xoay ngang lỡ tay: nhắc xoay dọc, vẫn cho chơi nếu muốn.
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

const query = '(orientation: landscape) and (max-height: 499px) and (pointer: coarse)';

export function RotateHint() {
  const { t } = useI18n();
  const [show, setShow] = useState(() => matchMedia(query).matches);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const mq = matchMedia(query);
    const change = () => setShow(mq.matches);
    mq.addEventListener('change', change);
    return () => mq.removeEventListener('change', change);
  }, []);

  if (!show || dismissed) return null;
  return (
    <div className="rotate" role="dialog" aria-label={t('rotate.title')}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="20" y="8" width="24" height="44" rx="6" fill="#fffaf0" stroke="#492818" strokeWidth="4" />
        <path d="M8 36q0 20 22 22M30 58l-7-7M30 58l-8 4" fill="none" stroke="#492818" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <p>{t('rotate.title')}</p>
      <button className="btn3d" onClick={() => setDismissed(true)}>
        {t('rotate.keep')}
      </button>
    </div>
  );
}
