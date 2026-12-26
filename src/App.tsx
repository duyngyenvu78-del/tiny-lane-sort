import { useCallback, useEffect, useState } from 'react';
import { ads, type Placement } from './game/ads';
import { audio } from './game/audio';
import { BUILDINGS, DESIGNED_LEVELS } from './game/buildings';
import { clearSave, defaultSave, loadSave, writeSave } from './game/storage';
import type { SaveData } from './game/types';
import { useI18n } from './i18n';
import { Backdrop } from './ui/Backdrop';
import { BuildingMap, isUnlocked } from './ui/BuildingMap';
import { IntroScreen } from './ui/IntroScreen';
import { LanguageModal } from './ui/LanguageModal';
import { PlayScreen } from './ui/PlayScreen';
import { RotateHint } from './ui/RotateHint';
import { SettingsModal } from './ui/SettingsModal';
import { SplashScreen } from './ui/SplashScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = { name: 'splash' } | { name: 'intro' } | { name: 'title' } | { name: 'map' } | { name: 'play'; index: number; run: number };

// ?intro=1: mỗi lần tải đều đi qua Splash → Intro (để test)
const forceIntro = new URLSearchParams(location.search).get('intro') === '1';

export function App() {
  const { t } = useI18n();
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: 'splash' });
  const [modal, setModal] = useState<'lang' | 'settings' | null>(null);
  const [adShowing, setAdShowing] = useState<Placement | null>(null);

  const update = useCallback((patch: Partial<SaveData> | ((s: SaveData) => Partial<SaveData>)) => {
    setSave((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  }, []);

  useEffect(() => writeSave(save), [save]);
  useEffect(() => audio.configure(save.sound, save.music), [save.sound, save.music]);
  useEffect(() => {
    ads.onStubOverlay(setAdShowing);
    const unlock = () => audio.unlock();
    const visibility = () => audio.visibility();
    // iOS WebKit: mở khóa AudioContext ngay cú chạm đầu tiên
    const gestures = ['pointerdown', 'pointerup', 'touchend'] as const;
    for (const g of gestures) addEventListener(g, unlock, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    return () => {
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

  const bonus = async () => {
    const cleared = Object.keys(save.stars).length;
    // chưa dọn đủ một tòa: mở tầng thưởng bằng quảng cáo (stub)
    if (cleared >= 3 || (await ads.showRewarded('bonusFloor'))) play(bonusIndex);
  };

  const reset = () => {
    clearSave();
    setSave(defaultSave());
  };

  return (
    <div className="stage" data-building={building}>
      <Backdrop building={building} />
      <div className="frame">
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
            onSound={() => update({ sound: !save.sound, music: !save.sound })}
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
            onNext={() => play(screen.index + 1)}
            onMap={() => setScreen({ name: 'map' })}
          />
        )}
        <RotateHint />
        {modal === 'settings' && (
          <SettingsModal save={save} update={update} onClose={() => setModal(null)} onLanguage={() => setModal('lang')} onReset={reset} onIntro={showIntro} />
        )}
        {modal === 'lang' && <LanguageModal onClose={() => setModal(null)} />}
        {adShowing && (
          <div className="scrim scrim-ad" role="alert">
            <div className="modal">
              <h2>{t('ad.title')}</h2>
              <p className="note">{t('ad.wait')}</p>
              <div className="ad-bar" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
