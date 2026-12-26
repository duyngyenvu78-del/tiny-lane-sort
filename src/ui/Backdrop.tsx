// Nền ngoài khung game (desktop/ngang): tia nắng quay, mây, sticker theo tòa tiệm.
import type { CSSProperties } from 'react';
import { stickerUrl } from '../render/spriteAtlas';

const SETS = [
  ['bakery-2', 'fruits-3', 'sweets-1', 'bakery-4', 'fruits-0', 'drinks-1'],
  ['lanterns-0', 'drinks-5', 'lanterns-5', 'sweets-0', 'drinks-3', 'lanterns-2'],
  ['sea-1', 'plants-2', 'sea-2', 'plush-0', 'sea-3', 'plants-5'],
];
const SPOTS = [
  [6, 14, -12], [15, 72, 10], [10, 44, 6],
  [84, 20, 12], [89, 58, -8], [78, 80, 14],
];

export function Backdrop({ building }: { building: number }) {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="sunburst" />
      <i className="cloud" style={{ left: '4%', top: '8%' }} />
      <i className="cloud" style={{ right: '7%', top: '40%' }} />
      <i className="cloud" style={{ left: '9%', bottom: '9%' }} />
      {SETS[building].map((id, i) => (
        <img
          key={id}
          className="float-sticker"
          src={stickerUrl(id)}
          alt=""
          style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%`, '--tilt': `${SPOTS[i][2]}deg`, animationDelay: `${-i * 0.7}s` } as CSSProperties}
        />
      ))}
    </div>
  );
}
