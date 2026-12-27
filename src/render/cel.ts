// Nét vẽ dùng chung cho mascot và phụ kiện.
export const INK = '#492818';
/** viền mảnh, ấm và trong cho khối 2.5D (mực đậm chỉ còn ở mắt, miệng) */
export const OUTLINE = 'rgba(128,72,40,0.45)';

/** pha màu hex về trắng ấm (k > 0) hoặc về bóng ấm ngả tím (k < 0) */
export function mix(hex: string, k: number): string {
  if (hex[0] !== '#' || hex.length !== 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  const to = k > 0 ? [255, 250, 236] : [78, 30, 44];
  const t = Math.abs(k);
  const v = [n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, '0'));
  return `#${v.join('')}`;
}

/** tô 2 tông cho mascot: nửa đậm lộ ra ở mép dưới-phải */
export function celFill(ctx: CanvasRenderingContext2D, path: Path2D, color: string, depth = 6) {
  ctx.fillStyle = mix(color, -0.2);
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.translate(-depth * 0.8, -depth);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}
