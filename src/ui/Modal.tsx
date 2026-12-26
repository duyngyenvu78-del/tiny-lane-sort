import { useEffect, type ReactNode } from 'react';
import { IconClose } from '../components/Icons';
import { audio } from '../game/audio';
import { t } from '../i18n';

export function Modal({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  useEffect(() => audio.boing(), []);
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          {onClose && (
            <button className="btn-round" onClick={onClose} aria-label={t('common.close')}>
              <IconClose />
            </button>
          )}
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
