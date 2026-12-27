// Hóa đơn chốt ca. Tiền hàng và tiền bo đã vào ví lúc giao; bấm Nhận để lấy thưởng.
import { useI18n } from '../i18n';
import { Modal } from './Modal';

interface Props {
  place: string;
  goods: number;
  tips: number;
  bonus: number;
  /** năng lượng tặng khi mở tiệm mới (0 = không) */
  energy: number;
  hearts: number;
  /** chuỗi lửa cao nhất trong ca và số món được nâng cấp miễn phí nhờ nó */
  streak: number;
  feverUps: number;
  canAd: boolean;
  onClaim(double: boolean): void;
}

export function ShiftReceipt({ place, goods, tips, bonus, energy, hearts, streak, feverUps, canAd, onClaim }: Props) {
  const { t, formatNumber } = useI18n();
  const total = goods + tips + bonus;
  return (
    <Modal title={t('receipt.title')}>
      <div className="receipt">
        <p className="receipt-place">{place}</p>
        <dl>
          <dt>{t('receipt.goods')}</dt>
          <dd>{formatNumber(goods)}</dd>
          <dt>{t('receipt.tips')}</dt>
          <dd>{formatNumber(tips)}</dd>
          {bonus > 0 && (
            <>
              <dt>{t('receipt.bonus')}</dt>
              <dd>{formatNumber(bonus)}</dd>
            </>
          )}
          {energy > 0 && (
            <>
              <dt>{t('receipt.energy')}</dt>
              <dd>+{formatNumber(energy)} ⚡</dd>
            </>
          )}
          <dt>{t('receipt.hearts')}</dt>
          <dd>💗 {formatNumber(hearts)}</dd>
          {streak > 1 && (
            <>
              <dt>{t('receipt.streak')}</dt>
              <dd>🔥 ×{streak}</dd>
            </>
          )}
          {feverUps > 0 && (
            <>
              <dt>{t('receipt.feverUps')}</dt>
              <dd>+{formatNumber(feverUps)}</dd>
            </>
          )}
          <dt className="receipt-total">{t('receipt.total')}</dt>
          <dd className="receipt-total">🪙 {formatNumber(total)}</dd>
        </dl>
      </div>
      <div className="stack">
        <button className="btn3d btn-primary wide receipt-claim" onClick={() => onClaim(false)}>
          {t('receipt.claim')}
        </button>
        {canAd && (
          <button className="btn3d btn-sky wide receipt-double" onClick={() => onClaim(true)}>
            ▶ {t('receipt.double')}
          </button>
        )}
      </div>
    </Modal>
  );
}
