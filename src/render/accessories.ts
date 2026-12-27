// Phụ kiện mascot, vẽ bằng Path2D trong hệ toạ độ 100×100 của drawMascot.
import type { AccessoryId } from '../game/shopCatalog';
import { INK, OUTLINE } from './cel';

type G = CanvasRenderingContext2D;

function part(g: G, d: string, color: string | CanvasGradient, line = 3) {
  const p = new Path2D(d);
  g.fillStyle = color;
  g.fill(p);
  g.strokeStyle = OUTLINE;
  g.lineWidth = line * 0.6;
  g.stroke(p);
}
function stroke(g: G, d: string, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(new Path2D(d));
}
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
/** ngôi sao 4 cánh lấp lánh */
function twinkle(g: G, x: number, y: number, r: number, time: number, phase: number, color = '#fff6b0') {
  const k = time ? 0.6 + 0.4 * Math.sin(time / 220 + phase) : 1;
  const s = r * k;
  part(g, `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`, color, 1.4);
}

/** phụ kiện đội đầu thì thay cho đồ sẵn có trên đỉnh đầu mascot */
export const replacesTop = (a: AccessoryId) =>
  a === 'strawHat' || a === 'summerWreath' || a === 'bakeryCrown' || a === 'goldChef' || a === 'sageWreath' || a === 'tinyCrown' || a === 'chefHat' || a === 'meteorCrown' || a === 'lanternWizard';

/** phần nằm SAU đầu (cánh) */
export function drawAccessoryBack(g: G, id: AccessoryId, time: number) {
  if (id !== 'crystalWings') return;
  const flap = time ? Math.sin(time / 260) * 4 : 0;
  for (const s of [-1, 1]) {
    const x = (dx: number) => 50 + s * dx;
    part(g, `M${x(24)} 52Q${x(36)} ${18 - flap} ${x(52)} ${24 - flap}Q${x(54)} 46 ${x(30)} 62Z`, '#bfeaff', 2.6);
    part(g, `M${x(28)} 62Q${x(52)} ${58 + flap} ${x(48)} ${80 + flap}Q${x(36)} 86 ${x(22)} 70Z`, '#e6c8ff', 2.6);
    stroke(g, `M${x(32)} 48Q${x(40)} 34 ${x(46)} ${30 - flap}`, '#fff', 2.4);
  }
}

export function drawAccessory(g: G, id: AccessoryId, time: number) {
  switch (id) {
    case 'strawHat':
      part(g, 'M10 34Q50 18 90 34Q92 42 50 41Q8 42 10 34Z', '#f7cd6b');
      part(g, 'M28 32Q28 4 50 4Q72 4 72 32Q50 38 28 32Z', '#ffdf8a');
      part(g, 'M28 25Q50 31 72 25L72 32Q50 38 28 32Z', '#ff7a2f', 2.4);
      break;
    case 'terracottaBow':
      part(g, 'M70 30Q52 12 54 30Q52 46 70 34Z', '#d9704a');
      part(g, 'M74 30Q94 12 92 30Q94 46 74 34Z', '#d9704a');
      part(g, circle(72, 32, 6.5), '#f08a5f');
      break;
    case 'catEars':
      stroke(g, 'M20 40Q50 16 80 40', INK, 7);
      stroke(g, 'M20 40Q50 16 80 40', '#ff8fb1', 3.5);
      for (const s of [-1, 1]) {
        part(g, `M${50 + s * 30} 36L${50 + s * 28} 6L${50 + s * 8} 24Z`, '#4b3b55');
        part(g, `M${50 + s * 25} 29L${50 + s * 25} 15L${50 + s * 15} 24Z`, '#ff8fb1', 1.4);
      }
      break;
    case 'roundGlasses':
      for (const x of [33, 67]) {
        g.fillStyle = 'rgba(190,230,255,0.35)';
        g.fill(new Path2D(circle(x, 55, 13)));
        stroke(g, circle(x, 55, 13), '#7a4a22', 4);
      }
      stroke(g, 'M46 52q4-4 8 0', '#7a4a22', 3.4);
      stroke(g, 'M27 49l5-3 M61 49l5-3', '#fff', 2.6);
      break;
    case 'sageWreath':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.14 + (i / 8) * 0.72);
        const x = 50 + Math.cos(a) * 36;
        const y = 56 + Math.sin(a) * 31;
        part(g, circle(x, y, 7), i % 2 ? '#9cbf8a' : '#7fa876', 2.6);
        if (i % 3 === 1) part(g, circle(x, y - 2, 3.4), '#fff4e2', 1.8);
      }
      break;
    case 'chefHat':
      part(g, 'M34 31V21Q21 18 28 9Q35 1 42 8Q50-2 59 7Q72 2 74 13Q77 21 66 21V31Q50 36 34 31Z', '#ffffff');
      part(g, 'M34 25Q50 30 66 25V31Q50 36 34 31Z', '#ff5b6e', 2.4);
      break;
    case 'apron':
      stroke(g, 'M26 78Q50 90 74 78', '#b4643c', 3);
      part(g, 'M34 81Q50 86 66 81L72 99Q50 103 28 99Z', '#fff4e2', 2.6);
      for (const x of [38, 50, 62]) stroke(g, `M${x} 85L${x + (x - 50) * 0.2} 99`, '#c9845a', 4);
      part(g, circle(50, 92, 3.5), '#8a5638', 1.6);
      break;
    case 'peachBow':
      part(g, 'M70 28Q48 4 50 30Q48 50 70 34Z', '#ff9d8a');
      part(g, 'M74 28Q98 4 96 30Q98 50 74 34Z', '#ff9d8a');
      part(g, 'M68 34L60 52L70 48L74 36Z', '#ffb5a4', 2.4);
      part(g, 'M76 34L86 52L76 49L70 36Z', '#ffb5a4', 2.4);
      part(g, circle(72, 31, 7), '#ff7f70');
      break;
    case 'scarf':
      part(g, 'M16 76Q50 94 84 76L86 87Q50 104 14 87Z', '#4fa3c7');
      part(g, 'M66 88L80 86L84 100L70 100Z', '#4fa3c7', 2.4);
      stroke(g, 'M28 83l3 11 M44 87l1 11 M60 88l-1 11', '#bfe6f5', 3);
      break;
    case 'summerWreath':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.14 + (i / 8) * 0.72);
        const x = 50 + Math.cos(a) * 36;
        const y = 56 + Math.sin(a) * 31;
        part(g, circle(x, y, 7.5), ['#ff7a8a', '#ffd23e', '#ffffff', '#7fc7ff'][i % 4], 2.4);
        part(g, circle(x, y, 2.6), '#ffa02e', 1.2);
      }
      break;
    case 'bakeryCrown':
      part(g, 'M28 32L24 12Q34 18 38 8Q44 18 50 4Q56 18 62 8Q66 18 76 12L72 32Q50 39 28 32Z', '#f2b45a');
      part(g, 'M28 25Q50 32 72 25V32Q50 39 28 32Z', '#fff4e2', 2.2);
      for (const [x, y] of [[24, 12], [50, 5], [76, 12]]) part(g, circle(x, y, 4.5), '#ff5b6e', 2);
      part(g, circle(50, 22, 5), '#c97a3a', 2);
      break;
    case 'goldChef':
      part(g, 'M32 31V21Q18 18 26 8Q34 0 41 7Q50-4 59 6Q73 1 76 13Q80 22 68 21V31Q50 36 32 31Z', '#fff8e0');
      part(g, 'M32 23Q50 29 68 23V31Q50 36 32 31Z', '#f2b91e', 2.4);
      part(g, 'M34 82Q50 87 66 82L72 99Q50 103 28 99Z', '#ffd45c', 2.6);
      stroke(g, 'M36 87Q50 91 64 87', '#fff3bd', 3);
      twinkle(g, 50, 12, 7, time, 0, '#ffd23e');
      twinkle(g, 84, 18, 6, time, 2);
      twinkle(g, 16, 24, 5, time, 4);
      break;
    case 'sunglasses':
      part(g, 'M19 47H45V55Q43 65 32 65Q21 65 19 55Z', '#35456b');
      part(g, 'M55 47H81V55Q79 65 68 65Q57 65 55 55Z', '#35456b');
      stroke(g, 'M45 50Q50 46 55 50', INK, 3);
      stroke(g, 'M24 52l7-3 M60 52l7-3', '#fff', 3);
      break;
    case 'tinyCrown':
      part(g, 'M31 31L28 7L40 17L50 3L60 17L72 7L69 31Q50 37 31 31Z', '#ffc83d');
      part(g, circle(50, 23, 4.5), '#ff5b6e', 2.2);
      for (const [x, y] of [[28, 7], [50, 3], [72, 7]]) part(g, circle(x, y, 3.2), '#fff4e2', 2);
      break;
    case 'meteorCrown':
      part(g, 'M29 32L22 8L39 19L50 2L61 19L78 8L71 32Q50 39 29 32Z', '#ffd23e');
      part(g, 'M29 27Q50 33 71 27V32Q50 39 29 32Z', '#7b6dff', 2.2);
      twinkle(g, 50, 19, 8, time, 0, '#fff');
      twinkle(g, 14, 22, 8, time, 2);
      twinkle(g, 87, 18, 7, time, 4);
      twinkle(g, 70, 3, 5, time, 1);
      break;
    case 'rainbowHalo': {
      ['#ffb3c1', '#ffd6a0', '#fff2a8', '#bdf0c4', '#b7ddff', '#d6c4ff'].forEach((c, i) =>
        stroke(g, `M${14 + i * 3} 36Q50 ${-14 + i * 7} ${86 - i * 3} 36`, c, 4),
      );
      for (const s of [-1, 1]) {
        const x = 50 + s * 34;
        part(g, `${circle(x, 36, 7)}${circle(x - 8, 39, 5)}${circle(x + 8, 39, 5)}`, '#fff', 2);
      }
      twinkle(g, 50, 4, 6, time, 3);
      break;
    }
    case 'lanternWizard':
      part(g, 'M24 33Q36 30 40 14Q44 0 62 2Q56 6 60 14Q64 30 76 33Q50 42 24 33Z', '#5a4bc4');
      part(g, 'M29 29Q50 36 71 29L73 33Q50 42 27 33Z', '#ffc83d', 2.2);
      part(g, 'M62 2q10 1 11 10', 'transparent', 2);
      part(g, circle(74, 18, 8), '#ff7a2f', 2.4);
      part(g, 'M71 9h6v3h-6Z', '#ffc83d', 1.6);
      twinkle(g, 46, 18, 5, time, 1);
      twinkle(g, 55, 24, 4, time, 3);
      break;
    case 'goldDragon':
      for (const s of [-1, 1]) {
        const x = (dx: number) => 50 + s * dx;
        part(g, `M${x(14)} 30Q${x(16)} 12 ${x(30)} 3Q${x(26)} 14 ${x(36)} 12Q${x(28)} 18 ${x(30)} 32Z`, '#ffcf3f');
        part(g, `M${x(36)} 46Q${x(50)} 30 ${x(49)} 24Q${x(46)} 36 ${x(52)} 40Q${x(46)} 52 ${x(36)} 56Z`, '#ffb02e', 2.4);
        stroke(g, `M${x(19)} 24Q${x(20)} 15 ${x(26)} 9`, '#fff6c2', 2.2);
      }
      twinkle(g, 50, 24, 6, time, 2);
      break;
    case 'crystalWings':
      twinkle(g, 8, 26, 6, time, 0, '#fff');
      twinkle(g, 92, 30, 6, time, 2.5, '#fff');
      part(g, 'M50 20l7 9-7 9-7-9Z', '#bfeaff', 2.4);
      break;
    default:
      // lanternFrame: vòng dây và hai lồng đèn treo hai bên
      stroke(g, 'M8 34Q50-10 92 34', INK, 2.6);
      for (const x of [9, 91]) {
        part(g, `M${x - 4} 32h8v4h-8Z`, '#ffc83d', 2);
        part(g, circle(x, 45, 9), '#ff5b6e', 2.6);
        part(g, `M${x - 4} 53h8v4h-8Z`, '#ffc83d', 2);
      }
      part(g, circle(50, 11, 5), '#ffd95a', 2.4);
  }
}
