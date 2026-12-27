import { useState } from 'react';
import { IconGlobe, IconHome, IconMap } from '../components/Icons';
import { ads } from '../game/ads';
import { audio } from '../game/audio';
import type { SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { NATIVE_NAMES } from '../i18n/detectLocale';
import { Modal } from './Modal';

interface Props {
  save: SaveData;
  update(patch: Partial<SaveData>): void;
  onClose(): void;
  onLanguage(): void;
  onReset(): void;
  /** chỉ có khi đang trong màn chơi */
  onMap?(): void;
  onHome?(): void;
  onIntro(): void;
  /** chạy lại hướng dẫn 15 giây trên bàn tập */
  onTutorial(): void;
  /** tên tầng đang chơi */
  place?: string;
}

export function SettingsModal({ save, update, onClose, onLanguage, onReset, onMap, onHome, onIntro, onTutorial, place }: Props) {
  const { t, lang } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const toggle = (key: 'musicEnabled' | 'sfxEnabled' | 'haptics', label: string) => (
    <button className="row" role="switch" aria-checked={save[key]} data-set={key} onClick={() => update({ [key]: !save[key] })}>
      <span>{label}</span>
      <span className={`switch ${save[key] ? 'switch-on' : ''}`} />
    </button>
  );
  const volume = (key: 'musicVolume' | 'sfxVolume', on: boolean, label: string) => (
    <input
      className="volume"
      type="range"
      min="0"
      max="100"
      step="5"
      value={Math.round(save[key] * 100)}
      disabled={!on}
      aria-label={t('settings.volume', { name: label })}
      onChange={(e) => update({ [key]: Number(e.target.value) / 100 })}
      onPointerUp={() => key === 'sfxVolume' && audio.combo(4)}
    />
  );
  return (
    <Modal title={t('settings.title')} onClose={onClose}>
      {place && <p className="place-name">{place}</p>}
      <div className="audio-block">
        {toggle('musicEnabled', t('settings.music'))}
        {volume('musicVolume', save.musicEnabled, t('settings.music'))}
      </div>
      <div className="audio-block">
        {toggle('sfxEnabled', t('settings.sfx'))}
        {volume('sfxVolume', save.sfxEnabled, t('settings.sfx'))}
      </div>
      {toggle('haptics', t('settings.haptics'))}
      <button className="row" onClick={onLanguage}>
        <span>{t('settings.language')}</span>
        <span className="inline">
          <IconGlobe /> {NATIVE_NAMES[lang]}
        </span>
      </button>
      <button className="row privacy-row" aria-expanded={privacy} onClick={() => setPrivacy(!privacy)}>
        <span>{t('settings.privacy')}</span>
        <span>{privacy ? '▴' : '▾'}</span>
      </button>
      {privacy && (
        <div className="stack">
          <p className="note">{t('privacy.note')}</p>
          {(['personalized', 'limited'] as const).map((v) => (
            <button key={v} className={`btn3d wide ${save.adConsent === v ? 'btn-on' : ''}`} onClick={() => update({ adConsent: v })}>
              {t(`privacy.${v}`)}
            </button>
          ))}
          {ads.mode === 'admob' && (
            <button className="btn3d wide" onClick={() => void ads.requestConsent()}>
              {t('privacy.manage')}
            </button>
          )}
        </div>
      )}
      {onHome ? (
        <div className="stack">
          <button className="btn3d wide go-map" onClick={onMap}>
            <IconMap /> {t('result.map')}
          </button>
          <button className="btn3d wide go-home" onClick={onHome}>
            <IconHome /> {t('home.title')}
          </button>
          <button className="btn3d wide replay-ftue" onClick={onTutorial}>{t('settings.tutorial')}</button>
          <button className="btn3d wide replay-intro" onClick={onIntro}>{t('intro.replay')}</button>
        </div>
      ) : confirming ? (
        <div className="stack">
          <p className="note">{t('settings.resetConfirm')}</p>
          <button className="btn3d btn-primary wide" onClick={() => { onReset(); setConfirming(false); }}>{t('common.ok')}</button>
          <button className="btn3d wide" onClick={() => setConfirming(false)}>{t('common.cancel')}</button>
        </div>
      ) : (
        <div className="stack">
          <button className="btn3d wide replay-ftue" onClick={onTutorial}>{t('settings.tutorial')}</button>
          <button className="btn3d wide replay-intro" onClick={onIntro}>{t('intro.replay')}</button>
          <button className="btn3d wide" onClick={() => setConfirming(true)}>{t('settings.reset')}</button>
        </div>
      )}
    </Modal>
  );
}
