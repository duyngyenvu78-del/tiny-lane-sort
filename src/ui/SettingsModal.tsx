import { useState } from 'react';
import { IconGlobe, IconHome, IconMap } from '../components/Icons';
import { ads } from '../game/ads';
import { audio } from '../game/audio';
import type { SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { NATIVE_NAMES } from '../i18n/detectLocale';
import { LeaveConfirm } from './LeaveConfirm';
import { Modal } from './Modal';

interface Props {
  save: SaveData;
  update(patch: Partial<SaveData>): void;
  onClose(): void;
  onLanguage(): void;
  onReset(): void;
  /** chỉ có khi đang trong màn chơi */
  onRestart?(): void;
  onMap?(): void;
  onHome?(): void;
  onIntro(): void;
  /** đã thao tác trong màn: rời đi phải hỏi lại */
  dirty?: boolean;
  /** tên tầng đang chơi */
  place?: string;
}

export function SettingsModal({ save, update, onClose, onLanguage, onReset, onRestart, onMap, onHome, onIntro, dirty, place }: Props) {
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
  const [leaving, setLeaving] = useState<'home' | 'intro' | null>(null);
  const leave = (to: 'home' | 'intro') => (to === 'home' ? onHome?.() : onIntro());
  if (leaving) {
    return <LeaveConfirm title={leaving === 'home' ? t('home.confirm') : t('intro.replay')} onStay={() => setLeaving(null)} onLeave={() => leave(leaving)} />;
  }
  const ask = (to: 'home' | 'intro') => (dirty ? setLeaving(to) : leave(to));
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
      {!onRestart && (
        <div className="row">
          <span>{t('settings.mode')}</span>
          <span className="seg">
            {(['chill', 'rush'] as const).map((m) => (
              <button key={m} className={save.mode === m ? 'on' : ''} onClick={() => update({ mode: m })}>
                {t(`mode.${m}`)}
              </button>
            ))}
          </span>
        </div>
      )}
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
      {onRestart ? (
        <div className="stack">
          <button className="btn3d btn-primary wide" onClick={onRestart}>{t('settings.restart')}</button>
          <button className="btn3d wide go-map" onClick={onMap}>
            <IconMap /> {t('result.map')}
          </button>
          <button className="btn3d wide go-home" onClick={() => ask('home')}>
            <IconHome /> {t('home.title')}
          </button>
          <button className="btn3d wide replay-intro" onClick={() => ask('intro')}>{t('intro.replay')}</button>
        </div>
      ) : confirming ? (
        <div className="stack">
          <p className="note">{t('settings.resetConfirm')}</p>
          <button className="btn3d btn-primary wide" onClick={() => { onReset(); setConfirming(false); }}>{t('common.ok')}</button>
          <button className="btn3d wide" onClick={() => setConfirming(false)}>{t('common.cancel')}</button>
        </div>
      ) : (
        <div className="stack">
          <button className="btn3d wide" onClick={() => { update({ tutorialDone: false }); onClose(); }}>{t('settings.tutorial')}</button>
          <button className="btn3d wide replay-intro" onClick={onIntro}>{t('intro.replay')}</button>
          <button className="btn3d wide" onClick={() => setConfirming(true)}>{t('settings.reset')}</button>
        </div>
      )}
    </Modal>
  );
}
