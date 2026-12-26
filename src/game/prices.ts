// Toàn bộ số liệu kinh tế xu nằm ở đây.
import type { BoosterId } from './types';

export const BOOSTER_PRICE: Record<BoosterId, number> = { undo: 60, hint: 80, magnet: 100, bag: 120 };
/** gói combo: mỗi booster thêm `COMBO_EACH` */
export const COMBO_PRICE = 280;
export const COMBO_EACH = 2;
export const REVIVE_PRICE = 100;
export const UNLOCK_PRICE = 200;

export const ACCESSORY_IDS = ['strawHat', 'terracottaBow', 'sunglasses', 'sageWreath', 'tinyCrown', 'lanternFrame'] as const;
export type AccessoryId = (typeof ACCESSORY_IDS)[number];
export const ACCESSORY_PRICE: Record<AccessoryId, number> = {
  strawHat: 100,
  terracottaBow: 120,
  sunglasses: 180,
  sageWreath: 220,
  tinyCrown: 350,
  lanternFrame: 300,
};
