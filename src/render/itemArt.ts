// Vật phẩm và Máy Sinh Đồ của Tòa 1: khối sáng–tối mềm, không viền mực, không mặt cười.
// Mỗi hình vẽ trong hộp 100×100 rồi cache. Có ảnh trong sprites/manifest.json (khóa "bake-1", "gen-oven"…) thì dùng ảnh.
import type { GenId, ItemKey } from '../game/mergeTypes';
import { mix } from './cel';
import { assetImage, onAsset } from './spriteLoader';

type G = CanvasRenderingContext2D;
export const ICON_PX = 160;

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const rect = (x: number, y: number, w: number, h: number, k = 6) =>
  `M${x + k} ${y}h${w - 2 * k}q${k} 0 ${k} ${k}v${h - 2 * k}q0 ${k} ${-k} ${k}h${2 * k - w}q${-k} 0 ${-k} ${-k}v${2 * k - h}q0 ${-k} ${k} ${-k}Z`;

/** khối mềm: sáng từ trên-trái, tối dần xuống dưới, mép cùng tông (không viền nâu) */
function soft(g: G, d: string, color: string, edge = true) {
  const p = new Path2D(d);
  const grad = g.createLinearGradient(30, 8, 68, 96);
  grad.addColorStop(0, mix(color, 0.45));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, mix(color, -0.22));
  g.fillStyle = grad;
  g.fill(p);
  if (edge) {
    g.strokeStyle = mix(color, -0.3);
    g.lineWidth = 1.3;
    g.stroke(p);
  }
}
function line(g: G, d: string, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(new Path2D(d));
}
const gloss = (g: G, x: number, y: number, rx: number, ry: number, a = 0.6) => {
  g.fillStyle = `rgba(255,255,255,${a})`;
  g.fill(new Path2D(oval(x, y, rx, ry)));
};
const steam = (g: G, x: number, y: number) => {
  line(g, `M${x - 8} ${y}q-6-7 0-13t0-11`, 'rgba(150,170,190,0.55)', 3.5);
  line(g, `M${x + 8} ${y}q-6-7 0-13t0-11`, 'rgba(150,170,190,0.4)', 3.5);
};
const flower = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - r} ${y - r}Q${x - r * 0.4} ${y - r * 0.2} ${x} ${y - r * 1.25}Q${x + r * 0.4} ${y - r * 0.2} ${x + r} ${y - r}Q${x + r * 1.15} ${y + r} ${x} ${y + r}Q${x - r * 1.15} ${y + r} ${x - r} ${y - r}Z`, color);
};
const leaf = (g: G, x: number, y: number, dx: number, dy: number, color = '#63c96a') =>
  soft(g, `M${x} ${y}Q${x + dx * 0.2 - dy * 0.45} ${y + dy * 0.2 + dx * 0.45} ${x + dx} ${y + dy}Q${x + dx * 0.8 + dy * 0.45} ${y + dy * 0.8 - dx * 0.45} ${x} ${y}Z`, color);
const candyWrap = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - r} ${y}l${-r * 0.8} ${-r * 0.7}v${r * 1.4}Z M${x + r} ${y}l${r * 0.8} ${-r * 0.7}v${r * 1.4}Z`, mix(color, 0.25));
  soft(g, circle(x, y, r), color);
  line(g, `M${x - r * 0.5} ${y + r * 0.6}Q${x} ${y} ${x + r * 0.5} ${y - r * 0.6}`, 'rgba(255,255,255,0.75)', r * 0.25);
};
const bow = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x} ${y}C${x - 30 * s} ${y - 26 * s} ${x - 40 * s} ${y + 14 * s} ${x} ${y}Z`, color);
  soft(g, `M${x} ${y}C${x + 30 * s} ${y - 26 * s} ${x + 40 * s} ${y + 14 * s} ${x} ${y}Z`, color);
  soft(g, circle(x, y, 7 * s), mix(color, -0.1));
};
const gift = (g: G, x: number, y: number, w: number, h: number, box: string, band: string) => {
  soft(g, rect(x, y, w, h, 5), box);
  soft(g, rect(x - 3, y - 8, w + 6, 12, 4), mix(box, 0.12));
  soft(g, rect(x + w / 2 - 5, y - 8, 10, h + 8, 2), band, false);
  bow(g, x + w / 2, y - 10, w / 110, band);
};
const book = (g: G, x: number, y: number, w: number, h: number, color: string) => {
  soft(g, rect(x, y, w, h, 3), color);
  soft(g, rect(x + 7, y + 3, w - 10, h - 6, 1), '#fdf6e4', false);
  line(g, `M${x + 12} ${y + h / 2}H${x + w - 8}`, '#d9c9a6', 1.5);
};
const pot = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x - 14 * s} ${y}H${x + 14 * s}L${x + 10 * s} ${y + 22 * s}Q${x} ${y + 26 * s} ${x - 10 * s} ${y + 22 * s}Z`, color);
  soft(g, rect(x - 17 * s, y - 6 * s, 34 * s, 9 * s, 3 * s), mix(color, 0.15));
};

const ART: Record<string, (g: G) => void> = {
  // ---------- Tiệm Bánh Sớm ----------
  'bake-1': (g) => {
    for (const [x, tip] of [[50, 8], [30, 20], [70, 20]] as const) {
      line(g, `M50 92Q${x} 62 ${x} ${tip + 26}`, '#d9a53a', 3.5);
      for (let i = 0; i < 4; i++) {
        const y = tip + 8 + i * 9;
        leaf(g, x, y + 8, -10, -10, '#f6c64b');
        leaf(g, x, y + 8, 10, -10, '#f6c64b');
      }
      leaf(g, x, tip + 12, 0, -13, '#ffd666');
    }
    soft(g, rect(38, 68, 24, 9, 4), '#ff8a5c');
  },
  'bake-2': (g) => {
    soft(g, 'M26 34Q14 62 20 82Q24 92 50 92Q76 92 80 82Q86 62 74 34Z', '#f1ddb4');
    soft(g, 'M28 34Q22 18 34 20Q42 26 50 18Q58 26 66 20Q78 18 72 34Z', '#f7e8c6');
    soft(g, rect(30, 30, 40, 9, 4), '#e0795a');
    soft(g, oval(50, 64, 19, 17), '#fff8ea', false);
    line(g, 'M50 76V54M50 60q-8-1-9-9q9 1 9 9q0-8 9-9q-1 8-9 9M50 70q-8-1-9-8q9 1 9 8q0-7 9-8q-1 7-9 8', '#d9a53a', 2.6);
  },
  'bake-3': (g) => {
    soft(g, oval(50, 46, 30, 25), '#fbe3b0');
    gloss(g, 40, 33, 10, 6);
    line(g, 'M42 46q10-8 20 0', 'rgba(190,140,70,0.45)', 3);
    soft(g, 'M10 56H90Q86 90 50 90Q14 90 10 56Z', '#5fb7e0');
    soft(g, rect(8, 52, 84, 10, 5), '#8fd4f2');
    line(g, 'M28 74h44', 'rgba(255,255,255,0.6)', 4);
  },
  'bake-4': (g) => {
    soft(g, 'M8 72Q10 36 36 30L40 64Q24 62 18 78Q10 80 8 72Z', '#e8a045');
    soft(g, 'M92 72Q90 36 64 30L60 64Q76 62 82 78Q90 80 92 72Z', '#e8a045');
    soft(g, 'M26 36Q36 22 50 24L50 68Q36 68 30 74Q22 56 26 36Z', '#f0ae50');
    soft(g, 'M74 36Q64 22 50 24L50 68Q64 68 70 74Q78 56 74 36Z', '#f0ae50');
    soft(g, 'M36 26Q50 14 64 26L60 70Q50 64 40 70Z', '#f7bd5e');
    gloss(g, 46, 30, 8, 4, 0.55);
  },
  'bake-5': (g) => {
    soft(g, oval(50, 84, 42, 9), '#dfe9f5');
    soft(g, 'M16 50H84V76Q50 90 16 76Z', '#ffd27a');
    soft(g, 'M16 62H84V68Q50 80 16 68Z', '#ff8fa8', false);
    soft(g, 'M14 50Q16 32 50 32Q84 32 86 50Q82 58 74 52Q68 64 60 54Q50 66 42 54Q34 62 27 53Q20 60 14 50Z', '#fff6ea');
    for (const x of [30, 50, 70]) soft(g, circle(x, x === 50 ? 26 : 34, 8), '#ff5b6e');
    line(g, 'M50 18q3-8 10-8', '#63c96a', 3);
  },
  'bake-6': (g) => {
    soft(g, rect(10, 72, 80, 20, 7), '#ff9fbb');
    soft(g, rect(21, 50, 58, 22, 7), '#ffe39a');
    soft(g, rect(32, 30, 36, 21, 7), '#a8e3c8');
    for (const [y, x, w] of [[72, 10, 80], [50, 21, 58], [30, 32, 36]] as const) {
      let d = `M${x} ${y + 4}Q${x} ${y} ${x + 6} ${y}H${x + w - 6}Q${x + w} ${y} ${x + w} ${y + 4}`;
      for (let i = 0; i < 5; i++) d += `q${-w / 10} ${i % 2 ? 6 : 11} ${-w / 5} 0`;
      soft(g, d + 'Z', '#fffaf2');
    }
    soft(g, circle(50, 22, 9), '#ff5b6e');
    soft(g, 'M50 2l3 6 7 1-5 4 1 7-6-3-6 3 1-7-5-4 7-1Z', '#ffc83d');
  },
  // ---------- phụ: Kẹo ngọt ----------
  'candy-1': (g) => candyWrap(g, 50, 52, 23, '#ff6f91'),
  'candy-2': (g) => {
    soft(g, rect(46, 56, 8, 38, 4), '#fdf3e0');
    soft(g, circle(50, 40, 32), '#7fd6c8');
    line(g, 'M50 40q8-2 6 8q-6 10-18 2q-8-14 8-24q22-8 28 14q2 22-20 30', 'rgba(255,255,255,0.85)', 6);
    bow(g, 50, 72, 0.55, '#ff6f91');
  },
  'candy-3': (g) => {
    soft(g, rect(20, 30, 60, 62, 16), '#cdeefa');
    for (const [x, y, c] of [[36, 74, '#ff6f91'], [62, 76, '#ffc83d'], [50, 60, '#8a7bff'], [34, 52, '#63c96a'], [66, 54, '#ff9a4a']] as const) soft(g, circle(x, y, 11), c);
    soft(g, rect(24, 16, 52, 17, 7), '#ff6f91');
    gloss(g, 30, 50, 4, 16, 0.65);
  },
  'candy-4': (g) => {
    gift(g, 18, 46, 64, 44, '#8a7bff', '#ffc83d');
    candyWrap(g, 30, 30, 9, '#ff6f91');
    candyWrap(g, 74, 28, 9, '#63c96a');
  },
  // ---------- Góc Trà & Sách ----------
  'tea-1': (g) => {
    leaf(g, 48, 88, -30, -52, '#4fb968');
    leaf(g, 50, 88, 30, -58, '#63c96a');
    leaf(g, 49, 60, 0, -48, '#8fdc72');
    line(g, 'M50 94V52', '#3f9a56', 4);
    line(g, 'M50 86L32 52M50 86L70 46', 'rgba(255,255,255,0.45)', 2);
  },
  'tea-2': (g) => {
    steam(g, 46, 38);
    line(g, 'M70 52q22-2 16 16q-6 12-20 8', '#6fb8e8', 8);
    soft(g, 'M20 42H74L68 82Q66 90 47 90Q28 90 26 82Z', '#8fd0f5');
    soft(g, oval(47, 43, 27, 7), '#eaf8ff');
    soft(g, oval(47, 44, 22, 4.5), '#9fdcf0', false);
    gloss(g, 33, 62, 4, 13);
  },
  'tea-3': (g) => {
    line(g, 'M58 40L72 8', '#ff6f91', 6);
    soft(g, 'M24 24H76L68 88Q66 93 50 93Q34 93 32 88Z', '#dff4fb');
    soft(g, 'M29 44H71L65 86Q50 91 35 86Z', '#eca445', false);
    for (const [x, y] of [[41, 52], [57, 62], [45, 72]] as const) soft(g, rect(x - 7, y - 7, 14, 14, 4), '#e6f7ff');
    soft(g, circle(76, 28, 13), '#ffd23e');
    line(g, 'M76 17v22M65 28h22', 'rgba(255,255,255,0.8)', 2);
    gloss(g, 33, 50, 3, 18, 0.55);
  },
  'tea-4': (g) => {
    line(g, 'M54 30L66 4', '#8a7bff', 8);
    soft(g, 'M24 28H76L68 89Q66 94 50 94Q34 94 32 89Z', '#e8c39a');
    soft(g, 'M27 44Q50 38 73 46L68 87Q50 92 32 87Z', '#d9a878', false);
    for (const [x, y] of [[40, 80], [52, 84], [61, 77], [46, 70], [57, 66], [37, 67]] as const) soft(g, circle(x, y, 5.5), '#6b4436', false);
    soft(g, oval(50, 28, 30, 8), '#ff9fbb');
    gloss(g, 33, 54, 3, 16, 0.55);
  },
  'tea-5': (g) => {
    line(g, 'M34 40Q6 42 14 60Q20 72 34 70', '#4fbfae', 9);
    soft(g, 'M68 56Q82 52 88 30L96 33Q92 66 70 74Z', '#63d3c0');
    soft(g, oval(52, 62, 30, 27), '#63d3c0');
    soft(g, oval(52, 37, 19, 7), '#a6ecdd');
    soft(g, circle(52, 27, 7), '#ffc83d');
    for (const x of [38, 52, 66]) flower(g, x, 64, 5, '#fff3c4');
    gloss(g, 37, 49, 8, 5);
  },
  'tea-6': (g) => {
    soft(g, oval(50, 76, 46, 16), '#e9b873');
    soft(g, oval(50, 73, 39, 11), '#fbe3b8', false);
    line(g, 'M62 34q-4-12 8-10', '#4fbfae', 4);
    soft(g, 'M42 56Q52 52 54 38L60 40Q60 60 46 66Z', '#ff9fbb');
    soft(g, oval(30, 52, 19, 19), '#ff9fbb');
    soft(g, oval(30, 34, 11, 5), '#ffc6d6');
    soft(g, circle(30, 27, 4.5), '#ffc83d');
    soft(g, 'M58 52H82L78 72Q70 76 62 72Z', '#8fd0f5');
    soft(g, oval(70, 52, 12, 4), '#eca445');
    soft(g, oval(48, 76, 10, 6), '#f0ae50');
    soft(g, circle(48, 71, 4), '#ff5b6e');
  },
  // ---------- phụ: Bookmark & Sách ----------
  'book-1': (g) => {
    soft(g, 'M34 10Q50 6 66 10V90L50 76L34 90Z', '#ff8a5c');
    soft(g, circle(50, 22, 5), '#fff6e0');
    flower(g, 50, 46, 9, '#ffd666');
    line(g, 'M50 20Q62 4 76 14', '#8a7bff', 3);
  },
  'book-2': (g) => {
    book(g, 18, 22, 64, 66, '#5fa8e8');
    soft(g, rect(18, 22, 13, 66, 3), '#3f86cc');
    soft(g, rect(40, 34, 32, 30, 5), '#fff6e0');
    leaf(g, 48, 58, 16, -18);
    soft(g, 'M62 20h9v22l-4.5-5l-4.5 5Z', '#ff6f91');
  },
  'book-3': (g) => {
    book(g, 14, 70, 72, 20, '#63c96a');
    book(g, 20, 50, 66, 20, '#ffb13d');
    book(g, 12, 30, 68, 20, '#8a7bff');
    soft(g, 'M38 14h24v10q-12 10-24 0Z', '#ff8fa8');
    line(g, 'M62 17q10 0 4 9', '#ff8fa8', 3.5);
  },
  'book-4': (g) => {
    soft(g, 'M6 40Q30 28 50 40Q70 28 94 40V84Q70 74 50 88Q30 74 6 84Z', '#e0795a');
    soft(g, 'M11 36Q32 24 50 38V80Q32 68 11 76Z', '#fdf6e4');
    soft(g, 'M89 36Q68 24 50 38V80Q68 68 89 76Z', '#fdf6e4');
    line(g, 'M19 46q12-4 23 2M19 56q12-4 23 2M19 66q12-4 23 2', '#cdb98f', 2.5);
    leaf(g, 66, 66, 14, -20);
    flower(g, 66, 40, 9, '#ff6f91');
    soft(g, 'M50 8l3.5 8 8 1-6 5 2 8-7.500-4-7.500 4 2-8-6-5 8-1Z', '#ffc83d');
  },
  // ---------- Sạp Hoa & Gốm ----------
  'flower-1': (g) => {
    soft(g, rect(24, 14, 52, 76, 6), '#fbe3b0');
    soft(g, rect(24, 14, 52, 16, 6), '#ff8a5c');
    soft(g, circle(50, 52, 17), '#fffaf0', false);
    flower(g, 50, 50, 10, '#ff6f91');
    for (const [x, y] of [[38, 78], [50, 82], [62, 77]] as const) soft(g, oval(x, y, 4, 5.5), '#a5744a');
  },
  'flower-2': (g) => {
    soft(g, 'M16 90Q22 66 50 66Q78 66 84 90Z', '#a5744a');
    line(g, 'M50 72V44', '#4fae58', 6);
    leaf(g, 50, 52, -32, -22, '#7ed66a');
    leaf(g, 50, 46, 32, -28, '#63c96a');
    for (const [x, y] of [[34, 80], [58, 84], [66, 76]] as const) gloss(g, x, y, 4, 2.5, 0.25);
  },
  'flower-3': (g) => {
    line(g, 'M50 94Q48 70 50 52', '#4fae58', 6);
    leaf(g, 49, 86, -26, -38, '#63c96a');
    leaf(g, 51, 80, 24, -30, '#7ed66a');
    soft(g, 'M32 26Q38 40 42 34Q44 16 50 10Q56 16 58 34Q62 40 68 26Q76 56 50 60Q24 56 32 26Z', '#ff6f91');
    soft(g, 'M50 24Q62 40 50 58Q38 40 50 24Z', '#ff93ab', false);
  },
  'flower-4': (g) => {
    line(g, 'M50 82L30 38M50 82L50 30M50 82L70 40', '#4fae58', 3.5);
    leaf(g, 46, 56, -28, -4);
    leaf(g, 54, 56, 28, -6);
    flower(g, 27, 32, 13, '#ffb13d');
    flower(g, 73, 34, 13, '#8a7bff');
    flower(g, 50, 21, 15, '#ff6f91');
    soft(g, 'M24 50L50 62L76 50L56 94Q50 97 44 94Z', '#f4d7a6');
    bow(g, 50, 70, 0.6, '#ff8a5c');
  },
  'flower-5': (g) => {
    line(g, 'M44 38L32 14M54 38L66 16M50 38V12', '#4fae58', 3.5);
    flower(g, 30, 16, 10, '#ff6f91');
    flower(g, 68, 18, 10, '#ffd23e');
    flower(g, 50, 10, 9, '#fff0f4');
    soft(g, 'M38 34H62Q58 44 70 52Q84 66 74 82Q66 94 50 94Q34 94 26 82Q16 66 30 52Q42 44 38 34Z', '#5fa8e8');
    soft(g, rect(34, 31, 32, 8, 4), '#8fd0f5');
    line(g, 'M25 66q12 8 25 0t25 0', '#fdf6e4', 4);
    gloss(g, 34, 56, 5, 9, 0.5);
  },
  'flower-6': (g) => {
    soft(g, rect(12, 18, 76, 76, 5), '#e0a45c');
    soft(g, rect(18, 30, 64, 27, 2), '#fbe3b8', false);
    soft(g, rect(18, 63, 64, 25, 2), '#fbe3b8', false);
    for (let i = 0; i < 6; i++) soft(g, `M${8 + i * 14} 10h14v14q-7 9-14 0Z`, i % 2 ? '#fffaf0' : '#ff6f91');
    pot(g, 32, 46, 0.55, '#e0795a');
    flower(g, 32, 37, 8, '#ffd23e');
    soft(g, 'M58 36h14q-2 6 4 10q4 10-6 11h-10q-10-1-6-11q6-4 4-10Z', '#5fa8e8');
    pot(g, 36, 76, 0.55, '#63d3c0');
    leaf(g, 36, 72, -9, -10);
    leaf(g, 36, 72, 10, -11);
    gift(g, 56, 74, 18, 13, '#8a7bff', '#ffc83d');
  },
  // ---------- phụ: Ruy băng & Quà ----------
  'ribbon-1': (g) => {
    line(g, 'M64 62Q90 66 84 90', '#ff6f91', 10);
    soft(g, oval(42, 30, 28, 9), '#e8c39a');
    soft(g, 'M18 32H66V68Q42 80 18 68Z', '#ff6f91');
    soft(g, oval(42, 68, 28, 9), '#e8c39a');
    soft(g, oval(42, 30, 9, 3.5), '#a5744a', false);
    gloss(g, 28, 50, 4, 12, 0.45);
  },
  'ribbon-2': (g) => {
    soft(g, 'M46 52L24 90L36 86L44 94L56 54Z', '#ff6f91');
    soft(g, 'M54 52L76 90L64 86L56 94L44 54Z', '#ff8fa8');
    bow(g, 50, 44, 1.25, '#ff5b7e');
  },
  'ribbon-3': (g) => gift(g, 20, 42, 60, 46, '#63d3c0', '#ff6f91'),
  'ribbon-4': (g) => {
    gift(g, 12, 60, 52, 32, '#8a7bff', '#ffc83d');
    gift(g, 56, 68, 34, 24, '#ffb13d', '#ff6f91');
    gift(g, 24, 28, 34, 24, '#63d3c0', '#fffaf0');
  },
  // ---------- Máy Sinh Đồ ----------
  'gen-oven': (g) => {
    soft(g, rect(12, 20, 76, 72, 12), '#ff8a5c');
    soft(g, rect(22, 44, 56, 38, 9), '#6b4a58');
    soft(g, rect(27, 49, 46, 28, 6), '#ffc56b', false);
    soft(g, oval(40, 68, 10, 6), '#e8a045');
    soft(g, oval(62, 68, 10, 6), '#e8a045');
    for (const x of [30, 46, 62]) soft(g, circle(x, 32, 5), '#fff3da');
    soft(g, rect(30, 8, 40, 12, 5), '#ffd0b0');
  },
  'gen-flourbin': (g) => {
    soft(g, 'M18 44H82L74 90Q50 96 26 90Z', '#e0a45c');
    line(g, 'M24 62H76M28 78H72', '#c98a45', 3);
    soft(g, 'M24 46Q22 16 42 22Q52 6 66 24Q84 20 76 46Z', '#f7ecd2');
    soft(g, rect(14, 40, 72, 11, 5), '#f0bd74');
    line(g, 'M68 34L86 8', '#8fb8d0', 7);
    soft(g, oval(66, 38, 10, 7), '#cfe6f5');
  },
  'gen-kettle': (g) => {
    steam(g, 80, 30);
    soft(g, rect(14, 72, 72, 20, 7), '#8d8fb0');
    soft(g, 'M26 72q4-10 10 0q6-12 14 0q8-12 14 0q6-10 10 0Z', '#ff8a3c', false);
    line(g, 'M30 36Q50 4 70 36', '#6b4a58', 6);
    soft(g, 'M68 48L90 32L94 40L76 66Z', '#ffb13d');
    soft(g, 'M24 70Q18 32 50 32Q82 32 76 70Z', '#ffc83d');
    soft(g, circle(50, 30, 6), '#ff8a5c');
    gloss(g, 36, 48, 6, 10);
  },
  'gen-bookcart': (g) => {
    soft(g, rect(16, 14, 68, 68, 6), '#e0a45c');
    soft(g, rect(22, 20, 56, 26, 2), '#8b5e45', false);
    soft(g, rect(22, 52, 56, 24, 2), '#8b5e45', false);
    [['#5fa8e8', 26], ['#ff6f91', 37], ['#63c96a', 48], ['#ffc83d', 59]].forEach(([c, x]) => soft(g, rect(x as number, 24, 9, 22, 2), c as string));
    soft(g, 'M28 60h20v16H28Z', '#8a7bff');
    pot(g, 64, 64, 0.5, '#63d3c0');
    leaf(g, 64, 60, -8, -10);
    soft(g, circle(28, 88, 8), '#6b4a58');
    soft(g, circle(72, 88, 8), '#6b4a58');
  },
  'gen-seedcart': (g) => {
    leaf(g, 38, 46, -20, -26);
    leaf(g, 50, 46, 2, -36, '#7ed66a');
    leaf(g, 62, 46, 22, -24);
    flower(g, 34, 26, 8, '#ff6f91');
    flower(g, 68, 28, 8, '#ffd23e');
    soft(g, 'M14 44H86L76 76H24Z', '#63d3c0');
    soft(g, rect(10, 40, 80, 10, 5), '#a6ecdd');
    soft(g, circle(32, 84, 10), '#8b5e45');
    soft(g, circle(68, 84, 10), '#8b5e45');
    gloss(g, 32, 84, 3, 3);
    gloss(g, 68, 84, 3, 3);
  },
  'gen-kiln': (g) => {
    soft(g, 'M14 90V52Q14 18 50 18Q86 18 86 52V90Z', '#d98a6a');
    line(g, 'M16 52H84M16 70H30M70 70H84M50 20V34M30 36V52M70 36V52', 'rgba(255,240,220,0.6)', 2.5);
    soft(g, 'M30 90V62Q30 44 50 44Q70 44 70 62V90Z', '#6b4a58');
    soft(g, 'M38 90q-4-18 8-26q0 10 8 6q12 8 6 20Z', '#ffb13d', false);
    soft(g, rect(42, 6, 16, 14, 4), '#a5744a');
    pot(g, 82, 78, 0.5, '#5fa8e8');
  },
};

const cache = new Map<string, HTMLCanvasElement>();
const urls = new Map<string, string>();
onAsset((kind, id) => {
  if (kind !== 'items') return;
  cache.delete(id);
  urls.delete(id);
});

export function itemIcon(id: ItemKey | `gen-${GenId}`): HTMLCanvasElement {
  let cv = cache.get(id);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = ICON_PX;
  const g = cv.getContext('2d')!;
  const img = assetImage('items', id);
  if (img) g.drawImage(img, 0, 0, ICON_PX, ICON_PX);
  else {
    g.scale(ICON_PX / 100, ICON_PX / 100);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    ART[id]?.(g);
  }
  cache.set(id, cv);
  return cv;
}

export function itemUrl(id: ItemKey | `gen-${GenId}`): string {
  let u = urls.get(id);
  if (!u) urls.set(id, (u = itemIcon(id).toDataURL()));
  return u;
}
