// STUB Rewarded Ads: chỉ mô phỏng. Khi phát hành, thay `provider` bằng AdMob / AdSense thật.
export type Placement = 'bag' | 'hint' | 'revive' | 'bonusFloor';

export interface RewardedProvider {
  show(placement: Placement): Promise<boolean>;
}

type Listener = (placement: Placement | null) => void;
let listener: Listener = () => {};

const stubProvider: RewardedProvider = {
  show: (placement) =>
    new Promise((resolve) => {
      listener(placement);
      setTimeout(() => {
        listener(null);
        resolve(true);
      }, 1400);
    }),
};

let provider: RewardedProvider = stubProvider;
let busy = false;

export const ads = {
  onStubOverlay(fn: Listener) {
    listener = fn;
  },
  setProvider(p: RewardedProvider) {
    provider = p;
  },
  async showRewarded(placement: Placement): Promise<boolean> {
    if (busy) return false;
    busy = true;
    try {
      return await provider.show(placement);
    } catch {
      return false;
    } finally {
      busy = false;
    }
  },
};
