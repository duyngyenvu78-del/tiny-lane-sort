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
  /** sao hiệu suất của ca, túi vàng kèm theo, ⚡ đã dùng và mốc 3★ */
  stars: number;
  starBonus: number;
  spent: number;
  par: number;
  canAd: boolean;
  onClaim(double: boolean): void;
}

export function ShiftReceipt({ place, goods, tips, bonus, energy, hearts, streak, feverUps, stars, starBonus, spent, par, canAd, onClaim }: Props) {
  const { t, formatNumber } = useI18n();
  const total = goods + tips + bonus + starBonus;
  return (
    <Modal title={t('receipt.title')}>
      <div className="star-row" role="img" aria-label={`${t('stars.title')}: ${stars}/3`}>
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= stars ? 'on' : ''}>
            ★
          </i>
        ))}
        <small>{t('stars.par', { used: spent, par })}</small>
      </div>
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
          {starBonus > 0 && (
            <>
              <dt>{t('receipt.starBonus')}</dt>
              <dd>{formatNumber(starBonus)}</dd>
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
