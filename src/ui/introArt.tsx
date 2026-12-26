// Ba minh hoạ sống cho IntroScreen, tái dùng roomThemes, mascot và sprite.
import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { drawMotes, drawRoomMood, drawRoomStatic } from '../render/roomThemes';
import { drawShapes, INK, sprite } from '../render/spriteAtlas';

type Draw = (g: CanvasRenderingContext2D, vw: number, vh: number, time: number) => void;

/** Canvas co giãn theo khung 360×300; chỉ chạy rAF khi thẻ đang hiện. */
function Art({ active, still, draw }: { active: boolean; still: number; draw: Draw }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const moving = active && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const start = performance.now();
    const paint = (time: number) => {
      const dpr = dprCap();
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const s = Math.min(w / 360, h / 300);
      g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
      latest.current(g, w / s, h / s, time);
    };
    const frame = (now: number) => {
      paint(now - start);
      raf = requestAnimationFrame(frame);
    };
    if (moving) raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(() => !moving && paint(still));
    ro.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active, still]);

  return (
    <div className="intro-art">
      <canvas ref={ref} />
    </div>
  );
}

/** Thẻ 1: ba lát không khí ánh sáng của ba tòa tiệm. */
export function BuildingsArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const strip = vw / 3;
    const slant = 14;
    (['bakery', 'drinkbar', 'keepsake'] as const).forEach((theme, i) => {
      g.save();
      g.beginPath();
      g.moveTo(i * strip + (i ? slant : 0), 0);
      g.lineTo((i + 1) * strip + (i < 2 ? slant : 0), 0);
      g.lineTo((i + 1) * strip - (i < 2 ? slant : 0), vh);
      g.lineTo(i * strip - (i ? slant : 0), vh);
      g.closePath();
      g.clip();
      g.save();
      const k = Math.max(0.72, vh / 420);
      g.translate(i * strip + strip / 2 - 180 * k, vh * 0.58 - 160 * k);
      g.scale(k, k);
      drawRoomStatic(g, theme);
      drawRoomMood(g, theme, 0.85, time);
      drawMotes(g, theme, time, 10);
      g.restore();
      const bob = Math.abs(Math.sin(time / 420 + i * 1.3)) * 14;
      const size = Math.min(100, strip * 0.84);
      g.fillStyle = 'rgba(60,35,20,0.25)';
      g.beginPath();
      g.ellipse(i * strip + strip / 2, vh * 0.76 + size * 0.46, size * 0.34, 7, 0, 0, Math.PI * 2);
      g.fill();
      const who = (['fox', 'cat', 'bunny'] as const)[i];
      drawMascot(g, who, bob > 9 ? 'cheer' : 'happy', i * strip + strip / 2, vh * 0.76 - bob, size);
      g.restore();
    });
    g.strokeStyle = '#fff8ea';
    g.lineWidth = 5;
    for (const i of [1, 2]) {
      g.beginPath();
      g.moveTo(i * strip + slant, 0);
      g.lineTo(i * strip - slant, vh);
      g.stroke();
    }
  };
  return <Art active={active} still={0} draw={draw} />;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)));
const LOOP = 3800;

/** Thẻ 2: chạm → ngăn kéo mở → món bay lên khay → 5/6 thành 6/6 → Nice! */
export function DrawerArt({ active }: { active: boolean }) {
  const { t } = useI18n();
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % LOOP) / LOOP;
    const cx = vw / 2;
    const top = (vh - 300) / 2;
    const open = span(p, 0.2, 0.36);
    const fly = span(p, 0.44, 0.66);
    const full = p >= 0.66;

    g.save();
    g.translate(cx - 180, vh - 320);
    drawRoomStatic(g, 'attic');
    g.restore();
    g.fillStyle = 'rgba(251,244,228,0.35)';
    g.fillRect(0, 0, vw, vh);

    const box = (x: number, y: number, w: number, h: number, fill: string) => {
      g.fillStyle = fill;
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect ? g.roundRect(x, y, w, h, 12) : g.rect(x, y, w, h);
      g.fill();
      g.stroke();
    };
    const text = (s: string, x: number, y: number, size: number, color: string) => {
      g.fillStyle = color;
      g.font = `900 ${size}px Nunito, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s, x, y);
    };

    // khay mascot
    box(cx - 90, top + 16, 180, 92, full ? '#d6ebc8' : '#fffaf0');
    drawMascot(g, 'bear', full ? 'cheer' : 'idle', cx - 40, top + 62, 82);
    g.drawImage(sprite('bakery-0'), cx + 12, top + 34, 58, 58);
    box(cx + 56, top + 4, 54, 28, full ? '#6f9c74' : '#d9734a');
    text(full ? '6/6' : '5/6', cx + 83, top + 19, 16, '#fff8ea');

    // tủ ngăn kéo
    box(cx - 82, top + 180, 164, 104, '#a86f43');
    box(cx - 68, top + 192, 136, 80, '#5d3a22');
    const item = { x: cx, y: top + 222 };
    if (fly <= 0 && open > 0.3) g.drawImage(sprite('bakery-2'), item.x - 34, item.y - 36 - open * 8, 68, 68);
    const slide = open * 34;
    box(cx - 70, top + 192 + slide, 140, 80 - slide * 0.55, '#c98f5c');
    box(cx - 20, top + 222 + slide * 0.8, 40, 13, '#f2b949');

    if (fly > 0 && fly < 1) {
      const to = { x: cx + 41, y: top + 63 };
      const mid = { x: cx + 110, y: top + 90 };
      const q = 1 - fly;
      const x = q * q * item.x + 2 * q * fly * mid.x + fly * fly * to.x;
      const y = q * q * item.y + 2 * q * fly * mid.y + fly * fly * to.y;
      const size = 68 - fly * 18;
      g.drawImage(sprite('bakery-2'), x - size / 2, y - size / 2, size, size);
    }

    // bàn tay
    if (p < 0.36) {
      const come = span(p, 0, 0.16);
      const press = p > 0.16 && p < 0.24 ? 1 : 0;
      g.save();
      g.translate(cx + 6 + (1 - come) * 70, top + 228 + slide + (1 - come) * 50 + press * 4);
      if (press) {
        g.strokeStyle = '#fff8ea';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(0, 0, 24, 0, Math.PI * 2);
        g.stroke();
      }
      drawShapes(g, [['#f6d3a8', 'M0 2q6-6 10 2l8 16q6-6 10 1q8-3 10 5q8-1 8 8l-3 18q-4 12-18 12H14Q4 60-4 44l-6-12q2-9 12-2l4 6L-1 8q-2-3 1-6Z']], false);
      g.restore();
    }

    if (full) {
      const a = clamp((p - 0.66) / 0.3);
      const pop = Math.min(1, a * 4);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const r = 30 + a * 90;
        g.fillStyle = ['#f2b949', '#d9734a', '#6f9c74', '#fff8ea'][i % 4];
        g.globalAlpha = 1 - a;
        g.fillRect(cx + Math.cos(ang) * r * 1.3 - 4, top + 70 + Math.sin(ang) * r - 4, 8, 8);
      }
      g.globalAlpha = 1;
      g.save();
      g.translate(cx, top + 140);
      g.scale(0.4 + pop * 0.6, 0.4 + pop * 0.6);
      const label = t('hud.nice');
      g.font = '900 30px Nunito, system-ui, sans-serif';
      const w = g.measureText(label).width + 36;
      box(-w / 2, -24, w, 48, '#f2b949');
      text(label, 0, 1, 30, INK);
      g.restore();
    }
  };
  return <Art active={active} still={LOOP * 0.82} draw={draw} />;
}

const MESS: [string, number, number, number, number, number][] = [
  // sprite, x bừa, y bừa, góc bừa, x gọn, y gọn
  ['drinks-0', 60, 230, -0.7, 112, 92],
  ['fruits-0', 290, 215, 0.6, 158, 92],
  ['ceramics-3', 120, 262, 0.9, 204, 92],
  ['sweets-4', 235, 268, -1, 250, 92],
  ['bakery-3', 172, 218, 0.5, 132, 152],
  ['plush-0', 318, 272, -0.4, 182, 152],
];

/** Thẻ 3: phòng từ bừa bụi chuyển sang sáng gọn, cây nở hoa. */
export function ShineArt({ active }: { active: boolean }) {
  const draw: Draw = (g, vw, vh, time) => {
    const p = (time % 5200) / 5200;
    const clean = span(p, 0.14, 0.56) - span(p, 0.9, 1);
    g.save();
    g.translate(vw / 2 - 180, (vh - 300) / 2);
    drawRoomStatic(g, 'grocery');
    drawRoomMood(g, 'grocery', clean, time);
    MESS.forEach(([id, x0, y0, rot, x1, y1]) => {
      g.save();
      g.translate(x0 + (x1 - x0) * clean, y0 + (y1 - y0) * clean - Math.sin(clean * Math.PI) * 30);
      g.rotate(rot * (1 - clean));
      g.drawImage(sprite(id), -28, -28, 56, 56);
      g.restore();
    });
    const bloom = 0.45 + clean * 0.55;
    g.drawImage(sprite('plants-2'), 52 - 44 * bloom, 268 - 86 * bloom, 88 * bloom, 88 * bloom);
    drawMascot(g, 'duck', clean > 0.8 ? 'cheer' : 'idle', 306, 240, 76);
    drawMotes(g, 'grocery', time, 12);
    g.restore();
  };
  return <Art active={active} still={5200 * 0.7} draw={draw} />;
}
