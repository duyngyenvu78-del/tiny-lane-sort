import { useState } from 'react';
import { IconGlobe } from '../components/Icons';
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
  onRestart?(): void;
  onMap?(): void;
  /** không có khi đang chơi, để khỏi mất màn đang dở */
  onIntro?(): void;
}

export function SettingsModal({ save, update, onClose, onLanguage, onReset, onRestart, onMap, onIntro }: Props) {
  const { t, lang } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const toggle = (key: 'sound' | 'music' | 'haptics') => (
    <button className="row" role="switch" aria-checked={save[key]} onClick={() => update({ [key]: !save[key] })}>
      <span>{t(`settings.${key}`)}</span>
      <span className={`switch ${save[key] ? 'switch-on' : ''}`} />
    </button>
  );
  return (
    <Modal title={t('settings.title')} onClose={onClose}>
      {toggle('sound')}
      {toggle('music')}
      {toggle('haptics')}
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
      {onRestart ? (
        <div className="stack">
          <button className="btn3d btn-primary wide" onClick={onRestart}>{t('settings.restart')}</button>
          <button className="btn3d wide" onClick={onMap}>{t('result.map')}</button>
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
