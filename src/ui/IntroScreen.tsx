// 3 thẻ giới thiệu: vuốt, chấm trang, nút Tiếp/Quay lại, phím mũi tên.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { IconGlobe } from '../components/Icons';
import { audio } from '../game/audio';
import type { GameMode } from '../game/types';
import { useI18n } from '../i18n';
import { NATIVE_NAMES } from '../i18n/detectLocale';
import { stickerUrl } from '../render/spriteAtlas';
import { BuildingsArt, DrawerArt, ShineArt } from './introArt';

const PAGES = 3;
const LEAVE_MS = 260;
const STICKERS = [
  ['bakery-2', 'fruits-3'],
  ['sweets-1', 'drinks-1'],
  ['plants-2', 'sea-1'],
];

interface Props {
  mode: GameMode;
  /** có modal đang mở thì không nhận phím */
  paused: boolean;
  onMode(m: GameMode): void;
  onLanguage(): void;
  onDone(): void;
}

export function IntroScreen({ mode, paused, onMode, onLanguage, onDone }: Props) {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(0);
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const swipe = useRef<{ x: number; id: number; active: boolean } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const go = (n: number) => {
    const to = Math.max(0, Math.min(PAGES - 1, n));
    if (to !== page) audio.boing();
    setPage(to);
  };
  const next = () => (page === PAGES - 1 ? setLeaving(true) : go(page + 1));

  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => done.current(), LEAVE_MS);
    return () => clearTimeout(id);
  }, [leaving]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(page + 1);
      else if (e.key === 'ArrowLeft') go(page - 1);
      // Enter trên nút đã tự bấm nút đó
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) next();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const onDown = (e: PointerEvent) => {
    swipe.current = { x: e.clientX, id: e.pointerId, active: false };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    // chỉ giữ con trỏ khi đã thực sự kéo, để nút trong thẻ vẫn bấm được
    if (!s.active && Math.abs(dx) > 8) {
      s.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (s.active) setDrag((page === 0 && dx > 0) || (page === PAGES - 1 && dx < 0) ? dx * 0.3 : dx);
  };
  const onUp = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    setDrag(0);
    if (!s?.active || e.type === 'pointercancel') return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 48) go(page + (dx < 0 ? 1 : -1));
  };

  return (
    <div className={`intro screen ${leaving ? 'leaving' : ''}`}>
      {[0, 1, 2].map((i) => (
        <div key={i} className={`intro-bg bg-${i + 1} ${i === page ? 'on' : ''}`} />
      ))}
      <div className="sunburst" />
      {STICKERS[page].map((id, i) => (
        <img key={id} className={`intro-sticker s${i}`} src={stickerUrl(id)} alt="" />
      ))}
      <div className="intro-top">
        <button className="btn-round lang-btn" onClick={onLanguage} aria-label={t('lang.title')}>
          <IconGlobe />
          <span>{NATIVE_NAMES[lang]}</span>
        </button>
        <button className="btn-round skip-btn" onClick={() => setLeaving(true)}>
          {t('intro.skip')}
        </button>
      </div>

      <div className="intro-view" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className={`intro-track ${drag ? 'dragging' : ''}`} style={{ transform: `translate3d(calc(${-page * 100}% + ${drag}px), 0, 0)` }}>
          {([1, 2, 3] as const).map((n, i) => (
            <section key={n} className={`intro-card ${i === page ? 'on' : ''}`} inert={i !== page} data-card={n}>
              <div className="card-frame">
                {n === 1 && <BuildingsArt active={page === 0} />}
                {n === 1 && ([1, 2, 3] as const).map((k) => (
                  <span key={k} className={`bubble bubble-${k}`}>{t(`intro.bubble${k}`)}</span>
                ))}
                {n === 2 && <DrawerArt active={page === 1} />}
                {n === 2 && <span className="tap-hint">{t('intro.tapDemo')}</span>}
                {n === 3 && <ShineArt active={page === 2} />}
              </div>
              {n === 1 && (
                <div className="intro-moods">
                  <span>{t('intro.mood1')}</span>
                  <span>{t('intro.mood2')}</span>
                  <span>{t('intro.mood3')}</span>
                </div>
              )}
              <h2>{t(`intro.title${n}`)}</h2>
              <p>{t(`intro.text${n}`)}</p>
              {n === 3 && (
                <div className="modes candy-toggle" data-mode={mode}>
                  {(['chill', 'rush'] as const).map((m) => (
                    <button key={m} className={`btn3d ${mode === m ? 'btn-on' : ''}`} aria-pressed={mode === m} onClick={() => onMode(m)}>
                      <b>{t(`mode.${m}`)}</b>
                      <small>{t(`mode.${m}Desc`)}</small>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>

      <div className="intro-dots">
        {[0, 1, 2].map((i) => (
          <button key={i} className={i === page ? 'on' : ''} aria-label={`${i + 1} / ${PAGES}`} aria-current={i === page} onClick={() => go(i)}>
            <i />
          </button>
        ))}
      </div>
      <div className="intro-nav">
        <button className="btn3d back-btn" disabled={page === 0} onClick={() => go(page - 1)}>
          {t('intro.back')}
        </button>
        <button className={`btn3d next-btn ${page === PAGES - 1 ? 'btn-primary' : ''}`} onClick={next}>
          {page === PAGES - 1 ? t('intro.enter') : t('intro.next')}
        </button>
      </div>
    </div>
  );
}
