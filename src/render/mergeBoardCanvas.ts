// Bàn lưới 7×8 nhìn thẳng từ trên: thẻ nổi bo tròn kiểu đồ chơi, kéo-thả và chạm-chạm.
// Chỉ vẽ và nhận cử chỉ; mọi luật nằm ở game/mergeEngine.
import { parseItem } from '../game/mergeChains';
import { canMerge } from '../game/mergeEngine';
import { RULES } from '../game/mergeChains';
import { COLS, ROWS, type BubbleCell, type Cell, type ShopState } from '../game/mergeTypes';
import type { BoardSkin } from '../game/types';
import { dprCap, lowPower } from './device';
import { itemIcon } from './itemArt';

export interface BoardView {
  state: ShopState;
  selected: number | null;
  /** ô cần nhấp nháy (gợi ý, bàn kín) và mốc hết nhấp nháy */
  flash: { cells: number[]; until: number };
  /** Giờ Cao Điểm: viền bàn phát sáng */
  rush: boolean;
  /** tòa 0..2 quyết định tông màu; `skin` là mặt bàn đã chọn */
  zone: number;
  skin: BoardSkin;
  /** ô mà đạo cụ đang cầm dùng được */
  targets: number[];
}

/** nền bàn và hai màu ô theo tòa: phố nắng, đêm đèn lồng, biển & nhà kính */
const ZONES = [
  { table: '#f3dfc0', cell: '255,252,242', tint: 'rgba(255,190,90,0)' },
  { table: '#e7bd86', cell: '255,244,214', tint: 'rgba(255,150,40,0.20)' },
  { table: '#bfe3df', cell: '244,253,252', tint: 'rgba(80,200,200,0.22)' },
];

export interface BoardEvents {
  onTap(cell: number): void;
  onDrop(from: number, to: number): void;
  /** thả món ra ngoài bàn (toạ độ client), ví dụ lên nút Kho */
  onDropOutside(from: number, x: number, y: number): void;
  onDragStart(from: number): void;
}

/** nền thẻ và viền theo cấp: kem, mint, trời, tím, cam đào, vàng kim */
export const TIERS: [string, string][] = [
  ['#fff4d9', '#e6cfa0'],
  ['#cdf3dd', '#62c99a'],
  ['#cbe8ff', '#58aee8'],
  ['#e6d8ff', '#a586ee'],
  ['#ffd9bd', '#ff9460'],
  ['#ffe58a', '#e3a500'],
];

const HIT_STOP = 40;

type Fx =
  | { kind: 'spawn'; cell: number; from: number; t: number }
  | { kind: 'pop' | 'shake' | 'tear'; cell: number; t: number };
const DUR = { spawn: 320, pop: 260, shake: 340, tear: 420 };

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface Drag {
  id: number;
  from: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  moving: boolean;
}

const round = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else {
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
};

const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export class MergeBoard {
  private g: CanvasRenderingContext2D;
  private raf = 0;
  private fx: Fx[] = [];
  private sparks: Spark[] = [];
  private drag: Drag | null = null;
  /** đồng hồ hoạt ảnh: đứng lại trong lúc hit-stop */
  private clock = 0;
  private last = performance.now();
  private frozen = 0;
  private cell = 40;
  private ox = 0;
  private oy = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement, private view: () => BoardView, private events: BoardEvents) {
    this.g = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    this.layout();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.cancel);
  }

  private layout() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.cell = Math.max(1, Math.floor(Math.min((w - 8) / COLS, (h - 8) / ROWS)));
    this.ox = Math.round((w - this.cell * COLS) / 2);
    this.oy = Math.round((h - this.cell * ROWS) / 2);
  }

  private origin(i: number) {
    return { x: this.ox + (i % COLS) * this.cell, y: this.oy + Math.floor(i / COLS) * this.cell };
  }

  /** tâm ô theo toạ độ client, cho hiệu ứng bay và smoke test */
  spotOf(i: number) {
    const b = this.canvas.getBoundingClientRect();
    const o = this.origin(i);
    return { x: b.left + o.x + this.cell / 2, y: b.top + o.y + this.cell / 2, size: this.cell * 0.82 };
  }

  /** ô nằm dưới một toạ độ client (thả đạo cụ từ thanh đáy) */
  cellAtClient(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect();
    return this.cellAt(x - b.left, y - b.top);
  }

  /** vân mặt bàn: gỗ sồi, terrazzo hoặc đá cẩm thạch, phủ tông của tòa */
  private surface(skin: BoardSkin, zone: number) {
    const g = this.g;
    const x = this.ox - 4;
    const y = this.oy - 4;
    const w = this.cell * COLS + 8;
    const h = this.cell * ROWS + 8;
    round(g, x, y, w, h, this.cell * 0.3);
    g.fillStyle = skin === 'oak' ? ZONES[zone].table : skin === 'terrazzo' ? '#eee4d8' : '#e7e9f0';
    g.fill();
    g.save();
    g.clip();
    if (skin === 'oak') {
      g.strokeStyle = 'rgba(150,100,55,0.16)';
      g.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        const yy = y + ((k + 0.5) * h) / 14;
        g.beginPath();
        g.moveTo(x, yy);
        g.bezierCurveTo(x + w * 0.3, yy - 7 + (k % 3) * 5, x + w * 0.65, yy + 8 - (k % 4) * 4, x + w, yy);
        g.stroke();
      }
    } else if (skin === 'terrazzo') {
      const colors = ['#e0795a', '#7fbfae', '#8a7bff', '#d9a53a', '#8d8499'];
      for (let k = 0; k < 150; k++) {
        const px = x + ((k * 97.3) % w);
        const py = y + ((k * 61.7 + (k % 7) * 13) % h);
        g.fillStyle = colors[k % colors.length];
        g.beginPath();
        g.ellipse(px, py, 3 + (k % 4), 2 + (k % 3), k, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = k % 2 ? 'rgba(120,130,170,0.35)' : 'rgba(205,160,90,0.3)';
        g.lineWidth = 1.5 + (k % 3);
        const sx = x + ((k * 131) % w);
        g.beginPath();
        g.moveTo(sx, y);
        g.bezierCurveTo(sx + 60, y + h * 0.3, sx - 80, y + h * 0.65, sx + 30, y + h);
        g.stroke();
      }
      g.lineCap = 'butt';
    }
    if (skin !== 'oak') {
      g.fillStyle = ZONES[zone].tint;
      g.fillRect(x, y, w, h);
    }
    g.restore();
    round(g, x, y, w, h, this.cell * 0.3);
  }

  private cellAt(x: number, y: number): number | null {
    const c = Math.floor((x - this.ox) / this.cell);
    const r = Math.floor((y - this.oy) / this.cell);
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : null;
  }

  private local(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  private down = (e: PointerEvent) => {
    if (this.drag) return;
    e.preventDefault();
    const p = this.local(e);
    const at = this.cellAt(p.x, p.y);
    if (at === null) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.drag = { id: e.pointerId, from: at, x0: p.x, y0: p.y, x: p.x, y: p.y, moving: false };
  };

  private move = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    Object.assign(d, this.local(e));
    const c = this.view().state.board[d.from];
    if (!d.moving && c && c.t !== 'wrap' && Math.hypot(d.x - d.x0, d.y - d.y0) > 9) {
      d.moving = true;
      this.events.onDragStart(d.from);
    }
  };

  private up = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    const p = this.local(e);
    const at = this.cellAt(p.x, p.y);
    if (!d.moving) {
      if (at === d.from) this.events.onTap(at);
    } else if (at === null) this.events.onDropOutside(d.from, e.clientX, e.clientY);
    else this.events.onDrop(d.from, at);
  };

  private cancel = () => {
    this.drag = null;
  };

  // ---------- hiệu ứng ----------
  spawn(from: number, cell: number) {
    this.fx.push({ kind: 'spawn', from, cell, t: this.clock });
  }
  shake(cell: number) {
    this.fx.push({ kind: 'shake', cell, t: this.clock });
  }
  merged(cell: number, level: number, tore: boolean) {
    this.fx.push({ kind: 'pop', cell, t: this.clock });
    if (tore) this.fx.push({ kind: 'tear', cell, t: this.clock });
    if (level >= 4 && !this.still) this.frozen = HIT_STOP;
    const o = this.origin(cell);
    const n = this.still ? 0 : (level >= 4 ? 18 : tore ? 10 : 6) * (lowPower() ? 0.6 : 1);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (40 + Math.random() * 90) * (level >= 4 ? 1.5 : 1);
      this.sparks.push({
        x: o.x + this.cell / 2,
        y: o.y + this.cell / 2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.35 + Math.random() * 0.35,
        color: tore && level < 4 ? '#c99b62' : ['#ffffff', '#ffd23e', TIERS[level - 1][1]][i % 3],
      });
    }
  }

  // ---------- vẽ ----------
  private tile(x: number, y: number, s: number, level: number, time: number) {
    const g = this.g;
    const [fill, edge] = TIERS[level - 1];
    const pad = s * 0.045;
    const w = s - pad * 2;
    const r = s * 0.22;
    // bóng ngắn mềm và thành thẻ
    round(g, x + pad, y + pad + s * 0.06, w, w, r);
    g.fillStyle = 'rgba(120,80,50,0.18)';
    g.fill();
    round(g, x + pad, y + pad + s * 0.025, w, w, r);
    g.fillStyle = edge;
    g.fill();
    round(g, x + pad, y + pad - s * 0.02, w, w, r);
    const grad = g.createLinearGradient(x, y, x, y + s);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, fill);
    g.fillStyle = grad;
    g.fill();
    if (level === 6) {
      g.save();
      g.clip();
      g.translate(x + s / 2, y + s / 2);
      g.rotate(this.still ? 0 : time / 2600);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(s, -s * 0.13);
        g.lineTo(s, s * 0.13);
        g.fill();
      }
      g.restore();
      round(g, x + pad, y + pad - s * 0.02, w, w, r);
    }
    g.strokeStyle = edge;
    g.lineWidth = Math.max(1.5, s * 0.045);
    g.stroke();
  }

  private pips(x: number, y: number, s: number, level: number) {
    const g = this.g;
    const r = s * 0.15;
    const cx = x + s - r - s * 0.06;
    const cy = y + s - r - s * 0.08;
    g.fillStyle = TIERS[level - 1][1];
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = level === 1 ? '#6b4a2a' : '#fff';
    g.font = `800 ${Math.round(r * 1.5)}px 'Baloo 2', Nunito, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(level), cx, cy + r * 0.08);
  }

  private content(c: Exclude<Cell, null>, x: number, y: number, s: number, time: number) {
    const g = this.g;
    if (c.t === 'item') {
      const { level } = parseItem(c.id);
      this.tile(x, y, s, level, time);
      g.drawImage(itemIcon(c.id), x + s * 0.1, y + s * 0.07, s * 0.8, s * 0.8);
      this.pips(x, y, s, level);
      return;
    }
    if (c.t === 'wrap') {
      const pad = s * 0.04;
      round(g, x + pad, y + pad, s - pad * 2, s - pad * 2, s * 0.16);
      const kraft = g.createLinearGradient(x, y, x + s, y + s);
      kraft.addColorStop(0, '#e6c591');
      kraft.addColorStop(1, '#cda26a');
      g.fillStyle = kraft;
      g.fill();
      g.save();
      g.clip();
      // nếp giấy
      g.strokeStyle = 'rgba(255,245,220,0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y + s * 0.32);
      g.lineTo(x + s * 0.4, y);
      g.moveTo(x + s * 0.55, y + s);
      g.lineTo(x + s, y + s * 0.6);
      g.stroke();
      g.globalAlpha = 0.42;
      g.drawImage(itemIcon(c.id), x + s * 0.15, y + s * 0.18, s * 0.7, s * 0.7);
      g.globalAlpha = 1;
      // bụi mờ
      g.fillStyle = 'rgba(255,248,232,0.22)';
      g.fill();
      g.restore();
      // nơ buộc giấy
      g.fillStyle = '#d96c55';
      const bx = x + s / 2;
      const by = y + s * 0.17;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + side * s * 0.22, by - s * 0.15, bx + side * s * 0.17, by + s * 0.05);
        g.closePath();
        g.fill();
      }
      g.beginPath();
      g.arc(bx, by, s * 0.04, 0, Math.PI * 2);
      g.fill();
      return;
    }
    if (c.t === 'bubble') return this.bubble(c, x, y, s, time);
    // Máy Sinh Đồ: viền ánh vàng + tia sét
    const resting = c.until > Date.now();
    const pad = s * 0.04;
    const glow = resting || this.still ? 0.5 : 0.65 + 0.35 * Math.sin(time / 320 + c.g.length);
    round(g, x + pad, y + pad + s * 0.05, s - pad * 2, s - pad * 2, s * 0.24);
    g.fillStyle = 'rgba(120,80,50,0.2)';
    g.fill();
    round(g, x + pad, y + pad - s * 0.01, s - pad * 2, s - pad * 2, s * 0.24);
    g.fillStyle = '#fffaf0';
    g.fill();
    g.strokeStyle = resting ? '#b9b3c4' : `rgba(255,190,20,${glow})`;
    g.lineWidth = s * 0.085;
    g.stroke();
    g.globalAlpha = resting ? 0.45 : 1;
    g.drawImage(itemIcon(`gen-${c.g}`), x + s * 0.09, y + s * 0.07, s * 0.82, s * 0.82);
    g.globalAlpha = 1;
    if (resting) {
      const left = Math.ceil((c.until - Date.now()) / 1000);
      round(g, x + s * 0.16, y + s * 0.62, s * 0.68, s * 0.3, s * 0.15);
      g.fillStyle = '#5b5270';
      g.fill();
      g.fillStyle = '#fff';
      g.font = `800 ${Math.round(s * 0.23)}px 'Baloo 2', Nunito, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${left}s`, x + s / 2, y + s * 0.78);
      return;
    }
    g.save();
    g.translate(x + s * 0.8, y + s * 0.2);
    g.fillStyle = '#ffc41f';
    g.beginPath();
    g.arc(0, 0, s * 0.16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.scale(s / 100, s / 100);
    g.fill(new Path2D('M3-12L-8 2h7L-3 12L8-2H1Z'));
    g.restore();
  }

  /** bản sao lấp lửng trong bong bóng, vòng mảnh đếm giờ bao quanh */
  private bubble(c: BubbleCell, x: number, y: number, s: number, time: number) {
    const g = this.g;
    const cx = x + s / 2;
    const cy = y + s / 2 + (this.still ? 0 : Math.sin(time / 420) * s * 0.045);
    const r = s * 0.43;
    const skin = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    skin.addColorStop(0, 'rgba(255,255,255,0.95)');
    skin.addColorStop(0.7, 'rgba(190,232,255,0.6)');
    skin.addColorStop(1, 'rgba(160,190,255,0.85)');
    g.fillStyle = skin;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.drawImage(itemIcon(c.id), cx - s * 0.29, cy - s * 0.29, s * 0.58, s * 0.58);
    g.lineWidth = Math.max(2, s * 0.055);
    g.strokeStyle = 'rgba(73,40,24,0.14)';
    g.stroke();
    g.strokeStyle = c.left < 10_000 ? '#ff6a4d' : '#6f8bff';
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, c.left / RULES.bubbleMs));
    g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(cx - r * 0.45, cy - r * 0.5, r * 0.17, r * 0.1, -0.7, 0, Math.PI * 2);
    g.fill();
  }

  private rim(i: number, color: string, width: number, fill?: string) {
    const g = this.g;
    const o = this.origin(i);
    const s = this.cell;
    round(g, o.x + s * 0.04, o.y + s * 0.025, s * 0.92, s * 0.92, s * 0.22);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    let dt = Math.min(50, now - this.last);
    this.last = now;
    if (this.frozen > 0) {
      this.frozen -= dt;
      dt = 0;
    }
    this.clock += dt;
    const t = this.clock;

    this.layout();
    const dpr = dprCap();
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const s = this.cell;
    const { state, selected, flash, rush, zone, skin, targets } = this.view();

    // mặt bàn
    this.surface(skin, zone);
    if (rush) {
      g.save();
      g.shadowColor = '#ffb100';
      g.shadowBlur = (this.still ? 16 : 16 + 8 * Math.sin(now / 380)) * dpr;
      g.strokeStyle = '#ffc733';
      g.lineWidth = 3.5;
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < state.board.length; i++) {
      const o = this.origin(i);
      round(g, o.x + s * 0.07, o.y + s * 0.07, s * 0.86, s * 0.86, s * 0.2);
      const alpha = skin === 'oak' ? [0.55, 0.75] : [0.42, 0.62];
      g.fillStyle = `rgba(${ZONES[zone].cell},${alpha[((i % COLS) + Math.floor(i / COLS)) % 2]})`;
      g.fill();
    }

    this.fx = this.fx.filter((f) => t - f.t < DUR[f.kind]);
    const drag = this.drag?.moving ? this.drag : null;
    const active = drag ? drag.from : selected;

    state.board.forEach((c, i) => {
      if (!c || (drag && drag.from === i)) return;
      const o = this.origin(i);
      let { x, y } = o;
      let k = 1;
      for (const f of this.fx) {
        if (f.cell !== i) continue;
        const p = Math.min(1, (t - f.t) / DUR[f.kind]);
        if (f.kind === 'spawn') {
          const a = this.origin(f.from);
          x = a.x + (o.x - a.x) * p;
          y = a.y + (o.y - a.y) * p - Math.sin(p * Math.PI) * s * 0.8;
          k = 0.5 + 0.5 * back(p);
        } else if (f.kind === 'pop') k = 0.6 + 0.4 * back(p);
        else if (f.kind === 'shake') x += Math.sin(p * Math.PI * 7) * s * 0.09 * (1 - p);
      }
      this.content(c, x + (s * (1 - k)) / 2, y + (s * (1 - k)) / 2, s * k, t);
    });

    // viền xanh: mọi món ghép được với món đang chọn
    if (active !== null && state.board[active]) {
      const pulse = this.still ? 1 : 0.7 + 0.3 * Math.sin(t / 180);
      state.board.forEach((_, i) => {
        if (i !== active && canMerge(state, active, i)) this.rim(i, `rgba(38,150,255,${pulse})`, s * 0.07, 'rgba(90,180,255,0.14)');
      });
      if (!drag) this.rim(active, '#1f7ae0', s * 0.08);
    }
    for (const i of targets) this.rim(i, '#1f9d55', s * 0.07, 'rgba(70,200,110,0.18)');
    if (flash.until > Date.now()) {
      const a = 0.5 + 0.5 * Math.sin(t / 120);
      for (const i of flash.cells) if (state.board[i]) this.rim(i, `rgba(255,120,30,${0.35 + 0.65 * a})`, s * 0.08, `rgba(255,200,60,${0.25 * a})`);
    }

    // giấy rách bay ra
    for (const f of this.fx) {
      if (f.kind !== 'tear') continue;
      const p = (t - f.t) / DUR.tear;
      const o = this.origin(f.cell);
      g.globalAlpha = 1 - p;
      g.fillStyle = '#d9b380';
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        g.save();
        g.translate(o.x + s / 2 + dx * s * (0.22 + p * 0.6), o.y + s / 2 + dy * s * (0.22 + p * 0.45) + p * p * s * 0.5);
        g.rotate(dx * p * 1.4);
        g.fillRect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.32);
        g.restore();
      }
      g.globalAlpha = 1;
    }

    // món đang nhấc: bóng tách khỏi mặt bàn, hút nhẹ vào ô ghép được
    if (drag) {
      const c = state.board[drag.from];
      if (c) {
        let x = drag.x;
        let y = drag.y - s * 0.3;
        const over = this.cellAt(drag.x, drag.y);
        if (over !== null && canMerge(state, drag.from, over)) {
          const o = this.origin(over);
          x += (o.x + s / 2 - x) * 0.45;
          y += (o.y + s / 2 - y) * 0.45;
          this.rim(over, '#1f7ae0', s * 0.09, 'rgba(90,180,255,0.3)');
        }
        g.fillStyle = 'rgba(90,55,30,0.22)';
        g.beginPath();
        g.ellipse(x, y + s * 0.72, s * 0.38, s * 0.13, 0, 0, Math.PI * 2);
        g.fill();
        this.content(c, x - s * 0.57, y - s * 0.57, s * 1.14, t);
      }
    }

    const sec = dt / 1000;
    this.sparks = this.sparks.filter((p) => (p.life -= sec) > 0);
    for (const p of this.sparks) {
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      p.vx *= 0.94;
      p.vy *= 0.94;
      g.globalAlpha = Math.min(1, p.life * 3);
      g.fillStyle = p.color;
      const r = 2 + p.life * 5;
      g.beginPath();
      g.moveTo(p.x, p.y - r);
      g.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
      g.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
      g.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
      g.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
      g.fill();
    }
    g.globalAlpha = 1;
  };
}

