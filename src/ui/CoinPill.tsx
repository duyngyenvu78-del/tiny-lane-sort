import { IconCoin } from '../components/Icons';
import { useI18n } from '../i18n';

/** số xu + dấu cộng xanh: bấm ở đâu cũng mở cửa hàng */
export function CoinPill({ coins, onClick }: { coins: number; onClick(): void }) {
  const { t, formatNumber } = useI18n();
  return (
    <button className="chip coin-btn" onClick={onClick} aria-label={t('shop.addCoins', { n: coins })}>
      <IconCoin />
      <span key={coins} className="bump coin-count">
        {formatNumber(coins)}
      </span>
      <i className="plus" aria-hidden="true">
        +
      </i>
    </button>
  );
}
