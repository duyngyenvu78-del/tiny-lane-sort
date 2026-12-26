// Vòng lặp Canvas 2D của căn phòng. Pan/zoom nằm trong field của class, không đi qua React.
import { WORLD_H, WORLD_W } from '../game/buildings';
import { cleanliness, isCovered } from '../game/engine';
import type { Container, GameState } from '../game/types';
import { dprCap, lowPower } from './device';
import { drawMotes, drawRoomMood, drawRoomStatic, ROOM_RECT } from './roomThemes';
import { dimSprite, drawShapes, INK, sprite } from './spriteAtlas';

interface Handlers {
  onItem(uid: number): void;
  onContainer(id: string): void;
  onTouch(clientX: number, clientY: number): void;
}

/** sprite có lề giấy: vẽ lớn hơn hitbox một chút */
const DRAW_SCALE = 1.14;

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
  tutorialUid: number | null = null;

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
    this.zoom = Math.min(2, Math.max(1, this.zoom));
    this.panX = Math.min(0, Math.max(this.W * (1 - this.zoom), this.panX));
    this.panY = Math.min(0, Math.max(this.H * (1 - this.zoom), this.panY));
  }

  private zoomAt(x: number, y: number, z: number) {
    const next = Math.min(2, Math.max(1, z));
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
    if (this.pointers.size === 1) this.down = { x: p.x, y: p.y, moved: false, multi: false };
    else if (this.pointers.size === 2) {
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
    if (Math.hypot(p.x - this.down.x, p.y - this.down.y) >= 8) this.down.moved = true;
    if (this.down.moved && this.zoom > 1) {
      this.panX += p.x - prev.x;
      this.panY += p.y - prev.y;
      this.clampPan();
    }
  };

  private onCancel = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.pinch = null;
    if (!this.pointers.size) this.down = null;
  };

  private onUp = (e: PointerEvent) => {
    const down = this.down;
    this.onCancel(e);
    if (!down || down.moved || down.multi || this.pointers.size) return;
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
    const items = this.state.level.items
      .filter((it) => this.state.status[it.uid] === 'field')
      .sort((a, b) => b.layer - a.layer || b.uid - a.uid);
    // trúng chính xác trước, sau đó mới nới 10px cho món nhỏ
    for (const tol of [0, 10 / (this.scale * this.zoom)]) {
      const hit = items.find((it) => Math.abs(w.x - it.x) <= it.size / 2 + tol && Math.abs(w.y - it.y) <= it.size / 2 + tol);
      if (hit) return { type: 'item', uid: hit.uid };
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

    for (const c of s.level.containers) this.drawContainer(c, now);

    const field = s.level.items.filter((it) => s.status[it.uid] === 'field');
    for (let layer = 0; layer <= 3; layer++) {
      for (const it of field) {
        if (it.layer !== layer) continue;
        // bóng đổ theo độ cao
        g.globalAlpha = 0.2 + layer * 0.03;
        g.fillStyle = '#3c2314';
        g.beginPath();
        g.ellipse(it.x + 2 + layer * 3, it.y + it.size * 0.4 + layer * 3, it.size * 0.4, it.size * 0.14, 0, 0, Math.PI * 2);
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
        const size = it.size * DRAW_SCALE * grow;
        const img = this.covered.has(it.uid) ? dimSprite(it.itemId) : sprite(it.itemId);
        g.save();
        g.translate(it.x + dx, it.y);
        g.rotate(it.rot);
        g.drawImage(img, -size / 2, -size / 2, size, size);
        g.restore();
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
    if (tu !== null && s.status[tu] === 'field') {
      const it = s.level.items[tu];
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
  };
}
