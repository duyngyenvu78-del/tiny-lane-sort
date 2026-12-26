import { useI18n } from '../i18n';
import { Modal } from './Modal';

/** hỏi lại trước khi bỏ màn đang chơi */
export function LeaveConfirm({ title, onStay, onLeave }: { title: string; onStay(): void; onLeave(): void }) {
  const { t } = useI18n();
  return (
    <Modal title={title}>
      <p className="note">{t('home.lose')}</p>
      <div className="stack">
        <button className="btn3d btn-primary wide leave-stay" onClick={onStay}>{t('home.stay')}</button>
        <button className="btn3d wide leave-go" onClick={onLeave}>{t('home.go')}</button>
      </div>
    </Modal>
  );
}
