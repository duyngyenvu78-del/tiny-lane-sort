// Giới hạn DPR, đơn vị giãn HUD và rung.
export function dprCap(): number {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  return Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
}

export const lowPower = () => (navigator.hardwareConcurrency ?? 4) <= 4;

/** --frame-w: bề rộng khung game; --u: hệ số giãn HUD & font (1 ≈ điện thoại 390×844). */
export function applyLayout() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const frameW = vw / vh > 0.8 ? Math.min(vw, Math.max(400, Math.round(vh * 0.66))) : vw;
  const u = Math.max(0.82, Math.min(1.7, Math.min(frameW / 390, vh / 780)));
  const root = document.documentElement.style;
  root.setProperty('--frame-w', `${frameW}px`);
  root.setProperty('--app-h', `${vh}px`);
  root.setProperty('--u', u.toFixed(3));
}

export function watchLayout() {
  applyLayout();
  addEventListener('resize', applyLayout);
  addEventListener('orientationchange', applyLayout);
}

export function vibrate(enabled: boolean, pattern: number | number[]) {
  // iOS Safari không có navigator.vibrate: bỏ qua êm
  if (enabled && 'vibrate' in navigator && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
}
