// Giá dùng trong lúc chơi. Danh mục cửa hàng ở shopCatalog.ts.
import type { BoosterId } from './types';

export const BOOSTER_PRICE: Record<BoosterId, number> = { undo: 60, hint: 80, magnet: 100, bag: 120 };
export const REVIVE_PRICE = 100;
export const UNLOCK_PRICE = 200;
