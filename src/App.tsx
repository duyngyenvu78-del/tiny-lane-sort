import { useCallback, useEffect, useRef, useState } from 'react';
import { afterAd, ads, canShowInterstitial, type Placement } from './game/ads';
import { audio, type TrackId } from './game/audio';
import { buildingOf, ENDLESS } from './game/mergeChains';
import type { ShopId } from './game/mergeTypes';
import { clearSave, defaultSave, loadSave, writeSave } from './game/storage';
import type { SaveData } from './game/types';
import { useI18n } from './i18n';
import { AdBanner, useBanner } from './ui/AdBanner';
import { AdDebug } from './ui/AdDebug';
import { AdOverlay } from './ui/AdOverlay';
import { Backdrop } from './ui/Backdrop';
import { BuildingMap, isOpen } from './ui/BuildingMap';
import { IntroScreen } from './ui/IntroScreen';
import { LanguageModal } from './ui/LanguageModal';
import { PlayScreen } from './ui/PlayScreen';
import { RotateHint } from './ui/RotateHint';
import { SettingsModal } from './ui/SettingsModal';
import { ShopModal, type ShopTab } from './ui/ShopModal';
import { applyPerks } from './game/perks';
import { SplashScreen } from './ui/SplashScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = { name: 'splash' } | { name: 'intro' } | { name: 'title' } | { name: 'map' } | { name: 'play'; run: number } | { name: 'practice'; run: number; back: 'title' | 'play' };

// ?intro=1: mỗi lần tải đều đi qua Splash → Intro (để test)
const forceIntro = new URLSearchParams(location.search).get('intro') === '1';

/** màn chơi trên bản nháp trắng (giữ âm thanh và đồ trang trí đang dùng) */
function Practice({ save, overlay, onLanguage, onEnd }: { save: SaveData; overlay: boolean; onLanguage(): void; onEnd(): void }) {
  const [draft, setDraft] = useState<SaveData>(() => {
    const { musicEnabled, musicVolume, sfxEnabled, sfxVolume, haptics, equippedAccessory, equippedFrame, equippedTapFx, boardSkin, removeAds } = save;
    return { ...defaultSave(), musicEnabled, musicVolume, sfxEnabled, sfxVolume, haptics, equippedAccessory, equippedFrame, equippedTapFx, boardSkin, removeAds };
  });
  const update = useCallback((patch: Partial<SaveData> | ((s: SaveData) => Partial<SaveData>)) => {
    setDraft((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  }, []);
  const none = () => {};
  return (
    <PlayScreen
      practice
      save={draft}
      update={update}
      overlay={overlay}
      onLanguage={onLanguage}
      onFtueEnd={onEnd}
      onReset={none}
      onMap={none}
      onHome={onEnd}
      onIntro={none}
      onShop={none}
      onTutorial={none}
      onRewarded={async () => false}
      onClaimed={none}
    />
  );
}

export function App() {
  useI18n();
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: 'splash' });
  const [modal, setModal] = useState<'lang' | 'settings' | 'shop' | null>(null);
  const [shopTab, setShopTab] = useState<ShopTab>('energy');
  const openShop = (tab: ShopTab = 'energy') => {
    setShopTab(tab);
    setModal('shop');
  };
  // trần năng lượng và tốc độ hồi theo đặc quyền đã mua, áp trước khi vẽ
  applyPerks(save.perks);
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

  const play = (shop?: ShopId) => {
    if (shop !== undefined) update((s) => ({ merge: { ...s.merge, shop } }));
    setScreen({ name: 'play', run: Date.now() });
  };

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
  /** khoảng nghỉ sau hóa đơn; không bao giờ chen vào Ca 1–2 */
  const interlude = useCallback(async () => {
    const now = saveRef.current;
    if (!canShowInterstitial(now.adStats, now.merge.cleared.length + 1, now.removeAds)) return;
    if (!(await ads.showInterstitial())) return;
    update((s) => ({ adStats: { ...afterAd(s.adStats), totalInterstitialShown: s.adStats.totalInterstitialShown + 1 } }));
  }, [update]);

  const claimed = async (shop: ShopId, next: ShopId | null, watched: boolean) => {
    update((s) => ({
      adStats: { ...s.adStats, levelsSinceInterstitial: s.adStats.levelsSinceInterstitial + 1 },
      merge: { ...s.merge, shop: next ?? shop, cleared: shop === ENDLESS || s.merge.cleared.includes(shop) ? s.merge.cleared : [...s.merge.cleared, shop] },
    }));
    if (shop >= 2 && !watched) await interlude();
    if (next === null && shop !== ENDLESS) setScreen({ name: 'map' });
    else play();
  };

  const track: TrackId = screen.name === 'play' || screen.name === 'practice' ? (['morning', 'lantern', 'seaside'] as const)[buildingOf(save.merge.shop)] : 'title';
  useEffect(() => audio.setTrack(track), [track]);
  const banner = useBanner((screen.name === 'map' || screen.name === 'play') && !save.removeAds);
  /** nút loa nhanh: tắt hết / bật lại hết */
  const toggleSound = () => {
    const on = !(save.musicEnabled || save.sfxEnabled);
    audio.unlock();
    update({ musicEnabled: on, sfxEnabled: on });
  };

  /** "Xem lại hướng dẫn": bàn tập Tiệm 1 trên bản nháp, xong thì quay về chỗ cũ */
  const tutorial = () => {
    setModal(null);
    setScreen((s) => ({ name: 'practice', run: Date.now(), back: s.name === 'play' ? 'play' : 'title' }));
  };

  const reset = () => {
    clearSave();
    setSave(defaultSave());
  };

  return (
    <div className="stage" data-building={buildingOf(save.merge.shop)} data-screen={screen.name}>
      <Backdrop />
      <div className={`frame ${banner ? 'has-banner' : ''}`}>
        <div className="host">
        {screen.name === 'splash' && <SplashScreen onDone={() => setScreen(forceIntro ? { name: 'intro' } : { name: 'title' })} />}
        {screen.name === 'intro' && (
          <IntroScreen paused={modal !== null} onLanguage={() => setModal('lang')} onDone={finishIntro} />
        )}
        {screen.name === 'title' && (
          <TitleScreen
            save={save}
            onPlay={() => play()}
            onMap={() => setScreen({ name: 'map' })}
            onSound={toggleSound}
            onShop={() => openShop()}
            onCoins={() => openShop('packs')}
            onLanguage={() => setModal('lang')}
            onSettings={() => setModal('settings')}
            onIntro={showIntro}
          />
        )}
        {screen.name === 'map' && (
          <BuildingMap save={save} onBack={() => setScreen({ name: 'title' })} onPick={(shop) => isOpen(save, shop) && play(shop)} onShop={() => openShop()} onCoins={() => openShop('packs')} />
        )}
        {screen.name === 'play' && (
          <PlayScreen
            key={screen.run}
            save={save}
            update={update}
            onLanguage={() => setModal('lang')}
            onReset={reset}
            onRewarded={rewarded}
            onClaimed={(shop, next, watched) => void claimed(shop, next, watched)}
            onMap={() => setScreen({ name: 'map' })}
            onHome={() => setScreen({ name: 'title' })}
            onIntro={showIntro}
            onShop={openShop}
            overlay={modal !== null}
            onTutorial={tutorial}
          />
        )}
        {screen.name === 'practice' && (
          <Practice
            key={screen.run}
            save={save}
            onLanguage={() => setModal('lang')}
            overlay={modal !== null}
            onEnd={() => (screen.back === 'play' ? play() : setScreen({ name: 'title' }))}
          />
        )}
        <RotateHint />
        {modal === 'settings' && (
          <SettingsModal save={save} update={update} onClose={() => setModal(null)} onLanguage={() => setModal('lang')} onReset={reset} onIntro={showIntro} onTutorial={tutorial} />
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
