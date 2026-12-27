// Khách mascot đứng quầy: món cần, thanh tiền bo mềm (hết thanh vẫn giao đủ giá), nút GIAO.
import { quote } from '../game/mergeEngine';
import type { Order } from '../game/mergeTypes';
import type { AccessoryId, FrameId } from '../game/shopCatalog';
import { useI18n, type TKey } from '../i18n';
import { itemUrl } from '../render/itemArt';
import { Mascot } from './Mascot';

interface Props {
  order: Order;
  have: Set<string>;
  ready: boolean;
  served: boolean;
  /** Đơn Nóng: chốt trước được thêm bo và lửa */
  hot: boolean;
  accessory: AccessoryId | null;
  frame: FrameId;
  onServe(): void;
}

export function OrderCard({ order, have, ready, served, hot, accessory, frame, onServe }: Props) {
  const { t, formatNumber } = useI18n();
  const { base, tip } = quote(order, hot);
  const mood = served ? 'cheer' : ready ? 'ready' : 'idle';
  return (
    <button
      className={`order fr-${frame} ${order.vip ? 'order-vip' : ''} ${hot && !served ? 'order-hot' : ''} ${ready && !served ? 'order-ready' : ''} ${served ? 'order-served' : ''}`}
      data-order={order.n}
      disabled={served}
      onClick={onServe}
      aria-label={`${t(`mascot.${order.mascot}`)}: ${order.items.map((i) => t(`item.${i}` as TKey)).join(' + ')}`}
    >
      {order.vip && <span className="vip-tag">VIP ×2</span>}
      {hot && !served && (
        <span className="hot-tag" title={t('order.hot')}>
          🔥
        </span>
      )}
      <span className="face">
        <Mascot id={order.mascot} mood={mood} accessory={accessory} />
      </span>
      {ready && !served && <i className="eye-spark" aria-hidden="true">✨</i>}
      {served && (
        <span className="hearts" aria-hidden="true">
          <i>💗</i>
          <i>💛</i>
          <i>💗</i>
        </span>
      )}
      <span className="order-items">
        {order.items.map((id, i) => (
          <span key={i} className={served || have.has(id) ? 'got' : ''}>
            <img src={itemUrl(id)} alt="" />
          </span>
        ))}
      </span>
      <span className="tipbar">
        <i style={{ transform: `scaleX(${order.tipLeft / order.tipMs})` }} />
      </span>
      {ready && !served ? (
        <span className="serve">{t('order.serve')}</span>
      ) : (
        <span className="order-pay">
          🪙 {formatNumber(base)}
          {tip > 0 && <em>+{formatNumber(tip)}</em>}
        </span>
      )}
    </button>
  );
}
