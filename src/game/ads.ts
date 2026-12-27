// Một mặt tiền cho mọi mạng quảng cáo + luật tần suất. Gameplay chỉ gọi `ads.*`.
import { AD_MODE, AD_RULES, AD_UNITS } from './adConfig';
import { audio } from './audio';
import type { AdConsent, AdStats } from './types';

export type Placement = 'revive' | 'doubleCoins' | 'bag' | 'hint' | 'magnet' | 'undo' | 'dailyGift' | 'shopItem' | 'coinChest' | 'bonusFloor' | 'refill' | 'bubble' | 'recharge';

export interface AdDriver {
  canReward(): boolean;
  rewarded(placement: Placement): Promise<boolean>;
  /** true nếu quảng cáo thật sự đã hiện */
  interstitial(): Promise<boolean>;
  /** bật/tắt banner; `height` báo chiều cao cần chừa (0 = không chừa) */
  banner(show: boolean, height: (px: number) => void): void;
}

// ---------- chế độ demo: giao diện do AdOverlay vẽ ----------
export interface DemoRequest {
  kind: 'rewarded' | 'interstitial';
  placement?: Placement;
  done(rewarded: boolean): void;
}
let presenter: ((req: DemoRequest | null) => void) | null = null;

const present = (kind: DemoRequest['kind'], placement?: Placement) =>
  new Promise<boolean>((resolve) => {
    if (!presenter) return resolve(false);
    presenter({
      kind,
      placement,
      done(rewarded) {
        presenter?.(null);
        resolve(rewarded);
      },
    });
  });

const demoDriver: AdDriver = {
  canReward: () => true,
  rewarded: (placement) => present('rewarded', placement),
  async interstitial() {
    await present('interstitial');
    return true;
  },
  banner: (show, height) => height(show ? AD_RULES.bannerHeight : 0),
};

// ---------- AdMob qua cầu Capacitor (không import package, build web vẫn sạch) ----------
interface Handle {
  remove(): void;
}
interface AdMobBridge {
  initialize(options?: object): Promise<void>;
  addListener(event: string, fn: (data?: unknown) => void): Handle | Promise<Handle>;
  showBanner(options: object): Promise<void>;
  removeBanner(): Promise<void>;
  prepareInterstitial(options: object): Promise<unknown>;
  showInterstitial(): Promise<void>;
  prepareRewardVideoAd(options: object): Promise<unknown>;
  showRewardVideoAd(): Promise<unknown>;
  requestConsentInfo(options?: object): Promise<{ status?: string; isConsentFormAvailable?: boolean }>;
  showConsentForm(): Promise<unknown>;
}

const bridge = (): AdMobBridge | undefined =>
  (window as unknown as { Capacitor?: { Plugins?: { AdMob?: AdMobBridge } } }).Capacitor?.Plugins?.AdMob;

let ready: Promise<void> | null = null;
let consent: AdConsent = 'unknown';
const init = (plugin: AdMobBridge) => (ready ??= plugin.initialize().catch(() => {}));
const npa = () => consent === 'limited';

/** chờ quảng cáo đóng; giá trị trả về = có nhận được sự kiện thưởng không */
async function untilClosed(plugin: AdMobBridge, show: () => Promise<unknown>, events: { reward?: string; closed: string; failed: string }) {
  const handles: Handle[] = [];
  try {
    let earned = false;
    let finish!: (v: boolean) => void;
    const done = new Promise<boolean>((resolve) => (finish = resolve));
    if (events.reward) handles.push(await plugin.addListener(events.reward, () => (earned = true)));
    handles.push(await plugin.addListener(events.closed, () => finish(events.reward ? earned : true)));
    handles.push(await plugin.addListener(events.failed, () => finish(false)));
    // promise của show chỉ kết thúc khi được thưởng, nên không chờ nó; chỉ bắt lỗi
    show().catch(() => finish(false));
    return await done;
  } finally {
    for (const h of handles) h.remove();
  }
}

let bannerQueue = Promise.resolve();
let bannerListener: Handle | undefined;
let bannerHeight: (px: number) => void = () => {};

const admobDriver: AdDriver = {
  canReward: () => !!bridge() && !!AD_UNITS.rewarded,
  async rewarded() {
    const plugin = bridge();
    if (!plugin || !AD_UNITS.rewarded) return false;
    await init(plugin);
    await plugin.prepareRewardVideoAd({ adId: AD_UNITS.rewarded, npa: npa() });
    return untilClosed(plugin, () => plugin.showRewardVideoAd(), {
      reward: 'onRewardedVideoAdReward',
      closed: 'onRewardedVideoAdDismissed',
      failed: 'onRewardedVideoAdFailedToShow',
    });
  },
  async interstitial() {
    const plugin = bridge();
    if (!plugin || !AD_UNITS.interstitial) return false;
    await init(plugin);
    await plugin.prepareInterstitial({ adId: AD_UNITS.interstitial, npa: npa() });
    return untilClosed(plugin, () => plugin.showInterstitial(), {
      closed: 'interstitialAdDismissed',
      failed: 'interstitialAdFailedToShow',
    });
  },
  banner(show, height) {
    const plugin = bridge();
    if (!plugin || !AD_UNITS.banner) return height(0);
    // xếp hàng để lệnh ẩn không chạy trước lệnh hiện còn đang dở
    bannerQueue = bannerQueue.then(async () => {
      try {
        await init(plugin);
        if (!show) {
          height(0);
          await plugin.removeBanner();
          return;
        }
        height(AD_RULES.bannerHeight);
        bannerHeight = height;
        bannerListener ??= await plugin.addListener('bannerAdSizeChanged', (size) => {
          const h = (size as { height?: number } | undefined)?.height;
          if (h) bannerHeight(h);
        });
        await plugin.showBanner({ adId: AD_UNITS.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, npa: npa() });
      } catch {
        height(0);
      }
    });
  },
};

// ---------- web H5: chờ cắm SDK ----------
let webHooks: Partial<AdDriver> = {};
const webDriver: AdDriver = {
  canReward: () => !!webHooks.rewarded,
  rewarded: async (p) => (webHooks.rewarded ? webHooks.rewarded(p) : false),
  interstitial: async () => (webHooks.interstitial ? webHooks.interstitial() : false),
  banner: (show, height) => (webHooks.banner ? webHooks.banner(show, height) : height(0)),
};

const offDriver: AdDriver = {
  canReward: () => false,
  rewarded: async () => false,
  interstitial: async () => false,
  banner: (_, height) => height(0),
};

const driver: AdDriver = { demo: demoDriver, admob: admobDriver, web: webDriver, off: offDriver }[AD_MODE];

// ---------- khóa & tạm dừng game ----------
let showing = false;
const watchers = new Set<() => void>();
const emit = () => watchers.forEach((fn) => fn());

/** đồng hồ Rush, nhạc nền và thao tác chạm đều dừng theo cờ này */
export function pauseGameForAd() {
  showing = true;
  audio.setAdPlaying(true);
  emit();
}
export function resumeGameAfterAd() {
  showing = false;
  audio.setAdPlaying(false);
  emit();
}

async function guarded(run: () => Promise<boolean>): Promise<boolean> {
  if (showing) return false; // chống bấm đúp
  pauseGameForAd();
  try {
    return await run();
  } catch {
    return false;
  } finally {
    resumeGameAfterAd();
  }
}

export const ads = {
  mode: AD_MODE,
  isShowingAd: () => showing,
  subscribe(fn: () => void) {
    watchers.add(fn);
    return () => void watchers.delete(fn);
  },
  onPresent(fn: typeof presenter) {
    presenter = fn;
  },
  setWebHooks(hooks: Partial<AdDriver>) {
    webHooks = hooks;
  },
  canReward: () => driver.canReward(),
  showRewarded: (placement: Placement) => guarded(() => driver.rewarded(placement)),
  showInterstitial: () => guarded(() => driver.interstitial()),
  banner: (show: boolean, height: (px: number) => void) => driver.banner(show, height),
  setConsent(value: AdConsent) {
    consent = value;
  },
  /** AdMob: mở hộp thoại UMP nếu khu vực yêu cầu. Chế độ khác: không làm gì. */
  async requestConsent() {
    const plugin = AD_MODE === 'admob' ? bridge() : undefined;
    if (!plugin) return false;
    try {
      const info = await plugin.requestConsentInfo();
      if (info.isConsentFormAvailable) await plugin.showConsentForm();
      return true;
    } catch {
      return false;
    }
  },
};

// ---------- luật tần suất ----------
export const today = (now = Date.now()) => new Date(now).toLocaleDateString('sv');

export function interstitialWait(stats: AdStats, now = Date.now()) {
  return {
    seconds: Math.max(0, Math.ceil(AD_RULES.minSecondsBetween - (now - stats.lastInterstitialAt) / 1000)),
    levels: Math.max(0, AD_RULES.minLevelsBetween - stats.levelsSinceInterstitial),
  };
}

export function canShowInterstitial(stats: AdStats, completedLevels: number, removeAds: boolean, now = Date.now()): boolean {
  if (removeAds || AD_MODE === 'off' || completedLevels < AD_RULES.freeLevels) return false;
  const wait = interstitialWait(stats, now);
  return wait.seconds === 0 && wait.levels === 0;
}

/** sau bất kỳ quảng cáo nào: đếm lại từ đầu để không bao giờ có hai quảng cáo nối nhau */
export const afterAd = (stats: AdStats, now = Date.now()): AdStats => ({ ...stats, lastInterstitialAt: now, levelsSinceInterstitial: 0 });

export function giftState(stats: AdStats, now = Date.now()) {
  const used = stats.rewardedDate === today(now) ? stats.rewardedToday : 0;
  return {
    used,
    left: Math.max(0, AD_RULES.dailyGifts - used),
    wait: used ? Math.max(0, Math.ceil(AD_RULES.giftCooldownSeconds - (now - stats.lastGiftAt) / 1000)) : 0,
  };
}
