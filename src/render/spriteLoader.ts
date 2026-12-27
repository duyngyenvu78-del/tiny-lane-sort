// Ảnh render 3D (WebP) thả vào public/assets/sprites/. Chỉ tải những file có tên trong manifest.json,
// nên khi chưa có ảnh nào thì không phát sinh request thừa; thiếu ảnh thì game vẽ bằng Canvas 2D.
export interface SpriteManifest {
  version: number;
  /** itemId (vd "fruits-0") → tên file */
  items: Record<string, string>;
  /** id quầy trong roomThemes (vd "bakery_morning") → tên file */
  rooms: Record<string, string>;
}

export type AssetKind = 'items' | 'rooms';

const DIR = `${import.meta.env.BASE_URL}assets/sprites/`;
const loaded: Record<AssetKind, Map<string, HTMLImageElement>> = { items: new Map(), rooms: new Map() };
const listeners: ((kind: AssetKind, id: string) => void)[] = [];
let revision = 0;
let started = false;

export const assetImage = (kind: AssetKind, id: string) => loaded[kind].get(id);
/** tăng mỗi khi có thêm một ảnh, để nền đã cache biết mà vẽ lại */
export const assetRevision = () => revision;
export const onAsset = (fn: (kind: AssetKind, id: string) => void) => void listeners.push(fn);

function load(kind: AssetKind, id: string, file: string) {
  const img = new Image();
  img.onload = () => {
    loaded[kind].set(id, img);
    revision++;
    for (const fn of listeners) fn(kind, id);
  };
  img.src = DIR + file;
}

export async function loadSprites() {
  if (started) return;
  started = true;
  try {
    const res = await fetch(`${DIR}manifest.json`);
    if (!res.ok) return;
    const manifest = (await res.json()) as Partial<SpriteManifest>;
    if (manifest.version !== 1) return;
    for (const kind of ['items', 'rooms'] as const) {
      for (const [id, file] of Object.entries(manifest[kind] ?? {})) if (typeof file === 'string' && /^[\w.-]+$/.test(file)) load(kind, id, file);
    }
  } catch {
    /* không có manifest: dùng hình Canvas */
  }
}
