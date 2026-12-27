// Cấu hình quảng cáo. Đổi bằng biến môi trường (xem .env.example).
//
// VITE_AD_MODE:
//   'demo'  (mặc định) quảng cáo mô phỏng, CÓ TRẢ THƯỞNG — chỉ để test, đừng phát hành bằng chế độ này
//   'admob' gọi plugin @capacitor-community/admob qua window.Capacitor.Plugins.AdMob (app Android/iOS)
//   'web'   hook trống chờ cắm SDK quảng cáo H5 (ads.setWebHooks)
//   'off'   tắt toàn bộ quảng cáo
//
// Unit ID: khi build app để TEST, điền "Test Ad Unit ID" chính thức của Google:
//   https://developers.google.com/admob/android/test-ads  (iOS: .../admob/ios/test-ads)
// Chỉ thay bằng ID thật lúc phát hành. Không tự bịa ID; để trống thì vị trí đó không hiện quảng cáo.
// VITE_ADMOB_APP_ID còn phải khai trong AndroidManifest.xml / Info.plist của dự án native.

export type AdMode = 'demo' | 'admob' | 'web' | 'off';

const env = import.meta.env;
const MODES: AdMode[] = ['demo', 'admob', 'web', 'off'];

export const AD_MODE: AdMode = MODES.includes(env.VITE_AD_MODE as AdMode) ? (env.VITE_AD_MODE as AdMode) : 'demo';

export const AD_UNITS = {
  appId: (env.VITE_ADMOB_APP_ID as string | undefined) ?? '',
  banner: (env.VITE_ADMOB_BANNER_ID as string | undefined) ?? '',
  interstitial: (env.VITE_ADMOB_INTERSTITIAL_ID as string | undefined) ?? '',
  rewarded: (env.VITE_ADMOB_REWARDED_ID as string | undefined) ?? '',
};

export const AD_RULES = {
  /** số màn đầu không bao giờ có interstitial */
  freeLevels: 2,
  minLevelsBetween: 2,
  minSecondsBetween: 90,
  dailyGifts: 5,
  /** số lượt video nạp ⚡ mỗi ngày */
  dailyRefills: 8,
  giftCoins: 60,
  giftCooldownSeconds: 30,
  demoRewardedSeconds: 5,
  demoInterstitialSeconds: 3,
  bannerHeight: 50,
};
