// Giới hạn DPR, đơn vị giãn HUD và rung.
export function dprCap(): number {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const mobile = matchMedia('(pointer: coarse)').matches || small;
  // iPad đủ mạnh và màn lớn: cho nét hơn điện thoại
  return Math.min(devicePixelRatio || 1, mobile && small ? 1.5 : 2);
}

export const lowPower = () => (navigator.hardwareConcurrency ?? 4) <= 4;

export type LayoutKind = 'tall' | 'wide';

/**
 * data-layout: 'wide' = iPad ngang (và điện thoại xoay ngang) dùng 2 rail; còn lại là khung dọc.
 * --frame-w: bề rộng khung game; --u: hệ số giãn HUD & font (1 ≈ điện thoại 390×844).
 */
export function applyLayout() {
  const vw = document.documentElement.clientWidth;
  // visualViewport không nhảy theo thanh địa chỉ của Safari / WebView iOS
  const vh = Math.round(window.visualViewport?.height ?? window.innerHeight);
  const landscape = vw > vh;
  const touch = matchMedia('(pointer: coarse)').matches;
  const short = landscape && vh < 500;
  const wide = short || (landscape && vw >= 900 && vh >= 600 && (touch || vw <= 1024));
  const frameW = wide || vw / vh <= 0.85 ? vw : Math.min(vw, Math.max(400, Math.round(vh * 0.66)));
  const u = wide
    ? Math.max(0.82, Math.min(1.2, vh / 800))
    : Math.max(0.82, Math.min(1.7, Math.min(frameW / 390, vh / 780)));
  const root = document.documentElement;
  root.dataset.layout = wide ? 'wide' : 'tall';
  root.dataset.short = String(short);
  root.style.setProperty('--frame-w', `${frameW}px`);
  root.style.setProperty('--app-vh', `${vh}px`);
  root.style.setProperty('--u', u.toFixed(3));
}

export function watchLayout() {
  applyLayout();
  addEventListener('resize', applyLayout);
  addEventListener('orientationchange', applyLayout);
  window.visualViewport?.addEventListener('resize', applyLayout);
}

export function vibrate(enabled: boolean, pattern: number | number[]) {
  // iOS Safari không có navigator.vibrate: trả false để nơi gọi rung hình thay thế
  if (!('vibrate' in navigator)) return false;
  if (enabled && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  return true;
}
