import { regionName, setAutoLang, setLang, useI18n } from '../i18n';
import { LANGS, NATIVE_NAMES } from '../i18n/detectLocale';
import { Modal } from './Modal';

export function LanguageModal({ onClose }: { onClose(): void }) {
  const { t, lang, country, source } = useI18n();
  return (
    <Modal title={t('lang.title')} onClose={onClose}>
      <p className="note">{t('lang.region', { region: regionName(country) })}</p>
      <div className="lang-grid">
        {LANGS.map((l) => (
          <button key={l} lang={l} className={`btn3d ${l === lang ? 'btn-on' : ''}`} aria-pressed={l === lang} onClick={() => setLang(l)}>
            {NATIVE_NAMES[l]}
          </button>
        ))}
      </div>
      <button className={`btn3d wide ${source !== 'storage' ? 'btn-on' : ''}`} onClick={setAutoLang}>
        {t('lang.auto')}
      </button>
    </Modal>
  );
}
