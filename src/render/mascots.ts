// 6 mascot chibi nguyên bản: đầu tròn to, mắt long lanh biết chớp, tai/đuôi nhún theo sin(t).
import type { AccessoryId } from '../game/shopCatalog';
import type { MascotId, Mood } from '../game/types';
import { drawAccessory, drawAccessoryBack, replacesTop } from './accessories';
import { celFill, INK, OUTLINE } from './cel';

const TAU = Math.PI * 2;

function oval(x: number, y: number, rx: number, ry: number, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  return p;
}

function part(g: CanvasRenderingContext2D, path: Path2D, color: string, depth = 5, line = 3.4) {
  celFill(g, path, color, depth);
  g.strokeStyle = OUTLINE;
  g.lineWidth = line * 0.6;
  g.stroke(path);
}

function flat(g: CanvasRenderingContext2D, path: Path2D, color: string) {
  g.fillStyle = color;
  g.fill(path);
}

function line(g: CanvasRenderingContext2D, d: string, width = 3, color = INK) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(new Path2D(d));
}

/** xoay quanh gốc tai/đuôi */
function around(g: CanvasRenderingContext2D, x: number, y: number, a: number, draw: () => void) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.translate(-x, -y);
  draw();
  g.restore();
}

interface Look {
  head: string;
  paw: string;
  behind(g: CanvasRenderingContext2D, sway: number): void;
  face?(g: CanvasRenderingContext2D): void;
  top?(g: CanvasRenderingContext2D, sway: number): void;
  beak?: boolean;
}

const LOOKS: Record<MascotId, Look> = {
  // Cáo Mây
  fox: {
    head: '#fff4e2',
    paw: '#ff8a3c',
    behind(g, sway) {
      around(g, 76, 82, sway * 2, () => part(g, new Path2D('M70 82Q98 86 96 60Q106 68 100 86Q90 100 70 92Z'), '#ff8a3c'));
      for (const s of [-1, 1]) {
        around(g, 50 + s * 24, 34, s * sway, () => {
          part(g, new Path2D(`M${50 + s * 36} 46Q${50 + s * 40} 10 ${50 + s * 32} 6Q${50 + s * 18} 12 ${50 + s * 8} 30Z`), '#ff8a3c');
          flat(g, new Path2D(`M${50 + s * 30} 34L${50 + s * 30} 16L${50 + s * 18} 28Z`), '#ffd0b0');
        });
      }
    },
    face(g) {
      flat(g, new Path2D('M19 46Q28 24 50 40Q72 24 81 46Q68 42 60 56Q50 46 40 56Q32 42 19 46Z'), '#ff9d52');
    },
    top(g, sway) {
      around(g, 50, 26, sway * 0.6, () => part(g, new Path2D('M34 28Q28 16 41 16Q45 4 57 12Q70 8 68 21Q76 30 62 31Q50 35 34 28Z'), '#d6f2ff', 4, 3));
    },
  },
  // Mèo Bột
  cat: {
    head: '#ffe0a3',
    paw: '#ffd07a',
    behind(g, sway) {
      around(g, 74, 84, sway * 2.4, () => {
        line(g, 'M70 86Q98 92 94 64', 14);
        line(g, 'M70 86Q98 92 94 64', 8, '#ffd07a');
      });
      for (const s of [-1, 1]) {
        around(g, 50 + s * 24, 36, s * sway, () => {
          part(g, new Path2D(`M${50 + s * 36} 48L${50 + s * 33} 14Q${50 + s * 29} 9 ${50 + s * 22} 16L${50 + s * 7} 30Z`), '#ffd07a');
          flat(g, new Path2D(`M${50 + s * 31} 36L${50 + s * 30} 19L${50 + s * 18} 29Z`), '#ffab9c');
        });
      }
    },
    face(g) {
      line(g, 'M10 58l13 2 M10 68l13-2 M90 58l-13 2 M90 68l-13-2', 2.4);
      flat(g, oval(72, 71, 5, 3.5, 0.4), '#fff');
    },
    top(g, sway) {
      around(g, 50, 30, sway * 0.7, () => part(g, new Path2D('M36 30V21Q24 18 31 9Q38 2 44 8Q50-2 59 7Q72 3 73 13Q74 20 64 21V30Q50 35 36 30Z'), '#ffffff', 4, 3));
    },
  },
  // Thỏ Nắng
  bunny: {
    head: '#ffe066',
    paw: '#ffd43d',
    behind(g, sway) {
      for (const s of [-1, 1]) {
        around(g, 50 + s * 16, 36, s * (0.12 + sway * 1.8), () => {
          part(g, oval(50 + s * 18, 20, 10.5, 24, s * 0.12), '#ffd43d');
          flat(g, oval(50 + s * 18, 20, 4.8, 16, s * 0.12), '#ff9d8a');
        });
      }
    },
    top(g) {
      line(g, 'M50 24v-5 M39 27l-4-3 M61 27l4-3', 3, '#ff7a2f');
      part(g, oval(50, 34, 7, 7), '#ffa02e', 3, 2.4);
    },
  },
  // Gấu Trà
  bear: {
    head: '#e09a5c',
    paw: '#c98248',
    behind(g, sway) {
      for (const s of [-1, 1]) {
        around(g, 50 + s * 22, 36, s * sway, () => {
          part(g, oval(50 + s * 27, 30, 14, 14), '#c98248');
          flat(g, oval(50 + s * 27, 30, 7, 7), '#ffcfa3');
        });
      }
    },
    face(g) {
      flat(g, oval(50, 71, 17, 13), '#fff0d6');
    },
    top(g, sway) {
      around(g, 50, 28, sway * 2, () => {
        part(g, new Path2D('M50 27Q34 6 20 15Q28 33 50 27Z'), '#44c767', 4, 3);
        part(g, new Path2D('M50 27Q58 4 76 9Q74 30 50 27Z'), '#8ede4e', 4, 3);
      });
    },
  },
  // Cú Sách
  owl: {
    head: '#9b7bff',
    paw: '#ffc83d',
    beak: true,
    behind(g, sway) {
      for (const s of [-1, 1]) {
        around(g, 50 + s * 26, 34, s * sway, () => part(g, new Path2D(`M${50 + s * 36} 46L${50 + s * 36} 12Q${50 + s * 22} 20 ${50 + s * 10} 28Z`), '#7b5fe6'));
        around(g, 50 + s * 34, 62, -s * sway * 2, () => part(g, oval(50 + s * 38, 72, 9, 17, -s * 0.35), '#7b5fe6'));
      }
    },
    face(g) {
      flat(g, oval(33, 55, 15, 16), '#fff6e0');
      flat(g, oval(67, 55, 15, 16), '#fff6e0');
    },
    top(g) {
      g.strokeStyle = INK;
      g.lineWidth = 2.6;
      g.stroke(oval(33, 55, 14, 14));
      g.stroke(oval(67, 55, 14, 14));
      line(g, 'M47 52q3-3 6 0', 2.6);
    },
  },
  // Vịt Sương
  duck: {
    head: '#c6f3e6',
    paw: '#ffc83d',
    beak: true,
    behind(g, sway) {
      for (const s of [-1, 1]) around(g, 50 + s * 32, 66, -s * sway * 2.5, () => part(g, oval(50 + s * 38, 72, 9, 15, -s * 0.5), '#9fe3d2'));
    },
    top(g, sway) {
      around(g, 50, 36, sway * 0.6, () => {
        part(g, new Path2D('M19 39Q20 7 50 7Q80 7 81 39L95 45Q50 27 5 45Z'), '#22c3b6', 5, 3.2);
        flat(g, oval(34, 18, 7, 3.5, -0.6), 'rgba(255,255,255,0.7)');
      });
    },
  },
};

/** time = 0: hình tĩnh (mắt mở) */
export function drawMascot(g: CanvasRenderingContext2D, id: MascotId, mood: Mood, x: number, y: number, size: number, time = 0, accessory: AccessoryId | null = null) {
  const look = LOOKS[id];
  const phase = id.charCodeAt(0) * 137 + id.charCodeAt(1) * 53;
  const sway = time ? Math.sin(time / (mood === 'cheer' ? 110 : 380) + phase) * (mood === 'cheer' ? 0.14 : 0.06) : 0;
  const blink = time > 0 && (time + phase) % 3400 < 130;
  const joy = mood === 'happy' || mood === 'cheer';
  const ready = mood === 'ready';
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 100, size / 100);
  g.translate(50, 52);
  g.scale(0.9, 0.9);
  g.translate(-50, -52);
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // mép sticker trắng quanh đầu
  g.strokeStyle = '#fff';
  g.lineWidth = 11;
  g.stroke(oval(50, 58, 39, 34));
  look.behind(g, sway);
  if (accessory) drawAccessoryBack(g, accessory, time);
  const head = oval(50, 58, 39, 34);
  part(g, head, look.head, 7, 3.8);
  look.face?.(g);
  flat(g, oval(31, 37, 9, 5, -0.6), 'rgba(255,255,255,0.65)');

  const eyeY = 55;
  const puff = mood === 'impatient' ? 1.45 : 1;
  for (const s of [-1, 1]) {
    const ex = 50 + s * 17;
    flat(g, oval(50 + s * 27, 68, 7.5 * puff, 4.8 * puff), 'rgba(255,105,120,0.6)');
    if (ready) {
      // đủ món: mắt to long lanh
      flat(g, oval(ex, eyeY, 8.4, 9.8), INK);
      flat(g, new Path2D(`M${ex - 2} ${eyeY - 9}q1 6 6 6q-5 1-6 6q-1-5-6-6q5 0 6-6Z`), '#fff');
      flat(g, oval(ex + 3, eyeY + 4, 2.2, 2.2), '#fff');
    } else if (joy) line(g, `M${ex - 7} ${eyeY + 3}q7-11 14 0`, 4.2);
    else if (blink) line(g, `M${ex - 6} ${eyeY}q6 4 12 0`, 3.4);
    else {
      flat(g, oval(ex, eyeY, 6.4, 7.8), INK);
      flat(g, oval(ex - 2, eyeY - 3, 2.8, 2.8), '#fff');
      flat(g, oval(ex + 2.4, eyeY + 3.2, 1.3, 1.3), '#fff');
    }
  }
  if (mood === 'impatient') line(g, 'M24 42l14 4 M76 42l-14 4', 3.4);

  if (look.beak) {
    if (mood === 'cheer') {
      part(g, new Path2D('M36 68Q50 92 64 68Z'), '#ff7a2f', 3, 2.8);
      part(g, new Path2D('M36 68Q50 56 64 68Q50 74 36 68Z'), '#ffc83d', 3, 2.8);
    } else {
      part(g, new Path2D('M37 68Q50 58 63 68Q58 79 50 79Q42 79 37 68Z'), '#ffc83d', 4, 2.8);
      line(g, 'M39 69Q50 73 61 69', 2);
    }
  } else {
    flat(g, oval(50, 65, 3.6, 2.7), INK);
    if (mood === 'cheer') {
      part(g, new Path2D('M39 70Q50 72 61 70Q60 86 50 86Q40 86 39 70Z'), '#8c2f2f', 0, 2.8);
      flat(g, oval(50, 81, 6, 3.6), '#ff8a94');
    } else if (mood === 'happy' || ready) {
      part(g, new Path2D('M42 70Q50 72 58 70Q56 80 50 80Q44 80 42 70Z'), '#ff5b6e', 0, 2.6);
    } else if (mood === 'impatient') line(g, 'M43 74q3.5-4 7 0t7 0', 2.8);
    else line(g, 'M41 69q4.5 6.5 9 0q4.5 6.5 9 0', 2.8);
  }
  if (!accessory || !replacesTop(accessory)) look.top?.(g, sway);
  if (accessory) drawAccessory(g, accessory, time);

  // hai bàn tay tròn
  for (const s of [-1, 1]) {
    const lift = mood === 'cheer' ? 14 + Math.sin(time / 90 + s) * 3 : 0;
    part(g, oval(50 + s * (mood === 'cheer' ? 39 : 22), 90 - lift, 9, 7.5), look.paw, 3, 3);
  }
  if (mood === 'impatient') part(g, new Path2D('M87 24q10 13 0 17q-10-4 0-17Z'), '#6fd4f7', 3, 2.4);
  if (mood === 'cheer') {
    part(g, new Path2D('M9 16l4 8l9 3l-9 4l-4 9l-3-9l-9-4l9-3Z'), '#ffc83d', 0, 2.2);
    part(g, new Path2D('M92 6l3 7l7 2l-7 3l-3 7l-3-7l-7-3l7-2Z'), '#ffc83d', 0, 2.2);
  }
  g.restore();
}

const urls = new Map<string, string>();

export function mascotUrl(id: MascotId, mood: Mood): string {
  const key = `${id}-${mood}`;
  let u = urls.get(key);
  if (!u) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    drawMascot(cv.getContext('2d')!, id, mood, 80, 80, 160);
    u = cv.toDataURL();
    urls.set(key, u);
  }
  return u;
}
