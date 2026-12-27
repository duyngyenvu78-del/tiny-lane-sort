// Vật phẩm và Máy Sinh Đồ của Tòa 2 · Đêm Đèn Lồng và Tòa 3 · Biển & Nhà Kính.
import { bow, circle, flower, gloss, leaf, line, oval, pot, rect, soft, steam, type G } from './artKit';
import { mix } from './cel';

const star = (g: G, x: number, y: number, r: number, color = '#ffd23e') => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? r * 0.48 : r;
    d += `${i ? 'L' : 'M'}${x + Math.cos(a) * k} ${y + Math.sin(a) * k}`;
  }
  soft(g, d + 'Z', color);
};
const cup = (g: G, x: number, y: number, w: number, h: number, color: string) => {
  line(g, `M${x + w / 2 - 3} ${y + h * 0.2}q${w * 0.34} 0 ${w * 0.22} ${h * 0.34}q${-w * 0.08} ${h * 0.14} ${-w * 0.28} ${h * 0.08}`, mix(color, -0.12), 6);
  soft(g, `M${x - w / 2} ${y}H${x + w / 2}L${x + w * 0.36} ${y + h}Q${x} ${y + h + 6} ${x - w * 0.36} ${y + h}Z`, color);
  soft(g, oval(x, y, w / 2, w * 0.13), mix(color, 0.5));
};
const bowl = (g: G, x: number, y: number, w: number, h: number, color: string, inside: string) => {
  soft(g, oval(x, y, w / 2, w * 0.14), mix(color, 0.45));
  soft(g, oval(x, y + 1, w / 2 - 5, w * 0.095), inside, false);
  soft(g, `M${x - w / 2} ${y}Q${x} ${y + w * 0.3} ${x + w / 2} ${y}Q${x + w * 0.42} ${y + h} ${x} ${y + h}Q${x - w * 0.42} ${y + h} ${x - w / 2} ${y}Z`, color);
};
const lantern = (g: G, x: number, y: number, s: number, color: string) => {
  line(g, `M${x} ${y - 30 * s}v${8 * s}M${x} ${y + 22 * s}v${12 * s}`, '#c98a45', 3);
  soft(g, oval(x, y, 22 * s, 23 * s), color);
  line(g, `M${x} ${y - 21 * s}q${-15 * s} ${21 * s} 0 ${42 * s}q${15 * s} ${-21 * s} 0 ${-42 * s}`, 'rgba(255,255,255,0.45)', 2);
  soft(g, rect(x - 11 * s, y - 27 * s, 22 * s, 8 * s, 3 * s), '#ffc83d');
  soft(g, rect(x - 11 * s, y + 19 * s, 22 * s, 8 * s, 3 * s), '#ffc83d');
};
const brush = (g: G, x: number, y: number, a: number, color: string) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  soft(g, rect(-4, 0, 8, 46, 4), '#e0a45c');
  soft(g, rect(-6, -9, 12, 11, 2), '#cfd8e6');
  soft(g, 'M-7 -8Q-10 -24 0 -34Q10 -24 7 -8Z', color);
  g.restore();
};
const scoop = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}q${-r * 0.25} ${r * 0.45} ${-r * 0.5} 0q${-r * 0.25} ${r * 0.45} ${-r * 0.5} 0q${-r * 0.25} ${r * 0.45} ${-r * 0.5} 0q${-r * 0.25} ${r * 0.45} ${-r * 0.5} 0Z`, color);
  gloss(g, x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.14);
};
const postcard = (g: G, x: number, y: number, w: number, h: number, sky: string) => {
  soft(g, rect(x, y, w, h, 4), '#fffaf0');
  soft(g, rect(x + 5, y + 5, w - 10, h - 10, 2), sky, false);
  soft(g, `M${x + 5} ${y + h * 0.62}q${w * 0.2} -8 ${w * 0.42} 0t${w - 10 - w * 0.42} 0V${y + h - 5}H${x + 5}Z`, '#4fb8d8', false);
  soft(g, circle(x + w * 0.72, y + h * 0.34, h * 0.11), '#ffd23e', false);
};
const scallop = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - 7 * (r / 30)} ${y + r}L${x - r} ${y - r * 0.15}Q${x - r} ${y - r * 0.75} ${x - r * 0.55} ${y - r * 0.6}Q${x - r * 0.45} ${y - r * 1.15} ${x} ${y - r}Q${x + r * 0.45} ${y - r * 1.15} ${x + r * 0.55} ${y - r * 0.6}Q${x + r} ${y - r * 0.75} ${x + r} ${y - r * 0.15}L${x + 7 * (r / 30)} ${y + r}Z`, color);
  for (const k of [-0.6, -0.2, 0.2, 0.6]) line(g, `M${x} ${y + r * 0.85}L${x + r * k} ${y - r * 0.6}`, mix(color, -0.2), Math.max(1.2, r * 0.07));
};
const conch = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x - 34 * s} ${y + 22 * s}Q${x - 36 * s} ${y - 26 * s} ${x + 4 * s} ${y - 30 * s}Q${x + 38 * s} ${y - 28 * s} ${x + 34 * s} ${y + 6 * s}Q${x + 30 * s} ${y + 30 * s} ${x - 6 * s} ${y + 26 * s}Q${x - 18 * s} ${y + 34 * s} ${x - 34 * s} ${y + 22 * s}Z`, color);
  line(g, `M${x + 6 * s} ${y + 2 * s}c${-10 * s} ${-6 * s} ${-2 * s} ${-18 * s} ${10 * s} ${-12 * s}c${14 * s} ${8 * s} ${2 * s} ${30 * s} ${-18 * s} ${24 * s}c${-24 * s} ${-8 * s} ${-16 * s} ${-40 * s} ${8 * s} ${-40 * s}`, mix(color, -0.28), 3.5 * s);
};
const pearl = (g: G, x: number, y: number, r: number, color = '#f3e8ff') => {
  soft(g, circle(x, y, r), color);
  gloss(g, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.2, 0.9);
};
const crystal = (g: G, x: number, y: number, w: number, h: number, color: string) => {
  soft(g, `M${x} ${y - h}L${x + w / 2} ${y - h * 0.62}L${x + w * 0.34} ${y}H${x - w * 0.34}L${x - w / 2} ${y - h * 0.62}Z`, color);
  line(g, `M${x} ${y - h + 3}V${y - 3}`, 'rgba(255,255,255,0.65)', 2.5);
};
const cloud = (g: G, x: number, y: number, s: number, color = '#f4f9ff') =>
  soft(g, `M${x - 28 * s} ${y + 12 * s}q${-16 * s} 0 ${-14 * s} ${-14 * s}q${2 * s} ${-13 * s} ${17 * s} ${-12 * s}q${3 * s} ${-19 * s} ${22 * s} ${-18 * s}q${18 * s} ${1 * s} ${21 * s} ${16 * s}q${19 * s} ${-3 * s} ${21 * s} ${13 * s}q${1 * s} ${16 * s} ${-18 * s} ${15 * s}Z`, color);
const succulent = (g: G, x: number, y: number, s: number) => {
  for (const [dx, dy] of [[-28, -8], [28, -8], [-18, -24], [18, -24], [0, -32]] as const) leaf(g, x, y, dx * s, dy * s, dx ? '#7ed3b0' : '#9fe0c2');
  leaf(g, x, y, -11 * s, -18 * s, '#b8ecd2');
  leaf(g, x, y, 11 * s, -18 * s, '#b8ecd2');
};
const butterfly = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x} ${y}C${x - 20 * s} ${y - 34 * s} ${x - 46 * s} ${y - 16 * s} ${x - 30 * s} ${y + 2 * s}C${x - 42 * s} ${y + 22 * s} ${x - 14 * s} ${y + 30 * s} ${x} ${y + 4 * s}Z`, color);
  soft(g, `M${x} ${y}C${x + 20 * s} ${y - 34 * s} ${x + 46 * s} ${y - 16 * s} ${x + 30 * s} ${y + 2 * s}C${x + 42 * s} ${y + 22 * s} ${x + 14 * s} ${y + 30 * s} ${x} ${y + 4 * s}Z`, color);
  for (const side of [-1, 1]) gloss(g, x + side * 21 * s, y - 9 * s, 6 * s, 5 * s, 0.75);
  soft(g, rect(x - 3.5 * s, y - 14 * s, 7 * s, 32 * s, 3.5 * s), '#8a6ab0');
  line(g, `M${x} ${y - 13 * s}q${-4 * s} ${-11 * s} ${-11 * s} ${-12 * s}M${x} ${y - 13 * s}q${4 * s} ${-11 * s} ${11 * s} ${-12 * s}`, '#8a6ab0', 2);
};

export const MORE_ART: Record<string, (g: G) => void> = {
  // ---------- Quán Cà Phê Mưa ----------
  'coffee-1': (g) => {
    for (const [x, y, a] of [[36, 40, -0.6], [64, 46, 0.5], [46, 68, 0.15]] as const) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      soft(g, oval(0, 0, 14, 19), '#a5683e');
      line(g, 'M0 -15q-7 8 0 15t0 15', '#6b3d24', 3);
      g.restore();
    }
  },
  'coffee-2': (g) => {
    soft(g, 'M26 30H74L80 86Q50 96 20 86Z', '#c9975f');
    soft(g, rect(24, 18, 52, 15, 5), '#8b5e45');
    soft(g, oval(50, 62, 18, 16), '#fff3da', false);
    soft(g, oval(50, 62, 7, 11), '#a5683e');
    line(g, 'M50 52q-5 10 0 20', '#fff3da', 2);
  },
  'coffee-3': (g) => {
    steam(g, 50, 24);
    cup(g, 48, 62, 46, 28, '#fff3e0');
    soft(g, rect(28, 34, 40, 24, 4), '#c3ccd8');
    soft(g, rect(24, 56, 48, 7, 3), '#aab5c4');
    soft(g, rect(32, 26, 32, 10, 4), '#dde3ec');
    soft(g, circle(48, 23, 4.5), '#8b5e45');
  },
  'coffee-4': (g) => {
    line(g, 'M58 34L70 6', '#ff8a5c', 7);
    soft(g, 'M24 24H76L68 88Q66 94 50 94Q34 94 32 88Z', '#e4f4fb');
    soft(g, 'M28 38H72L66 87Q50 92 34 87Z', '#8b5232', false);
    soft(g, 'M28 38H72L71 50Q60 58 48 50Q38 44 29 52Z', '#e8c39a', false);
    for (const [x, y] of [[41, 62], [58, 70], [44, 78]] as const) soft(g, rect(x - 7, y - 7, 14, 14, 4), '#dff1ff');
    gloss(g, 33, 52, 3, 16, 0.55);
  },
  'coffee-5': (g) => {
    soft(g, oval(48, 80, 42, 11), '#a8d8e8');
    cup(g, 46, 36, 56, 40, '#ff9f7a');
    soft(g, oval(46, 36, 23, 6), '#c98a5a', false);
    soft(g, 'M46 42C36 36 34 31 40 31Q44 31 46 34Q48 31 52 31C58 31 56 36 46 42Z', '#fff6ea', false);
    soft(g, circle(78, 78, 9), '#e8a045');
  },
  'coffee-6': (g) => {
    soft(g, rect(8, 78, 84, 15, 6), '#c9824a');
    soft(g, 'M18 30H50L46 48H22Z', '#fff3e0');
    soft(g, rect(14, 27, 40, 7, 3), '#e8c39a');
    soft(g, 'M24 48H44Q54 62 46 78H22Q14 62 24 48Z', '#d8eef8');
    soft(g, 'M20 64H48Q48 72 46 78H22Q20 72 20 64Z', '#8b5232', false);
    line(g, 'M60 50Q52 30 66 24M80 48q14 2 12 14q-3 10-14 8', '#6fb8c8', 6);
    soft(g, 'M58 46H82L80 76Q70 82 60 76Z', '#8fd0dc');
    soft(g, oval(70, 46, 12, 4), '#d8f2f6');
  },
  // phụ: Bánh quy
  'cookie-1': (g) => {
    soft(g, circle(50, 54, 28), '#eab066');
    for (const [x, y] of [[40, 44], [60, 50], [46, 66], [63, 68]] as const) soft(g, circle(x, y, 4.5), '#6b4436', false);
  },
  'cookie-2': (g) => {
    for (const y of [70, 54, 38]) {
      soft(g, oval(50, y, 32, 14), '#eab066');
      for (const dx of [-16, 2, 18]) soft(g, circle(50 + dx, y - 2, 3.5), '#6b4436', false);
    }
  },
  'cookie-3': (g) => {
    soft(g, rect(22, 34, 56, 58, 14), '#d8f0f8');
    for (const [x, y] of [[40, 76], [60, 72], [46, 56], [62, 50]] as const) {
      soft(g, circle(x, y, 13), '#eab066');
      soft(g, circle(x - 3, y - 2, 2.5), '#6b4436', false);
      soft(g, circle(x + 5, y + 4, 2.5), '#6b4436', false);
    }
    soft(g, rect(24, 20, 52, 17, 7), '#8b5e45');
    gloss(g, 31, 58, 3.5, 16, 0.65);
  },
  'cookie-4': (g) => {
    soft(g, rect(12, 46, 76, 44, 8), '#7fb8e0');
    for (const [x, y] of [[30, 44], [50, 38], [70, 44]] as const) {
      soft(g, circle(x, y, 14), '#eab066');
      star(g, x, y, 6, '#fff3da');
    }
    soft(g, rect(10, 54, 80, 37, 8), '#8fc8ee');
    bow(g, 50, 72, 0.8, '#ff6f91');
  },
  // ---------- Quầy Bếp Đèn Lồng ----------
  'feast-1': (g) => {
    soft(g, 'M24 36Q14 66 20 84Q50 94 80 84Q86 66 76 36Z', '#f4ead2');
    soft(g, 'M28 36Q24 22 38 24Q50 30 62 22Q76 22 72 36Z', '#fdf6e4');
    for (const [x, y] of [[42, 56], [54, 52], [48, 68], [62, 66], [36, 72]] as const) soft(g, oval(x, y, 4, 6), '#ffffff');
    soft(g, rect(30, 33, 40, 8, 4), '#e0795a');
  },
  'feast-2': (g) => {
    soft(g, oval(50, 80, 40, 11), '#c9e3b0');
    for (const [x, y, c] of [[34, 62, '#fff6ea'], [66, 62, '#ffd9e2'], [50, 42, '#e2f4cf']] as const) {
      soft(g, circle(x, y, 18), c);
      gloss(g, x - 7, y - 8, 5, 3, 0.8);
    }
  },
  'feast-3': (g) => {
    steam(g, 50, 34);
    soft(g, oval(50, 70, 42, 20), '#8fd0f5');
    soft(g, oval(50, 67, 34, 14), '#e8f6ff', false);
    for (const [x, y] of [[34, 62], [56, 60], [46, 70], [68, 68]] as const) {
      soft(g, oval(x, y, 13, 9), '#f7bd5e');
      line(g, `M${x - 6} ${y - 2}l5 4M${x + 1} ${y - 3}l5 4`, '#c98a45', 2);
    }
  },
  'feast-4': (g) => {
    line(g, 'M66 30L84 8', '#c9d3e0', 7);
    bowl(g, 50, 48, 76, 40, '#ff8fa8', '#c65a6a');
    for (const [x, y, c] of [[38, 46, '#fff6ea'], [54, 50, '#63c96a'], [64, 45, '#ffd23e']] as const) soft(g, circle(x, y, 5.5), c);
    flower(g, 50, 70, 7, '#fff3c4');
  },
  'feast-5': (g) => {
    steam(g, 50, 30);
    soft(g, rect(6, 50, 16, 12, 5), '#c96a4a');
    soft(g, rect(78, 50, 16, 12, 5), '#c96a4a');
    bowl(g, 50, 46, 72, 44, '#e0795a', '#f0a24a');
    line(g, 'M28 46q8-10 16 0t16 0t14 0', '#ffe39a', 3.5);
    soft(g, circle(40, 42, 6), '#fff6ea');
    leaf(g, 60, 46, 12, -10);
    soft(g, circle(52, 48, 5), '#ff5b6e');
  },
  'feast-6': (g) => {
    soft(g, oval(50, 74, 46, 19), '#c9444f');
    soft(g, oval(50, 71, 39, 13), '#ffd98a', false);
    lantern(g, 50, 28, 0.55, '#ff5b6e');
    bowl(g, 28, 62, 28, 18, '#8fd0f5', '#f0a24a');
    bowl(g, 72, 62, 28, 18, '#9fe0c2', '#fff6ea');
    soft(g, oval(50, 76, 15, 9), '#f7bd5e');
    soft(g, circle(50, 71, 5), '#ff8fa8');
  },
  // phụ: Đèn lồng giấy
  'lamp-1': (g) => lantern(g, 50, 52, 0.95, '#ff8a5c'),
  'lamp-2': (g) => {
    lantern(g, 34, 46, 0.8, '#ff5b6e');
    lantern(g, 68, 58, 0.8, '#ffb13d');
  },
  'lamp-3': (g) => {
    line(g, 'M8 18Q50 40 92 18', '#8b5e45', 3);
    lantern(g, 22, 52, 0.62, '#8a7bff');
    lantern(g, 50, 62, 0.72, '#ff5b6e');
    lantern(g, 78, 52, 0.62, '#ffb13d');
  },
  'lamp-4': (g) => {
    lantern(g, 50, 46, 1.3, '#ff5b6e');
    star(g, 50, 46, 13);
    lantern(g, 18, 68, 0.5, '#ffb13d');
    lantern(g, 82, 68, 0.5, '#8a7bff');
  },
  // ---------- Xưởng Gốm Sứ ----------
  'clay-1': (g) => {
    soft(g, 'M14 78Q14 56 30 56Q34 34 54 40Q74 32 76 58Q90 62 86 80Q72 92 46 90Q18 92 14 78Z', '#c47a55');
    for (const [x, y] of [[36, 68], [58, 56], [66, 76]] as const) gloss(g, x, y, 6, 3.5, 0.3);
  },
  'clay-2': (g) => {
    soft(g, oval(50, 82, 40, 11), '#b9c6d8');
    soft(g, 'M30 80Q18 56 34 38Q50 22 66 38Q82 56 70 80Q50 88 30 80Z', '#d08862');
    line(g, 'M30 54q20 8 40 0M28 68q22 9 44 0', 'rgba(110,60,40,0.45)', 2.5);
  },
  'clay-3': (g) => {
    bowl(g, 50, 46, 70, 40, '#d99a70', '#a86848');
    line(g, 'M26 68q24 10 48 0', 'rgba(255,240,220,0.6)', 3);
  },
  'clay-4': (g) => {
    cup(g, 46, 34, 50, 52, '#63c9c0');
    soft(g, `M22 34q6 14 12 4q6 18 14 4q6 12 12-1q6 8 10-7Q46 26 22 34Z`, '#d8f7f2', false);
    gloss(g, 32, 62, 4, 14);
  },
  'clay-5': (g) => {
    soft(g, 'M40 16H60Q56 30 68 40Q84 56 74 78Q66 92 50 92Q34 92 26 78Q16 56 32 40Q44 30 40 16Z', '#fff3e0');
    soft(g, rect(36, 12, 28, 9, 4), '#5fa8e8');
    flower(g, 50, 60, 11, '#ff6f91');
    leaf(g, 46, 72, -16, -6);
    leaf(g, 54, 72, 16, -8);
    line(g, 'M27 74q23 10 46 0', '#5fa8e8', 4);
  },
  'clay-6': (g) => {
    soft(g, oval(50, 80, 46, 14), '#c9824a');
    line(g, 'M24 44Q6 46 14 60q6 8 16 4', '#8a7bff', 7);
    soft(g, 'M58 56Q70 50 72 34L80 38Q76 62 60 70Z', '#a795ff');
    soft(g, oval(42, 60, 24, 21), '#a795ff');
    soft(g, oval(42, 40, 15, 6), '#cfc3ff');
    star(g, 42, 30, 7);
    for (const x of [64, 84]) cup(g, x, 68, 14, 13, '#cfc3ff');
    flower(g, 42, 62, 7, '#fff3c4');
  },
  // phụ: Cọ màu
  'brush-1': (g) => brush(g, 42, 50, 0.6, '#ff6f91'),
  'brush-2': (g) => {
    brush(g, 36, 48, -0.35, '#5fa8e8');
    brush(g, 64, 48, 0.35, '#ffb13d');
  },
  'brush-3': (g) => {
    brush(g, 38, 38, -0.35, '#ff6f91');
    brush(g, 50, 34, 0, '#63c96a');
    brush(g, 62, 38, 0.35, '#8a7bff');
    soft(g, 'M28 58H72L68 90Q50 96 32 90Z', '#63d3c0');
    soft(g, oval(50, 58, 22, 6), '#a6ecdd');
  },
  'brush-4': (g) => {
    soft(g, 'M50 24C80 22 96 44 90 62C86 76 70 70 64 76C58 84 66 92 48 92C22 92 6 74 8 58C12 36 28 26 50 24Z', '#f0c98a');
    for (const [x, y, c] of [[30, 48, '#ff6f91'], [52, 40, '#ffd23e'], [72, 50, '#5fa8e8'], [28, 70, '#63c96a']] as const) soft(g, circle(x, y, 9), c);
    soft(g, circle(48, 72, 7), '#fff6e0', false);
    brush(g, 74, 30, 0.7, '#8a7bff');
  },
  // ---------- Quầy Kem Biển ----------
  'ice-1': (g) => {
    soft(g, 'M34 34L42 20H58L66 34V86Q66 92 60 92H40Q34 92 34 86Z', '#f6fbff');
    soft(g, rect(40, 10, 20, 12, 4), '#5fa8e8');
    soft(g, rect(34, 48, 32, 26, 2), '#8fd0f5', false);
    soft(g, 'M50 52q10 12 6 17q-6 7-12 0q-4-5 6-17Z', '#ffffff', false);
  },
  'ice-2': (g) => {
    soft(g, 'M30 52H70L50 94Z', '#e8a85a');
    line(g, 'M36 58l24 22M64 58L40 80', '#c98a45', 2);
    scoop(g, 50, 52, 24, '#ffd9e2');
    scoop(g, 50, 36, 16, '#ffd9e2');
    soft(g, circle(50, 17, 6), '#ff5b6e');
  },
  'ice-3': (g) => {
    scoop(g, 36, 52, 20, '#ff9fbb');
    scoop(g, 64, 52, 20, '#ffe39a');
    soft(g, 'M14 54H86Q80 78 50 78Q20 78 14 54Z', '#8fd0f5');
    soft(g, 'M42 76H58L66 92H34Z', '#6fb8e8');
    line(g, 'M58 34L68 16', '#c98a45', 5);
  },
  'ice-4': (g) => {
    scoop(g, 50, 40, 22, '#fff0c2');
    soft(g, circle(30, 46, 10), '#ff5b6e');
    soft(g, circle(70, 44, 10), '#ffb13d');
    leaf(g, 62, 30, 18, -14);
    soft(g, circle(50, 16, 7), '#8a2f55');
    soft(g, 'M18 46Q22 78 50 78Q78 78 82 46Q50 60 18 46Z', '#e4f4fb');
    soft(g, rect(45, 76, 10, 14, 3), '#cfe6f5');
    soft(g, oval(50, 91, 22, 6), '#e4f4fb');
  },
  'ice-5': (g) => {
    line(g, 'M70 52L78 14', '#c98a45', 4);
    soft(g, 'M79 14L96 22L76 30Z', '#ff6f91');
    scoop(g, 28, 56, 16, '#ff9fbb');
    scoop(g, 70, 56, 16, '#a8e3c8');
    scoop(g, 49, 50, 20, '#ffe39a');
    soft(g, 'M6 56H94Q84 86 60 86H40Q16 86 6 56Z', '#ffc56b');
    line(g, 'M16 68q34 10 68 0', '#fff3da', 4);
  },
  'ice-6': (g) => {
    soft(g, 'M16 70Q20 44 34 40Q36 20 50 12Q64 20 66 40Q80 44 84 70Z', '#eaf8ff');
    soft(g, 'M38 26Q50 8 62 26Q58 36 54 30Q50 42 45 31Q40 36 38 26Z', '#ff6f91', false);
    soft(g, 'M28 48Q34 40 40 50Q46 58 52 48Q58 40 62 50Q70 58 72 46Q80 52 82 64Q70 70 60 62Q50 72 40 62Q28 72 18 64Z', '#ffb13d', false);
    for (const [x, y, c] of [[34, 62, '#63c96a'], [52, 60, '#ff5b6e'], [68, 63, '#8a7bff']] as const) soft(g, circle(x, y, 6), c);
    bowl(g, 50, 72, 78, 24, '#5fb7e0', '#dff4fb');
    star(g, 50, 10, 7);
  },
  // phụ: Bưu thiếp
  'card-1': (g) => postcard(g, 18, 28, 64, 46, '#bfe8ff'),
  'card-2': (g) => {
    g.save();
    g.translate(50, 50);
    g.rotate(-0.22);
    postcard(g, -38, -26, 56, 40, '#ffd9bd');
    g.rotate(0.4);
    postcard(g, -20, -10, 58, 42, '#bfe8ff');
    g.restore();
  },
  'card-3': (g) => {
    postcard(g, 26, 14, 56, 40, '#ffd9bd');
    soft(g, rect(12, 34, 76, 56, 6), '#f4d7a6');
    line(g, 'M13 37L50 66L87 37', '#d9ac6c', 3);
    soft(g, circle(50, 66, 8), '#ff5b6e');
  },
  'card-4': (g) => {
    soft(g, rect(10, 30, 80, 62, 8), '#63b8c8');
    postcard(g, 18, 14, 48, 36, '#ffd9bd');
    postcard(g, 36, 24, 48, 36, '#bfe8ff');
    soft(g, rect(8, 52, 84, 40, 8), '#7fd0dc');
    scallop(g, 50, 72, 13, '#ffd9e2');
  },
  // ---------- Sạp Vỏ Ốc ----------
  'shell-1': (g) => {
    soft(g, 'M30 36Q18 58 24 82Q50 94 76 82Q82 58 70 36Z', '#dff1fb');
    soft(g, 'M27 62Q50 52 73 62Q78 76 75 81Q50 92 25 81Q22 74 27 62Z', '#ff9fbb', false);
    soft(g, 'M28 56Q50 46 72 56L73 64Q50 54 27 64Z', '#ffd23e', false);
    soft(g, 'M29 50Q50 40 71 50L72 57Q50 47 28 57Z', '#63d3c0', false);
    soft(g, rect(36, 24, 28, 14, 5), '#c9824a');
    gloss(g, 33, 66, 3, 12, 0.6);
  },
  'shell-2': (g) => scallop(g, 50, 55, 36, '#ffb8a0'),
  'shell-3': (g) => conch(g, 50, 52, 1.15, '#ffd2a8'),
  'shell-4': (g) => {
    line(g, 'M14 22Q18 78 50 80Q82 78 86 22', '#c9a25a', 3.5);
    for (const [x, y] of [[18, 44], [26, 64], [74, 64], [82, 44]] as const) pearl(g, x, y, 8);
    pearl(g, 37, 75, 8);
    pearl(g, 63, 75, 8);
    scallop(g, 50, 76, 17, '#ff9fbb');
  },
  'shell-5': (g) => {
    line(g, 'M50 6V16', '#8b5e45', 3);
    soft(g, oval(50, 20, 34, 8), '#c9824a');
    for (const [x, h] of [[24, 44], [38, 62], [62, 56], [76, 40]] as const) {
      line(g, `M${x} 22V${h + 10}`, '#9fb4c8', 2);
      pearl(g, x, 34, 4.5, '#cfefff');
      scallop(g, x, h + 14, 10, x % 4 ? '#ffd2a8' : '#c8e8ff');
    }
    line(g, 'M50 24V74', '#9fb4c8', 2);
    star(g, 50, 80, 12);
  },
  'shell-6': (g) => {
    g.fillStyle = 'rgba(120,210,240,0.35)';
    g.fill(new Path2D(circle(50, 44, 42)));
    soft(g, circle(50, 44, 33), '#7fd8ee');
    conch(g, 50, 48, 0.6, '#ffd2a8');
    pearl(g, 34, 30, 5);
    pearl(g, 66, 34, 4);
    star(g, 62, 22, 6, '#fff3a8');
    soft(g, rect(24, 74, 52, 18, 7), '#8b6ab0');
    line(g, 'M34 83h32', '#e8d8ff', 3);
  },
  // phụ: Ngọc trai
  'pearl-1': (g) => pearl(g, 50, 52, 24),
  'pearl-2': (g) => {
    pearl(g, 34, 62, 18, '#ffe4ee');
    pearl(g, 66, 62, 18, '#dff1ff');
    pearl(g, 50, 38, 19);
  },
  'pearl-3': (g) => {
    scallop(g, 50, 42, 36, '#c9a8f0');
    soft(g, 'M12 62Q50 52 88 62Q80 90 50 90Q20 90 12 62Z', '#d9bcff');
    pearl(g, 50, 62, 17);
  },
  'pearl-4': (g) => {
    soft(g, 'M14 46H86V84Q86 92 78 92H22Q14 92 14 84Z', '#e0795a');
    for (const [x, y, c] of [[28, 42, '#f3e8ff'], [44, 34, '#ffe4ee'], [60, 36, '#dff1ff'], [74, 44, '#f3e8ff'], [36, 48, '#dff1ff'], [56, 48, '#ffe4ee']] as const) pearl(g, x, y, 11, c);
    soft(g, rect(10, 52, 80, 12, 5), '#ffc83d');
    soft(g, circle(50, 72, 8), '#fff3da');
  },
  // ---------- Nhà Kính Mây ----------
  'cloud-1': (g) => {
    cloud(g, 50, 40, 0.75);
    for (const [x, y] of [[36, 68], [52, 80], [66, 66]] as const) soft(g, `M${x} ${y - 10}q9 11 5 15q-5 5-10 0q-4-4 5-15Z`, '#8fd0f5');
  },
  'cloud-2': (g) => {
    cloud(g, 50, 80, 0.95);
    crystal(g, 50, 70, 24, 52, '#b8a8ff');
    leaf(g, 40, 70, -24, -20, '#8fdcc4');
    leaf(g, 60, 70, 24, -20, '#8fdcc4');
  },
  'cloud-3': (g) => {
    succulent(g, 50, 68, 1.15);
    pot(g, 50, 68, 1.25, '#ff9f8a');
  },
  'cloud-4': (g) => {
    line(g, 'M50 8L22 56M50 8L78 56M50 8V50', '#c9a25a', 3);
    soft(g, circle(50, 10, 5), '#ffc83d');
    succulent(g, 50, 58, 0.85);
    bowl(g, 50, 58, 62, 34, '#8a9bff', '#8b5e45');
    leaf(g, 24, 62, -8, 24, '#63c96a');
    leaf(g, 76, 62, 8, 24, '#63c96a');
  },
  'cloud-5': (g) => {
    soft(g, 'M16 46Q18 12 50 10Q82 12 84 46V70H16Z', '#dcf3ff');
    line(g, 'M50 12V70M17 44H83', 'rgba(255,255,255,0.9)', 2.5);
    succulent(g, 34, 66, 0.5);
    flower(g, 56, 56, 8, '#ff9fbb');
    flower(g, 70, 62, 7, '#ffd23e');
    crystal(g, 49, 68, 12, 24, '#b8a8ff');
    soft(g, rect(10, 68, 80, 22, 8), '#c9824a');
    gloss(g, 28, 30, 5, 10, 0.7);
  },
  'cloud-6': (g) => {
    cloud(g, 50, 84, 0.9);
    soft(g, 'M42 80Q48 60 44 48H56Q52 60 58 80Z', '#b98a6a');
    for (const [x, y, r, c] of [[28, 44, 18, '#ffb8d0'], [72, 44, 18, '#b8a8ff'], [50, 30, 25, '#ffd0e0']] as const) soft(g, circle(x, y, r), c);
    for (const [x, y] of [[24, 40], [46, 22], [64, 36], [78, 48], [42, 46]] as const) star(g, x, y, 5);
    bow(g, 50, 66, 0.45, '#ff6f91');
    star(g, 50, 8, 9);
  },
  // phụ: Bướm ánh sáng
  'wing-1': (g) => butterfly(g, 50, 54, 0.75, '#8fd0f5'),
  'wing-2': (g) => {
    butterfly(g, 36, 42, 0.6, '#ff9fbb');
    butterfly(g, 64, 66, 0.6, '#b8a8ff');
  },
  'wing-3': (g) => {
    butterfly(g, 30, 34, 0.48, '#ffd23e');
    butterfly(g, 72, 40, 0.48, '#8fdcc4');
    butterfly(g, 50, 68, 0.7, '#ff9fbb');
  },
  'wing-4': (g) => {
    for (const [x, y] of [[14, 22], [86, 24], [20, 82], [82, 80]] as const) star(g, x, y, 6, '#fff3a8');
    butterfly(g, 50, 52, 1.12, '#a795ff');
    star(g, 50, 18, 8);
  },
  // ---------- Máy Sinh Đồ Tòa 2 & 3 ----------
  'gen-roaster': (g) => {
    steam(g, 66, 22);
    soft(g, rect(16, 70, 68, 22, 8), '#6b4a58');
    soft(g, circle(50, 46, 32), '#c9824a');
    soft(g, circle(50, 46, 19), '#fff3da', false);
    for (const [x, y] of [[42, 42], [57, 46], [47, 55]] as const) soft(g, oval(x, y, 6, 8), '#8b5232');
    soft(g, rect(78, 40, 16, 10, 4), '#ffc83d');
    soft(g, rect(30, 6, 24, 14, 5), '#e0795a');
  },
  'gen-cookiejar': (g) => {
    soft(g, 'M20 36Q12 60 22 84Q50 96 78 84Q88 60 80 36Z', '#ff9fbb');
    soft(g, rect(22, 24, 56, 15, 7), '#fff3da');
    soft(g, circle(50, 18, 9), '#eab066');
    soft(g, circle(50, 64, 18), '#eab066', false);
    for (const [x, y] of [[44, 58], [57, 62], [48, 72]] as const) soft(g, circle(x, y, 3.5), '#6b4436', false);
  },
  'gen-steamer': (g) => {
    steam(g, 50, 24);
    for (const y of [62, 44]) {
      soft(g, rect(16, y, 68, 24, 9), '#eab066');
      line(g, `M20 ${y + 12}h60`, '#c98a45', 2.5);
    }
    soft(g, oval(50, 44, 34, 10), '#f7d08a');
    soft(g, circle(50, 36, 6), '#c9824a');
  },
  'gen-lampdesk': (g) => {
    soft(g, rect(12, 16, 76, 10, 4), '#c9824a');
    soft(g, rect(16, 22, 8, 70, 3), '#a5744a');
    soft(g, rect(76, 22, 8, 70, 3), '#a5744a');
    lantern(g, 50, 52, 0.9, '#ff5b6e');
    lantern(g, 30, 46, 0.45, '#ffb13d');
    lantern(g, 70, 46, 0.45, '#8a7bff');
    soft(g, rect(12, 80, 76, 14, 6), '#e0a45c');
  },
  'gen-wheel': (g) => {
    soft(g, 'M24 68H76L84 92H16Z', '#8d8fb0');
    soft(g, oval(50, 66, 36, 10), '#c3ccd8');
    soft(g, 'M38 64Q28 46 40 34Q44 26 40 20H60Q56 26 60 34Q72 46 62 64Q50 70 38 64Z', '#d08862');
    line(g, 'M34 46q16 6 32 0', 'rgba(255,240,220,0.6)', 2.5);
    soft(g, oval(50, 21, 10, 3.5), '#a86848');
  },
  'gen-paintbox': (g) => {
    brush(g, 34, 34, -0.3, '#ff6f91');
    brush(g, 66, 34, 0.3, '#5fa8e8');
    soft(g, rect(12, 46, 76, 44, 10), '#8a7bff');
    soft(g, rect(18, 52, 64, 22, 5), '#fff6e0', false);
    for (const [x, c] of [[29, '#ff6f91'], [43, '#ffd23e'], [57, '#63c96a'], [71, '#5fa8e8']] as const) soft(g, circle(x, 63, 6), c);
  },
  'gen-icecart': (g) => {
    for (let i = 0; i < 5; i++) soft(g, `M${16 + i * 13.6} 8h13.6v18q-6.8 9-13.6 0Z`, i % 2 ? '#fffaf0' : '#ff6f91');
    line(g, 'M22 30V52M78 30V52', '#c3ccd8', 4);
    soft(g, rect(14, 48, 72, 32, 8), '#8fd0f5');
    scoop(g, 38, 50, 11, '#ffd9e2');
    scoop(g, 62, 50, 11, '#ffe39a');
    soft(g, circle(30, 84, 10), '#6b4a58');
    soft(g, circle(70, 84, 10), '#6b4a58');
  },
  'gen-postbox': (g) => {
    soft(g, rect(44, 70, 12, 24, 4), '#8b5e45');
    soft(g, 'M22 40Q22 12 50 12Q78 12 78 40V72Q78 76 74 76H26Q22 76 22 72Z', '#4fbfd0');
    soft(g, rect(32, 36, 36, 8, 4), '#35616e', false);
    postcard(g, 34, 46, 32, 22, '#ffd9bd');
    soft(g, rect(76, 30, 6, 22, 2), '#c9824a');
    soft(g, 'M82 30h12l-4 6 4 6H82Z', '#ff5b6e');
  },
  'gen-tidepail': (g) => {
    line(g, 'M22 44Q50 2 78 44', '#c3ccd8', 5);
    scallop(g, 38, 38, 15, '#ffb8a0');
    conch(g, 64, 38, 0.42, '#ffd2a8');
    soft(g, 'M18 44H82L74 90Q50 96 26 90Z', '#ffd23e');
    soft(g, rect(15, 40, 70, 10, 5), '#ffe39a');
    scallop(g, 50, 70, 13, '#ff9fbb');
  },
  'gen-oyster': (g) => {
    scallop(g, 50, 42, 38, '#8fb4e8');
    soft(g, 'M10 64Q50 54 90 64Q82 94 50 94Q18 94 10 64Z', '#a8c8f4');
    soft(g, oval(50, 66, 30, 8), '#e8f2ff', false);
    pearl(g, 50, 62, 14);
  },
  'gen-cloudpot': (g) => {
    cloud(g, 50, 32, 0.85);
    for (const [x, y] of [[34, 50], [50, 56], [66, 50]] as const) line(g, `M${x} ${y}l-3 8`, '#5fb7e0', 4);
    leaf(g, 46, 72, -18, -12);
    leaf(g, 54, 72, 18, -12);
    pot(g, 50, 72, 1.3, '#63d3c0');
  },
  'gen-cocoon': (g) => {
    soft(g, rect(44, 76, 12, 14, 3), '#8b5e45');
    soft(g, 'M22 76V44Q22 14 50 14Q78 14 78 44V76Z', '#e8dcff');
    line(g, 'M50 16V76M34 22V76M66 22V76M23 48H77', 'rgba(150,120,200,0.55)', 2);
    butterfly(g, 50, 46, 0.55, '#ff9fbb');
    soft(g, circle(50, 10, 5), '#ffc83d');
    soft(g, rect(16, 74, 68, 9, 4), '#a795ff');
    soft(g, oval(50, 91, 26, 6), '#a5744a');
  },
};
