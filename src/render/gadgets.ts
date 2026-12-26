// Hình vẽ cho các cơ chế cản trở: chìa gỗ, gói giấy, ổ khóa, ruy-băng.
import { drawShapes, INK, LINE, SPRITE_PX, sprite } from './spriteAtlas';

let keyCv: HTMLCanvasElement | null = null;
let wrapCv: HTMLCanvasElement | null = null;

function offscreen(paint: (g: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SPRITE_PX;
  const g = cv.getContext('2d')!;
  g.scale(SPRITE_PX / 100, SPRITE_PX / 100);
  paint(g);
  return cv;
}

export const keySprite = () =>
  (keyCv ??= offscreen((g) =>
    drawShapes(g, [
      ['#f4a44c', 'M30 14a22 22 0 1 0 0 44a22 22 0 1 0 0-44Z'],
      ['#c07a3e', 'M46 42L86 74L80 82L72 76L66 84L58 77L62 70L38 52Z'],
      ['#fff0c4', 'M30 28a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z'],
    ]),
  ));

export const wrapSprite = () =>
  (wrapCv ??= offscreen((g) => {
    drawShapes(g, [
      ['#d9a066', 'M18 30Q50 20 82 30L86 78Q50 90 14 78Z'],
      ['#c2854a', 'M18 30Q50 44 82 30L66 18H34Z'],
    ]);
    g.strokeStyle = '#ff5b6e';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(50, 36);
    g.lineTo(50, 84);
    g.stroke();
    g.fillStyle = '#fffdf8';
    g.beginPath();
    g.arc(50, 58, 17, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = LINE;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = INK;
    g.font = "800 27px Nunito, system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 50, 60);
  }));

/** ổ khóa kèm biểu tượng điều kiện mở: một loại đồ (hoàn tất 1 khay) hoặc chìa gỗ */
export function drawLock(g: CanvasRenderingContext2D, x: number, y: number, cat: string | undefined, now: number) {
  g.save();
  g.translate(x, y + Math.sin(now / 500 + x) * 1.5);
  g.lineCap = 'round';
  g.strokeStyle = LINE;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(-18, -5, 10, Math.PI, 0);
  g.lineTo(-8, 4);
  g.moveTo(-28, -5);
  g.lineTo(-28, 4);
  g.stroke();
  g.strokeStyle = '#c4cfe0';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = '#ffc83d';
  g.strokeStyle = LINE;
  g.lineWidth = 3;
  g.beginPath();
  g.rect(-33, 0, 30, 24);
  g.fill();
  g.stroke();
  g.fillStyle = INK;
  g.fillRect(-20, 7, 4, 10);
  // bong bóng điều kiện
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(20, 2, 24, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.drawImage(cat ? sprite(`${cat}-0`) : keySprite(), 0, -18, 40, 40);
  if (cat) {
    g.fillStyle = '#44c767';
    g.beginPath();
    g.rect(16, 16, 28, 17);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.font = "800 13px Nunito, system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('×6', 30, 25);
  }
  g.restore();
}

export function drawRibbon(g: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, tug: number) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2 + 22 - tug * 18;
  g.save();
  g.lineCap = 'round';
  const line = (color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(mx, my, bx, by);
    g.stroke();
  };
  if (tug > 0) line(`rgba(255,240,150,${tug})`, 16);
  line(LINE, 5.5);
  line('#ff5b6e', 4.5);
  g.setLineDash([2, 9]);
  line('#ffe36b', 2);
  g.setLineDash([]);
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    g.fillStyle = '#ff5b6e';
    g.strokeStyle = LINE;
    g.lineWidth = 2;
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + dir * 6, y, 6.5, 4.5, dir * 0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#ffc83d';
    g.beginPath();
    g.arc(x, y, 3.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}
