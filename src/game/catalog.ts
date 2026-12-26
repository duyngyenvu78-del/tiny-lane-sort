import type { CategoryId, ItemDef, MascotId } from './types';

export const CATEGORIES: CategoryId[] = [
  'bakery', 'drinks', 'stationery', 'plush', 'ceramics', 'plants',
  'sea', 'tools', 'lanterns', 'fruits', 'sweets', 'retro',
];

export const ITEMS_PER_CATEGORY = 6;

export const CATALOG: ItemDef[] = CATEGORIES.flatMap((cat) =>
  Array.from({ length: ITEMS_PER_CATEGORY }, (_, variant) => ({ id: `${cat}-${variant}`, cat, variant })),
);

export const MASCOTS: MascotId[] = ['fox', 'cat', 'bunny', 'bear', 'owl', 'duck'];
