// Đặc quyền mua được làm đổi luật năng lượng: trần 100 → 120, thời gian hồi -20%.
import { RULES } from './mergeChains';
import type { Perks } from './types';

const BASE = { max: RULES.energyMax, ms: RULES.energyMs };

export function applyPerks(p: Perks) {
  RULES.energyMax = p.bigTank ? BASE.max + 20 : BASE.max;
  RULES.energyMs = p.fastRegen ? BASE.ms * 0.8 : BASE.ms;
}
