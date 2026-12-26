// Phụ kiện mascot, vẽ bằng Path2D trong hệ toạ độ 100×100 của drawMascot.
import type { AccessoryId } from '../game/prices';
import { INK } from './spriteAtlas';

function part(g: CanvasRenderingContext2D, d: string, color: string, line = 3) {
  const p = new Path2D(d);
  g.fillStyle = color;
  g.fill(p);
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.stroke(p);
}

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

/** phụ kiện đội đầu thì thay cho đồ sẵn có trên đỉnh đầu mascot */
export const replacesTop = (a: AccessoryId) => a === 'strawHat' || a === 'sageWreath' || a === 'tinyCrown';

export function drawAccessory(g: CanvasRenderingContext2D, id: AccessoryId) {
  if (id === 'strawHat') {
    part(g, 'M10 34Q50 18 90 34Q92 42 50 41Q8 42 10 34Z', '#f7cd6b');
    part(g, 'M28 32Q28 4 50 4Q72 4 72 32Q50 38 28 32Z', '#ffdf8a');
    part(g, 'M28 25Q50 31 72 25L72 32Q50 38 28 32Z', '#ff7a2f', 2.4);
  } else if (id === 'terracottaBow') {
    part(g, 'M70 30Q52 12 54 30Q52 46 70 34Z', '#d9704a');
    part(g, 'M74 30Q94 12 92 30Q94 46 74 34Z', '#d9704a');
    part(g, circle(72, 32, 6.5), '#f08a5f');
  } else if (id === 'sunglasses') {
    part(g, 'M19 47H45V55Q43 65 32 65Q21 65 19 55Z', '#35456b');
    part(g, 'M55 47H81V55Q79 65 68 65Q57 65 55 55Z', '#35456b');
    part(g, 'M45 50Q50 46 55 50', 'transparent');
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.stroke(new Path2D('M24 52l7-3 M60 52l7-3'));
  } else if (id === 'sageWreath') {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.14 + (i / 8) * 0.72);
      const x = 50 + Math.cos(a) * 36;
      const y = 56 + Math.sin(a) * 31;
      part(g, circle(x, y, 7), i % 2 ? '#9cbf8a' : '#7fa876', 2.6);
      if (i % 3 === 1) part(g, circle(x, y - 2, 3.4), '#fff4e2', 1.8);
    }
  } else if (id === 'tinyCrown') {
    part(g, 'M31 31L28 7L40 17L50 3L60 17L72 7L69 31Q50 37 31 31Z', '#ffc83d');
    part(g, circle(50, 23, 4.5), '#ff5b6e', 2.2);
    for (const [x, y] of [[28, 7], [50, 3], [72, 7]]) part(g, circle(x, y, 3.2), '#fff4e2', 2);
  } else {
    // khung đèn lồng: vòng dây và hai lồng đèn treo hai bên
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.stroke(new Path2D('M8 34Q50-10 92 34'));
    for (const x of [9, 91]) {
      part(g, `M${x - 4} 32h8v4h-8Z`, '#ffc83d', 2);
      part(g, circle(x, 45, 9), '#ff5b6e', 2.6);
      part(g, `M${x - 4} 53h8v4h-8Z`, '#ffc83d', 2);
    }
    part(g, circle(50, 11, 5), '#ffd95a', 2.4);
  }
}
