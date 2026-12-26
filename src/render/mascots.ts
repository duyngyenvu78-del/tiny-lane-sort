// 6 mascot nguyên bản, 4 biểu cảm.
import type { MascotId, Mood } from '../game/types';
import { drawShapes, INK, type Shape } from './spriteAtlas';

const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

interface Design {
  back: Shape[];
  front: Shape[];
  eyeY: number;
}

const DESIGNS: Record<MascotId, Design> = {
  // Cáo Mây: cáo lông trắng mây, tai đất nung, đội cụm mây
  fox: {
    back: [['#d9734a', 'M16 46L18 8L44 28Z'], ['#d9734a', 'M84 46L82 8L56 28Z'], ['#fff3dc', 'M12 52Q16 26 50 26Q84 26 88 52L96 68L76 70Q66 88 50 90Q34 88 24 70L4 68Z']],
    front: [['#e8915f', 'M24 44Q34 30 50 42Q66 30 76 44Q64 46 60 56L50 48L40 56Q36 46 24 44Z'], ['#dceaf0', 'M32 24Q28 12 42 14Q50 2 60 14Q74 12 68 26Q50 32 32 24Z'], [INK, c(50, 68, 4.5)]],
    eyeY: 57,
  },
  // Mèo Bột: mèo kem đội mũ bếp, má dính bột
  cat: {
    back: [['#f1d29a', 'M16 52L16 14L44 32Z'], ['#f1d29a', 'M84 52L84 14L56 32Z'], ['#f6dfae', c(50, 58, 34)]],
    front: [['#fffdf6', 'M32 36V24Q20 20 28 10Q36 4 42 10Q50 0 60 9Q74 6 74 18Q74 24 68 24V36Z'], [INK, 'M46 68l4 4l4-4Z'], [INK, 'M20 64l14 3 M20 74l14-2 M80 64l-14 3 M80 74l-14-2', 2], ['#fffdf6', c(70, 74, 5)]],
    eyeY: 58,
  },
  // Thỏ Nắng: thỏ vàng nắng, có vầng nắng trên đầu
  bunny: {
    back: [['#f7cf6b', 'M28 44Q12 4 30 4Q46 6 44 40Z'], ['#f7cf6b', 'M72 44Q88 4 70 4Q54 6 56 40Z'], ['#d9734a', 'M30 36Q22 14 30 12Q38 14 38 34Z'], ['#d9734a', 'M70 36Q78 14 70 12Q62 14 62 34Z'], ['#fbdc86', c(50, 62, 32)]],
    front: [['#f2a13a', c(50, 37, 8)], ['#f2a13a', 'M50 22v4 M36 37h4 M60 37h4 M40 27l3 3 M60 27l-3 3', 3], [INK, c(50, 68, 3.5)], ['#fffdf6', 'M45 76h10v8H45Z']],
    eyeY: 59,
  },
  // Gấu Trà: gấu nâu đội lá trà, mõm kem
  bear: {
    back: [['#a86f43', c(22, 30, 15)], ['#a86f43', c(78, 30, 15)], ['#e8b98a', c(22, 30, 7)], ['#e8b98a', c(78, 30, 7)], ['#b97f50', c(50, 56, 36)]],
    front: [['#f3dcb6', c(50, 70, 17)], [INK, c(50, 63, 5)], ['#6f9c74', 'M50 24Q34 2 18 14Q28 32 50 24Q56 4 74 8Q72 28 50 24Z'], [INK, 'M50 24Q40 16 28 16', 2]],
    eyeY: 50,
  },
  // Cú Sách: cú tím xám đeo kính tròn
  owl: {
    back: [['#8a6a9c', 'M14 18L34 26Q50 20 66 26L86 18L84 46Q90 88 50 92Q10 88 16 46Z']],
    front: [['#f3e4c4', 'M28 66Q50 56 72 66Q70 88 50 88Q30 88 28 66Z'], ['#fbf4e4', c(34, 46, 15)], ['#fbf4e4', c(66, 46, 15)], ['#f2b949', 'M43 58h14L50 70Z'], ['#593822', 'M49 44h2', 4], ['#8a6a9c', 'M40 74l5 5l5-5l5 5l5-5', 2.5]],
    eyeY: 46,
  },
  // Vịt Sương: vịt xanh sương đội mũ mưa
  duck: {
    back: [['#cfe4de', c(50, 58, 34)]],
    front: [['#4f9a94', 'M16 40Q20 10 50 10Q80 10 84 40L94 46Q50 30 6 46Z'], ['#f2b949', 'M32 68Q50 58 68 68Q64 82 50 82Q36 82 32 68Z'], [INK, 'M34 70Q50 76 66 70', 2.2], ['#86b6c9', 'M84 56q8 11 0 14q-8-3 0-14Z']],
    eyeY: 54,
  },
};

export function drawMascot(ctx: CanvasRenderingContext2D, id: MascotId, mood: Mood, x: number, y: number, size: number) {
  const d = DESIGNS[id];
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.translate(5, 5);
  ctx.scale(0.9, 0.9);
  drawShapes(ctx, d.back);
  drawShapes(ctx, d.front, false);
  const face: Shape[] = [];
  const ey = d.eyeY;
  for (const ex of [34, 66]) {
    if (mood === 'happy' || mood === 'cheer') face.push([INK, `M${ex - 7} ${ey + 2}q7 -10 14 0`, 4]);
    else face.push([INK, c(ex, ey, mood === 'impatient' ? 3.5 : 4.5)]);
    face.push(['rgba(217,90,70,0.45)', c(ex < 50 ? 24 : 76, ey + 12, 6)]);
  }
  if (mood === 'impatient') {
    face.push([INK, `M26 ${ey - 12}l14 5 M74 ${ey - 12}l-14 5`, 3.5], ['#86b6c9', `M86 ${ey - 24}q9 12 0 16q-9 -4 0 -16Z`]);
  }
  if (mood === 'cheer') face.push(['#f2b949', 'M8 14l4 9l9 3l-9 4l-4 9l-3-9l-9-4l9-3Z M92 10l3 7l7 2l-7 3l-3 7l-3-7l-7-3l7-2Z']);
  drawShapes(ctx, face, false);
  if (mood === 'cheer' || mood === 'happy') {
    if (id !== 'duck' && id !== 'owl') drawShapes(ctx, [['#c2503f', 'M43 76q7 12 14 0Z']], false);
  }
  ctx.restore();
}

const urls = new Map<string, string>();

export function mascotUrl(id: MascotId, mood: Mood): string {
  const key = `${id}-${mood}`;
  let u = urls.get(key);
  if (!u) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    drawMascot(cv.getContext('2d')!, id, mood, 64, 64, 128);
    u = cv.toDataURL();
    urls.set(key, u);
  }
  return u;
}
