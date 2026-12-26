import { useCallback, useEffect, useRef, useState } from 'react';
import { afterAd, ads, canShowInterstitial, type Placement } from './game/ads';
import { audio, type TrackId } from './game/audio';
import { BUILDINGS, DESIGNED_LEVELS } from './game/buildings';
import { UNLOCK_PRICE } from './game/prices';
import { clearSave, defaultSave, loadSave, writeSave } from './game/storage';
import type { SaveData } from './game/types';
import { useI18n } from './i18n';
import { AdBanner, useBanner } from './ui/AdBanner';
import { AdDebug } from './ui/AdDebug';
import { AdOverlay } from './ui/AdOverlay';
import { Backdrop } from './ui/Backdrop';
import { BuildingMap, isUnlocked } from './ui/BuildingMap';
import { IntroScreen } from './ui/IntroScreen';
import { LanguageModal } from './ui/LanguageModal';
import { PlayScreen } from './ui/PlayScreen';
import { RotateHint } from './ui/RotateHint';
import { SettingsModal } from './ui/SettingsModal';
import { ShopModal, type ShopTab } from './ui/ShopModal';
import { SplashScreen } from './ui/SplashScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = { name: 'splash' } | { name: 'intro' } | { name: 'title' } | { name: 'map' } | { name: 'play'; index: number; run: number };

// ?intro=1: mỗi lần tải đều đi qua Splash → Intro (để test)
const forceIntro = new URLSearchParams(location.search).get('intro') === '1';

export function App() {
  useI18n();
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: 'splash' });
  const [modal, setModal] = useState<'lang' | 'settings' | 'shop' | null>(null);
  const [shopTab, setShopTab] = useState<ShopTab>('boosters');
  const openShop = (tab: ShopTab = 'boosters') => {
    setShopTab(tab);
    setModal('shop');
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  const update = useCallback((patch: Partial<SaveData> | ((s: SaveData) => Partial<SaveData>)) => {
    setSave((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  }, []);

  useEffect(() => writeSave(save), [save]);
  useEffect(
    () => audio.configure(save),
    [save.musicEnabled, save.musicVolume, save.sfxEnabled, save.sfxVolume],
  );
  useEffect(() => ads.setConsent(save.adConsent), [save.adConsent]);
  useEffect(() => {
    // cửa hậu cho kiểm tra âm thanh
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __audio?: unknown }).__audio = audio;
  }, []);
  useEffect(() => {
    const unlock = () => audio.unlock();
    const visibility = () => audio.visibility();
    const pagehide = () => audio.visibility(true);
    // mọi nút kẹo đều "tách" một tiếng
    const click = (e: Event) => {
      if ((e.target as Element).closest?.('button:not(:disabled)')) audio.click();
    };
    // iOS WebKit: mở khóa AudioContext ngay cú chạm đầu tiên
    const gestures = ['pointerdown', 'pointerup', 'touchend'] as const;
    for (const g of gestures) addEventListener(g, unlock, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    addEventListener('pagehide', pagehide);
    addEventListener('pageshow', visibility);
    addEventListener('click', click);
    return () => {
      removeEventListener('pagehide', pagehide);
      removeEventListener('pageshow', visibility);
      removeEventListener('click', click);
      for (const g of gestures) removeEventListener(g, unlock);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  const showIntro = () => {
    setModal(null);
    setScreen({ name: 'intro' });
  };
  const finishIntro = () => {
    update({ hasSeenIntro: true });
    setScreen({ name: 'title' });
  };

  const play = (index: number) => setScreen({ name: 'play', index, run: Date.now() });
  const nextIndex = Array.from({ length: DESIGNED_LEVELS }, (_, i) => i).find((i) => !save.stars[i]);
  const bonusIndex = DESIGNED_LEVELS + Object.keys(save.stars).filter((k) => Number(k) >= DESIGNED_LEVELS).length;
  const current = nextIndex ?? bonusIndex;
  const building = screen.name === 'play' ? Math.floor(screen.index / 3) % BUILDINGS.length : Math.floor(current / 3) % BUILDINGS.length;

  /** xem quảng cáo có thưởng; true = được cộng thưởng */
  const rewarded = useCallback(
    async (placement: Placement) => {
      if (ads.isShowingAd() || !ads.canReward()) return false;
      const ok = await ads.showRewarded(placement);
      // xem xong (hay đóng sớm) đều đẩy lùi interstitial
      update((s) => ({ adStats: { ...afterAd(s.adStats), totalRewardedWatched: s.adStats.totalRewardedWatched + (ok ? 1 : 0) } }));
      return ok;
    },
    [update],
  );
  const levelEnd = useCallback(
    () => update((s) => ({ adStats: { ...s.adStats, levelsSinceInterstitial: s.adStats.levelsSinceInterstitial + 1 } })),
    [update],
  );
  /** khoảng nghỉ giữa hai màn (bấm Tầng tiếp / Chơi lại) */
  const interlude = useCallback(async () => {
    const now = saveRef.current;
    if (!canShowInterstitial(now.adStats, Object.keys(now.stars).length, now.removeAds)) return;
    if (!(await ads.showInterstitial())) return;
    update((s) => ({ adStats: { ...afterAd(s.adStats), totalInterstitialShown: s.adStats.totalInterstitialShown + 1 } }));
  }, [update]);

  const leaving = useRef(false);
  /** rời màn kết quả: khoá tới khi xong để bấm đúp không nhảy màn sau lưng quảng cáo */
  const moveOn = async (index: number) => {
    if (leaving.current) return;
    leaving.current = true;
    await interlude();
    leaving.current = false;
    play(index);
  };

  const bonus = async () => {
    const cleared = Object.keys(save.stars).length;
    // chưa dọn đủ một tòa: mở tầng thưởng bằng quảng cáo (nếu có)
    if (cleared >= 3 || !ads.canReward() || (await rewarded('bonusFloor'))) play(bonusIndex);
  };

  const track: TrackId = screen.name === 'play' ? (['morning', 'lantern', 'seaside'] as const)[building] : 'title';
  useEffect(() => audio.setTrack(track), [track]);
  const banner = useBanner((screen.name === 'map' || screen.name === 'play') && !save.removeAds);
  /** nút loa nhanh: tắt hết / bật lại hết */
  const toggleSound = () => {
    const on = !(save.musicEnabled || save.sfxEnabled);
    audio.unlock();
    update({ musicEnabled: on, sfxEnabled: on });
  };

  const reset = () => {
    clearSave();
    setSave(defaultSave());
  };

  return (
    <div className="stage" data-building={building}>
      <Backdrop building={building} />
      <div className={`frame ${banner ? 'has-banner' : ''}`}>
        <div className="host">
        {screen.name === 'splash' && <SplashScreen onDone={() => setScreen(forceIntro || !save.hasSeenIntro ? { name: 'intro' } : { name: 'title' })} />}
        {screen.name === 'intro' && (
          <IntroScreen mode={save.mode} paused={modal !== null} onMode={(mode) => update({ mode })} onLanguage={() => setModal('lang')} onDone={finishIntro} />
        )}
        {screen.name === 'title' && (
          <TitleScreen
            save={save}
            levelIndex={current}
            onPlay={() => play(current)}
            onMap={() => setScreen({ name: 'map' })}
            onMode={(mode) => update({ mode })}
            onSound={toggleSound}
            onShop={() => openShop()}
            onLanguage={() => setModal('lang')}
            onSettings={() => setModal('settings')}
            onIntro={showIntro}
          />
        )}
        {screen.name === 'map' && (
          <BuildingMap
            save={save}
            onBack={() => setScreen({ name: 'title' })}
            onPick={(i) => isUnlocked(save, i) && play(i)}
            onBonus={bonus}
            onMode={(mode) => update({ mode })}
            onShop={() => openShop()}
            onUnlock={(i) => update((s) => (s.coins < UNLOCK_PRICE || isUnlocked(s, i) ? {} : { coins: s.coins - UNLOCK_PRICE, unlockedEarly: [...s.unlockedEarly, i] }))}
            onEarn={() => openShop('coins')}
          />
        )}
        {screen.name === 'play' && (
          <PlayScreen
            key={`${screen.index}-${screen.run}`}
            index={screen.index}
            save={save}
            update={update}
            onLanguage={() => setModal('lang')}
            onReset={reset}
            onReplay={() => play(screen.index)}
            onNext={() => void moveOn(screen.index + 1)}
            onRetry={() => void moveOn(screen.index)}
            onRewarded={rewarded}
            onLevelEnd={levelEnd}
            onSound={toggleSound}
            onMap={() => setScreen({ name: 'map' })}
            onHome={() => setScreen({ name: 'title' })}
            onIntro={showIntro}
            onShop={openShop}
            overlay={modal !== null}
          />
        )}
        <RotateHint />
        {modal === 'settings' && (
          <SettingsModal save={save} update={update} onClose={() => setModal(null)} onLanguage={() => setModal('lang')} onReset={reset} onIntro={showIntro} />
        )}
        {modal === 'shop' && <ShopModal save={save} initialTab={shopTab} update={update} onRewarded={rewarded} onClose={() => setModal(null)} />}
        {modal === 'lang' && <LanguageModal onClose={() => setModal(null)} />}
        </div>
        <AdBanner height={banner} />
      </div>
      <AdOverlay />
      <AdDebug save={save} update={update} />
    </div>
  );
}
