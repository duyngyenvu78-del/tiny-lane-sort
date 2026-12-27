// Bộ cọ vẽ chung cho hình món và Máy Sinh Đồ: khối sáng–tối mềm, không viền mực.
import { mix } from './cel';

export type G = CanvasRenderingContext2D;
export const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
export const rect = (x: number, y: number, w: number, h: number, k = 6) =>
  `M${x + k} ${y}h${w - 2 * k}q${k} 0 ${k} ${k}v${h - 2 * k}q0 ${k} ${-k} ${k}h${2 * k - w}q${-k} 0 ${-k} ${-k}v${2 * k - h}q0 ${-k} ${k} ${-k}Z`;

/** khối mềm: sáng từ trên-trái, tối dần xuống dưới, mép cùng tông (không viền nâu) */
export function soft(g: G, d: string, color: string, edge = true) {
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
export function line(g: G, d: string, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(new Path2D(d));
}
export const gloss = (g: G, x: number, y: number, rx: number, ry: number, a = 0.6) => {
  g.fillStyle = `rgba(255,255,255,${a})`;
  g.fill(new Path2D(oval(x, y, rx, ry)));
};
export const steam = (g: G, x: number, y: number) => {
  line(g, `M${x - 8} ${y}q-6-7 0-13t0-11`, 'rgba(150,170,190,0.55)', 3.5);
  line(g, `M${x + 8} ${y}q-6-7 0-13t0-11`, 'rgba(150,170,190,0.4)', 3.5);
};
export const flower = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - r} ${y - r}Q${x - r * 0.4} ${y - r * 0.2} ${x} ${y - r * 1.25}Q${x + r * 0.4} ${y - r * 0.2} ${x + r} ${y - r}Q${x + r * 1.15} ${y + r} ${x} ${y + r}Q${x - r * 1.15} ${y + r} ${x - r} ${y - r}Z`, color);
};
export const leaf = (g: G, x: number, y: number, dx: number, dy: number, color = '#63c96a') =>
  soft(g, `M${x} ${y}Q${x + dx * 0.2 - dy * 0.45} ${y + dy * 0.2 + dx * 0.45} ${x + dx} ${y + dy}Q${x + dx * 0.8 + dy * 0.45} ${y + dy * 0.8 - dx * 0.45} ${x} ${y}Z`, color);
export const candyWrap = (g: G, x: number, y: number, r: number, color: string) => {
  soft(g, `M${x - r} ${y}l${-r * 0.8} ${-r * 0.7}v${r * 1.4}Z M${x + r} ${y}l${r * 0.8} ${-r * 0.7}v${r * 1.4}Z`, mix(color, 0.25));
  soft(g, circle(x, y, r), color);
  line(g, `M${x - r * 0.5} ${y + r * 0.6}Q${x} ${y} ${x + r * 0.5} ${y - r * 0.6}`, 'rgba(255,255,255,0.75)', r * 0.25);
};
export const bow = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x} ${y}C${x - 30 * s} ${y - 26 * s} ${x - 40 * s} ${y + 14 * s} ${x} ${y}Z`, color);
  soft(g, `M${x} ${y}C${x + 30 * s} ${y - 26 * s} ${x + 40 * s} ${y + 14 * s} ${x} ${y}Z`, color);
  soft(g, circle(x, y, 7 * s), mix(color, -0.1));
};
export const gift = (g: G, x: number, y: number, w: number, h: number, box: string, band: string) => {
  soft(g, rect(x, y, w, h, 5), box);
  soft(g, rect(x - 3, y - 8, w + 6, 12, 4), mix(box, 0.12));
  soft(g, rect(x + w / 2 - 5, y - 8, 10, h + 8, 2), band, false);
  bow(g, x + w / 2, y - 10, w / 110, band);
};
export const book = (g: G, x: number, y: number, w: number, h: number, color: string) => {
  soft(g, rect(x, y, w, h, 3), color);
  soft(g, rect(x + 7, y + 3, w - 10, h - 6, 1), '#fdf6e4', false);
  line(g, `M${x + 12} ${y + h / 2}H${x + w - 8}`, '#d9c9a6', 1.5);
};
export const pot = (g: G, x: number, y: number, s: number, color: string) => {
  soft(g, `M${x - 14 * s} ${y}H${x + 14 * s}L${x + 10 * s} ${y + 22 * s}Q${x} ${y + 26 * s} ${x - 10 * s} ${y + 22 * s}Z`, color);
  soft(g, rect(x - 17 * s, y - 6 * s, 34 * s, 9 * s, 3 * s), mix(color, 0.15));
};
