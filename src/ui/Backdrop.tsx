// Nền ngoài khung game (desktop/ngang): tia nắng quay, mây, sticker theo tòa tiệm.
import type { CSSProperties } from 'react';
import type { ItemKey } from '../game/mergeTypes';
import { itemUrl } from '../render/itemArt';

const STICKERS: ItemKey[] = ['bake-4', 'tea-3', 'flower-3', 'bake-5'];
const SPOTS = [
  [7, 16, -12], [13, 74, 10],
  [86, 22, 12], [82, 76, -8],
];

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="sunburst" />
      <i className="cloud" style={{ left: '4%', top: '8%' }} />
      <i className="cloud" style={{ right: '7%', top: '40%' }} />
      <i className="cloud" style={{ left: '9%', bottom: '9%' }} />
      {STICKERS.map((id, i) => (
        <img
          key={id}
          className="float-sticker"
          src={itemUrl(id)}
          alt=""
          style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%`, '--tilt': `${SPOTS[i][2]}deg`, animationDelay: `${-i * 0.7}s` } as CSSProperties}
        />
      ))}
    </div>
  );
}
