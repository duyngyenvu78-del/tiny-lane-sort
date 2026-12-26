// Vòng lặp Canvas 2D của căn phòng. Pan/zoom nằm trong field của class, không đi qua React.
import { WORLD_H, WORLD_W } from '../game/buildings';
import { cleanliness, isCovered, isLocked, isWrapped } from '../game/engine';
import type { Container, GameState } from '../game/types';
import { dprCap, lowPower } from './device';
import { drawLock, drawRibbon, keySprite, wrapSprite } from './gadgets';
import { drawMotes, drawRoomMood, drawRoomStatic, ROOM_RECT } from './roomThemes';
import { dimSprite, drawShapes, INK, sprite } from './spriteAtlas';

interface Handlers {
  onItem(uid: number): void;
  onContainer(id: string): void;
  onTouch(clientX: number, clientY: number): void;
}

/** sprite có lề giấy: vẽ lớn hơn hitbox một chút */
const DRAW_SCALE = 1.14;
/** cỡ vẽ theo kích thước thật tương đối (không đổi vùng chạm) */
const REAL_SIZE: Record<string, number> = { plush: 1.06, plants: 1.04, lanterns: 1.02, ceramics: 0.98, sweets: 0.95, stationery: 0.93, fruits: 0.95 };
const MAX_ZOOM = 2.2;
/** ngón tay đi dưới ngưỡng này vẫn tính là chạm */
const TAP_SLOP = 10;
const HOLD_MS = 350;
const LOUPE_ZOOM = 1.65;
/** vùng đèn mờ: hai góc phòng */
const DIM_SPOTS = [
  { x: 40, y: 130 },
  { x: 322, y: 300 },
];

export class Scene {
  private g: CanvasRenderingContext2D;
  private raf = 0;
  private W = 1;
  private H = 1;
  private dpr = 1;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private covered = new Set<number>();
  private cleanShown = 0;
  private shakes = new Map<number, number>();
  private pops = new Map<number, number>();
  private openAt = new Map<string, number>();
  private hints = new Map<number, number>();
  private pointers = new Map<number, { x: number; y: number }>();
  private down: { x: number; y: number; moved: boolean; multi: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private lastEmptyTap = 0;
  private ro: ResizeObserver;
  private flashAt = -1e6;
  private tugs = new Map<number, number>();
  private held: number | null = null;
  private loupe: { x: number; y: number } | null = null;
  private holdTimer = 0;
  private lit: number[] = [];
  tutorialUid: number | null = null;
  tutorialBox: string | null = null;

  constructor(private canvas: HTMLCanvasElement, private state: GameState, private handlers: Handlers) {
    this.g = canvas.getContext('2d')!;
    this.cleanShown = cleanliness(state);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.resize();
    this.refresh();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.holdTimer);
    this.ro.disconnect();
    const cv = this.canvas;
    cv.removeEventListener('pointerdown', this.onDown);
    cv.removeEventListener('pointermove', this.onMove);
    cv.removeEventListener('pointerup', this.onUp);
    cv.removeEventListener('pointercancel', this.onCancel);
    cv.removeEventListener('wheel', this.onWheel);
  }

  /** gọi sau mỗi thay đổi state để tính lại món bị che */
  refresh() {
    this.covered = new Set(
      this.state.level.items.filter((it) => this.state.status[it.uid] === 'field' && isCovered(this.state, it.uid)).map((it) => it.uid),
    );
  }

  /** bừng sáng khi chốt một khay */
  celebrate() {
    this.flashAt = performance.now();
  }

  shake(uid: number) {
    this.shakes.set(uid, performance.now());
  }

  /** giật sợi ruy-băng: chỉ cho thấy món còn lại đang ở đâu */
  tug(uid: number) {
    this.tugs.set(uid, performance.now());
  }

  popIn(uid: number) {
    this.pops.set(uid, performance.now());
  }

  opened(id: string) {
    this.openAt.set(id, performance.now());
    for (const it of this.state.level.items) if (it.hiddenInsideContainerId === id) this.pops.set(it.uid, performance.now() + 140);
  }

  highlight(uids: number[], ms = 3200) {
    const until = performance.now() + ms;
    for (const u of uids) this.hints.set(u, until);
  }

  /** vị trí client px của một món (để làm điểm xuất phát đường bay) */
  spotOf(uid: number) {
    const it = this.state.level.items[uid];
    const b = this.canvas.getBoundingClientRect();
    const p = this.toScreen(it.x, it.y);
    return { x: b.left + p.x, y: b.top + p.y, size: it.size * DRAW_SCALE * this.scale * this.zoom };
  }

  containerSpot(id: string) {
    const c = this.state.level.containers.find((k) => k.id === id)!;
    const b = this.canvas.getBoundingClientRect();
    const p = this.toScreen(c.x, c.y);
    return { x: b.left + p.x, y: b.top + p.y, size: c.w * this.scale * this.zoom };
  }

  get view() {
    return { zoom: this.zoom, panX: this.panX, panY: this.panY };
  }

  private toScreen(x: number, y: number) {
    return { x: (x * this.scale + this.ox) * this.zoom + this.panX, y: (y * this.scale + this.oy) * this.zoom + this.panY };
  }

  private toWorld(x: number, y: number) {
    return { x: ((x - this.panX) / this.zoom - this.ox) / this.scale, y: ((y - this.panY) / this.zoom - this.oy) / this.scale };
  }

  private resize() {
    this.W = Math.max(1, this.canvas.clientWidth);
    this.H = Math.max(1, this.canvas.clientHeight);
    this.dpr = dprCap();
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.scale = Math.min(this.W / WORLD_W, this.H / WORLD_H);
    this.ox = (this.W - WORLD_W * this.scale) / 2;
    this.oy = (this.H - WORLD_H * this.scale) / 2;
    this.clampPan();
    this.bgKey = '';
  }

  private clampPan() {
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom));
    this.panX = Math.min(0, Math.max(this.W * (1 - this.zoom), this.panX));
    this.panY = Math.min(0, Math.max(this.H * (1 - this.zoom), this.panY));
  }

  private zoomAt(x: number, y: number, z: number) {
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    this.panX = x - ((x - this.panX) / this.zoom) * next;
    this.panY = y - ((y - this.panY) / this.zoom) * next;
    this.zoom = next;
    this.clampPan();
  }

  private local(e: { clientX: number; clientY: number }) {
    const b = this.canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  private onDown = (e: PointerEvent) => {
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* con trỏ đã nhả */
    }
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 1) {
      this.down = { x: p.x, y: p.y, moved: false, multi: false };
      const hit = this.hitTest(p.x, p.y);
      this.held = hit?.type === 'item' ? hit.uid : null;
      // giữ yên một nhịp: bật kính soi
      clearTimeout(this.holdTimer);
      this.holdTimer = window.setTimeout(() => {
        if (this.down && !this.down.moved && !this.down.multi) {
          this.loupe = { ...p };
          this.held = null;
        }
      }, HOLD_MS);
    } else if (this.pointers.size === 2) {
      this.endPeek();
      const [a, b] = [...this.pointers.values()];
      this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: this.zoom };
      if (this.down) this.down.multi = true;
    }
  };

  private onMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (this.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / this.pinch.dist);
      return;
    }
    if (!this.down) return;
    if (this.loupe) {
      this.loupe = p;
      return;
    }
    if (Math.hypot(p.x - this.down.x, p.y - this.down.y) >= TAP_SLOP) {
      this.down.moved = true;
      this.endPeek();
    }
    if (this.down.moved && this.zoom > 1) {
      this.panX += p.x - prev.x;
      this.panY += p.y - prev.y;
      this.clampPan();
    }
  };

  private endPeek() {
    clearTimeout(this.holdTimer);
    this.loupe = null;
    this.held = null;
  }

  private onCancel = (e: PointerEvent) => {
    this.endPeek();
    this.pointers.delete(e.pointerId);
    this.pinch = null;
    if (!this.pointers.size) this.down = null;
  };

  private onUp = (e: PointerEvent) => {
    const down = this.down;
    const peeked = this.loupe !== null;
    this.onCancel(e);
    // soi xong nhả tay không tính là nhặt
    if (!down || down.moved || down.multi || peeked || this.pointers.size) return;
    const p = this.local(e);
    this.handlers.onTouch(e.clientX, e.clientY);
    const hit = this.hitTest(p.x, p.y);
    if (hit?.type === 'item') this.handlers.onItem(hit.uid);
    else if (hit?.type === 'container') this.handlers.onContainer(hit.id);
    else {
      const now = performance.now();
      if (now - this.lastEmptyTap < 320) {
        this.zoom = 1;
        this.panX = this.panY = 0;
      }
      this.lastEmptyTap = now;
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = this.local(e);
    this.zoomAt(p.x, p.y, this.zoom * (e.deltaY < 0 ? 1.12 : 0.9));
  };

  private hitTest(sx: number, sy: number): { type: 'item'; uid: number } | { type: 'container'; id: string } | null {
    const w = this.toWorld(sx, sy);
    const items = this.state.level.items.filter((it) => this.state.status[it.uid] === 'field');
    const dist = (it: { x: number; y: number }) => Math.hypot(w.x - it.x, w.y - it.y);
    // ưu tiên món chưa bị che, rồi tầng cao nhất, rồi gần tâm ngón tay nhất; trúng chính xác trước, sau đó nới 10px
    for (const tol of [0, 10 / (this.scale * this.zoom)]) {
      const hits = items.filter((it) => Math.abs(w.x - it.x) <= it.size / 2 + tol && Math.abs(w.y - it.y) <= it.size / 2 + tol);
      if (hits.length) {
        hits.sort((a, b) => Number(this.covered.has(a.uid)) - Number(this.covered.has(b.uid)) || b.layer - a.layer || dist(a) - dist(b));
        return { type: 'item', uid: hits[0].uid };
      }
    }
    const box = this.state.level.containers.find(
      (c) => !this.state.opened[c.id] && Math.abs(w.x - c.x) <= c.w / 2 && Math.abs(w.y - c.y) <= c.h / 2,
    );
    return box ? { type: 'container', id: box.id } : null;
  }

  private background(): HTMLCanvasElement {
    const k = Math.min(2.4, this.scale * this.dpr * 1.15);
    const key = `${this.state.level.theme}:${k.toFixed(2)}`;
    if (key !== this.bgKey || !this.bg) {
      const cv = this.bg ?? document.createElement('canvas');
      cv.width = Math.round(ROOM_RECT.w * k);
      cv.height = Math.round(ROOM_RECT.h * k);
      const g = cv.getContext('2d')!;
      g.setTransform(k, 0, 0, k, -ROOM_RECT.x * k, -ROOM_RECT.y * k);
      drawRoomStatic(g, this.state.level.theme);
      this.bg = cv;
      this.bgKey = key;
    }
    return this.bg;
  }

  private drawContainer(c: Container, now: number) {
    const g = this.g;
    const open = this.state.opened[c.id];
    const t = open ? Math.min(1, (now - (this.openAt.get(c.id) ?? 0)) / 350) : 0;
    const x = c.x - c.w / 2;
    const y = c.y - c.h / 2;
    const { w, h } = c;
    const rect = (rx: number, ry: number, rw: number, rh: number, r: number, fill: string) => {
      g.fillStyle = fill;
      g.strokeStyle = INK;
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(rx + r, ry);
      g.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
      g.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
      g.arcTo(rx, ry + rh, rx, ry, r);
      g.arcTo(rx, ry, rx + rw, ry, r);
      g.closePath();
      g.fill();
      g.stroke();
      if (rw > 24 && rh > 14) {
        // vệt bóng kẹo ở mép trên
        g.fillStyle = 'rgba(255,255,255,0.38)';
        g.fillRect(rx + r, ry + 3, rw - r * 2, 3);
      }
    };
    g.fillStyle = 'rgba(60,35,20,0.22)';
    g.beginPath();
    g.ellipse(c.x + 5, y + h, w / 2, 9, 0, 0, Math.PI * 2);
    g.fill();

    if (!open) {
      // ánh sáng mời chạm
      const pulse = 0.5 + 0.5 * Math.sin(now / 420 + c.x);
      g.fillStyle = `rgba(255,224,140,${0.18 + pulse * 0.22})`;
      g.beginPath();
      g.ellipse(c.x, c.y, w * 0.62, h * 0.66, 0, 0, Math.PI * 2);
      g.fill();
    }

    if (c.kind === 'drawer') {
      rect(x + 4, y + 4, w - 8, h - 8, 9, '#e08b45');
      rect(x + 12, y + 12, w - 24, h - 24, 5, open ? '#7a4523' : '#ffb561');
      if (!open) {
        g.fillStyle = INK;
        g.fillRect(x + 12, c.y - 1, w - 24, 2);
        for (const ky of [c.y - 15, c.y + 15]) rect(c.x - 14, ky - 5, 28, 10, 5, '#ffc83d');
      } else {
        rect(x + 14, y + h - 16 + t * 10, w - 28, 16, 5, '#ffb561');
        rect(c.x - 12, y + h - 11 + t * 10, 24, 7, 3, '#ffc83d');
      }
    } else if (c.kind === 'box') {
      rect(x + 10, y + 20, w - 20, h - 26, 6, open ? '#c4492f' : '#ff5b6e');
      if (!open) {
        rect(c.x - 8, y + 20, 16, h - 26, 2, '#ffc83d');
        rect(x + 6, y + 12, w - 12, 18, 5, '#ff808c');
        rect(c.x - 8, y + 12, 16, 18, 2, '#ffc83d');
        drawShapes(g, [['#ffc83d', `M${c.x} ${y + 13}q-22 -18 -18 0Z M${c.x} ${y + 13}q22 -18 18 0Z`]], false);
      } else {
        g.save();
        g.translate(x + 10, y + 16);
        g.rotate(-0.55 * t);
        rect(-2, -16, w - 30, 14, 5, '#ff808c');
        g.restore();
      }
    } else {
      rect(x + 8, y + 8, w - 16, h - 14, 8, '#8fe0ff');
      g.fillStyle = 'rgba(255,248,234,0.55)';
      g.fillRect(c.x - 1.5, y + 8, 3, h - 14);
      g.fillRect(x + 8, c.y - 1.5, w - 16, 3);
      const half = (w - 16) / 2;
      const cw = half * (1 - t * 0.72);
      for (const dir of [0, 1]) {
        const cx = dir ? x + w - 8 - cw : x + 8;
        rect(cx, y + 8, cw, h - 14, 6, '#44c767');
        g.strokeStyle = 'rgba(40,70,45,0.45)';
        g.beginPath();
        for (let i = 1; i < 4; i++) {
          g.moveTo(cx + (cw * i) / 4, y + 12);
          g.lineTo(cx + (cw * i) / 4, y + h - 10);
        }
        g.stroke();
      }
      rect(x + 2, y + 1, w - 4, 10, 5, '#9b5a2c');
    }
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const g = this.g;
    const s = this.state;
    const k = this.dpr * this.zoom * this.scale;
    g.setTransform(k, 0, 0, k, this.dpr * (this.panX + this.ox * this.zoom), this.dpr * (this.panY + this.oy * this.zoom));
    g.drawImage(this.background(), ROOM_RECT.x, ROOM_RECT.y, ROOM_RECT.w, ROOM_RECT.h);
    this.cleanShown += (cleanliness(s) - this.cleanShown) * 0.04;
    drawRoomMood(g, s.level.theme, this.cleanShown, now);

    for (const c of s.level.containers) {
      // tủ đóng nhún nhẹ mời chạm
      const bounce = s.opened[c.id] ? 0 : Math.max(0, Math.sin(now / 300 + c.x)) ** 6 * 0.035;
      g.save();
      g.translate(c.x, c.y + c.h / 2);
      g.scale(1 + bounce * 0.4, 1 + bounce);
      g.translate(-c.x, -c.y - c.h / 2);
      this.drawContainer(c, now);
      g.restore();
      if (!s.opened[c.id] && isLocked(s, c.id)) drawLock(g, c.x, c.y, c.lockCat, now);
    }

    const field = s.level.items.filter((it) => s.status[it.uid] === 'field');
    for (let layer = 0; layer <= 3; layer++) {
      for (const it of field) {
        if (it.layer !== layer) continue;
        // món đáy đổ bóng xuống mặt đỡ, món chồng trên chỉ có bóng mảnh ngay dưới chân
        g.globalAlpha = layer ? 0.12 : 0.18;
        g.fillStyle = '#3c2314';
        g.beginPath();
        g.ellipse(it.x, it.y + it.size * 0.43, it.size * (layer ? 0.3 : 0.42), it.size * 0.11, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;

        const popped = this.pops.get(it.uid);
        let grow = 1;
        if (popped !== undefined) {
          const t = (now - popped) / 280;
          if (t >= 1) this.pops.delete(it.uid);
          else grow = t <= 0 ? 0.01 : 1 + Math.sin(t * Math.PI) * 0.22 - (1 - t) * 0.6;
        }
        const shaken = this.shakes.get(it.uid);
        let dx = 0;
        if (shaken !== undefined) {
          const t = (now - shaken) / 360;
          if (t >= 1) this.shakes.delete(it.uid);
          else dx = Math.sin(t * Math.PI * 7) * 5 * (1 - t);
        }
        const lifted = this.held === it.uid && !this.covered.has(it.uid);
        const real = REAL_SIZE[it.cat] ?? 1;
        const size = it.size * DRAW_SCALE * real * grow * (lifted ? 1.14 : 1);
        const covered = this.covered.has(it.uid);
        const special = it.keyFor ? keySprite() : isWrapped(s, it.uid) ? wrapSprite() : null;
        const img = special ?? (covered ? dimSprite(it.itemId) : sprite(it.itemId));
        g.save();
        g.translate(it.x + dx, it.y + (it.size * DRAW_SCALE * (1 - real)) / 2 - (lifted ? 5 : 0));
        g.rotate(it.rot);
        if (special && covered) g.globalAlpha = 0.72;
        g.drawImage(img, -size / 2, -size / 2, size, size);
        g.restore();
      }
    }

    this.drawDim(now);

    for (const it of field) {
      if (it.pairId === undefined) continue;
      const other = field.find((o) => o.pairId === it.pairId && o.uid > it.uid);
      if (!other) continue;
      const at = Math.max(this.tugs.get(it.uid) ?? 0, this.tugs.get(other.uid) ?? 0);
      const tug = Math.max(0, 1 - (now - at) / 900);
      drawRibbon(g, it.x, it.y + 14, other.x, other.y + 14, tug);
      if (tug > 0) {
        const far = (this.tugs.get(it.uid) ?? 0) === at ? other : it;
        g.strokeStyle = `rgba(255,240,150,${tug})`;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(far.x, far.y, far.size * 0.62 + Math.sin(now / 90) * 4, 0, Math.PI * 2);
        g.stroke();
      }
    }

    for (const [uid, until] of this.hints) {
      if (now > until || (s.status[uid] !== 'field' && s.status[uid] !== 'hidden')) {
        this.hints.delete(uid);
        continue;
      }
      const it = s.level.items[uid];
      const c = s.status[uid] === 'hidden' ? s.level.containers.find((k2) => k2.id === it.hiddenInsideContainerId) : undefined;
      const rad = (c ? c.w * 0.55 : it.size * 0.64) + Math.sin(now / 160) * 4;
      g.strokeStyle = '#fff8ea';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(c?.x ?? it.x, c?.y ?? it.y, rad, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#ffc83d';
      g.lineWidth = 3;
      g.stroke();
      if (c) g.drawImage(sprite(it.itemId), c.x - 20, c.y - 62, 40, 40);
    }

    drawMotes(g, s.level.theme, now, lowPower() ? 8 : 16);
    const flash = (now - this.flashAt) / 700;
    if (flash >= 0 && flash < 1) {
      g.fillStyle = `rgba(255,240,170,${0.45 * Math.sin(flash * Math.PI)})`;
      g.fillRect(ROOM_RECT.x, ROOM_RECT.y, ROOM_RECT.w, ROOM_RECT.h);
    }

    const tu = this.tutorialUid;
    const box = s.level.containers.find((c) => c.id === this.tutorialBox && !s.opened[c.id]);
    const spot = tu !== null && s.status[tu] === 'field' ? s.level.items[tu] : box;
    if (spot) {
      const it = spot;
      const bob = Math.abs(Math.sin(now / 320)) * 9;
      g.strokeStyle = `rgba(255,248,234,${0.9 - bob / 14})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(it.x, it.y, 20 + bob * 2, 0, Math.PI * 2);
      g.stroke();
      g.save();
      g.translate(it.x + bob * 0.5, it.y + bob);
      drawShapes(g, [['#f6d3a8', 'M0 2q6-6 10 2l8 16q6-6 10 1q8-3 10 5q8-1 8 8l-3 18q-4 12-18 12H14Q4 60 -4 44l-6-12q2-9 12-2l4 6L-1 8q-2-3 1-6Z']], false);
      g.restore();
    }
    if (this.loupe) this.drawLoupe(this.loupe.x, this.loupe.y);
  };

  /** góc phòng tối dịu; mỗi khay đủ 6 thắp thêm một đèn lồng */
  private drawDim(now: number) {
    const g = this.g;
    const s = this.state;
    for (let i = 0; i < s.level.dim; i++) {
      const spot = DIM_SPOTS[i];
      if (s.completed.length > i) this.lit[i] ??= now;
      const glow = this.lit[i] === undefined ? 0 : Math.min(1, (now - this.lit[i]) / 700);
      if (glow < 1) {
        const shade = g.createRadialGradient(spot.x, spot.y, 40, spot.x, spot.y, 135);
        shade.addColorStop(0, `rgba(30,18,66,${0.52 * (1 - glow)})`);
        shade.addColorStop(1, 'rgba(30,18,66,0)');
        g.fillStyle = shade;
        g.fillRect(spot.x - 135, spot.y - 135, 270, 270);
      }
      // đèn lồng treo ở góc: tắt thì xám, sáng thì cam
      const x = i ? 326 : 34;
      const y = i ? 250 : 80;
      g.strokeStyle = INK;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x, y - 26);
      g.lineTo(x, y - 14);
      g.stroke();
      g.fillStyle = glow ? '#ff7a2f' : '#8d86a8';
      g.beginPath();
      g.ellipse(x, y, 12, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (glow) {
        g.fillStyle = `rgba(255,226,120,${0.22 * glow + Math.sin(now / 300 + i) * 0.04})`;
        g.beginPath();
        g.arc(x, y, 34, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  /** phóng đại 1.65× vùng dưới ngón tay, đặt phía trên để khỏi bị che */
  private drawLoupe(x: number, y: number) {
    const g = this.g;
    const d = this.dpr;
    const R = Math.min(96, Math.max(64, this.W * 0.18));
    let cx = Math.min(this.W - R - 4, Math.max(R + 4, x));
    let cy = y - R - 48;
    if (cy - R < 4) {
      cy = Math.min(this.H - R - 4, Math.max(R + 4, y));
      cx = x > this.W / 2 ? x - R - 52 : x + R + 52;
    }
    const half = R / LOUPE_ZOOM;
    g.save();
    g.setTransform(d, 0, 0, d, 0, 0);
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fillStyle = '#492818';
    g.fill();
    g.clip();
    g.drawImage(this.canvas, (x - half) * d, (y - half) * d, half * 2 * d, half * 2 * d, cx - R, cy - R, R * 2, R * 2);
    g.restore();
    g.save();
    g.setTransform(d, 0, 0, d, 0, 0);
    for (const [color, width] of [[INK, 8], ['#fffaf0', 3]] as const) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(cx, cy, 3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  get peeking() {
    return this.loupe !== null;
  }
}
