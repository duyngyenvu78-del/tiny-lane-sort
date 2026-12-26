import { useEffect, useRef } from 'react';
import { IconGear, IconGift, IconGlobe, IconHelp, IconMap, IconPlay, IconSound } from '../components/Icons';
import { audio } from '../game/audio';
import { makeLevel, WORLD_H, WORLD_W } from '../game/buildings';
import type { GameMode, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { drawMotes, drawRoomMood, drawRoomStatic } from '../render/roomThemes';
import { sprite } from '../render/spriteAtlas';
import { CoinPill } from './CoinPill';
import { Logo } from './Logo';

const VERSION = 'v1.0';
const CREW = ['fox', 'cat', 'bunny'] as const;

/** diorama sống: phòng zoom cận, mascot đi lại nhún nhảy, ngăn kéo hé sáng nhấp nháy */
function Diorama({ levelIndex, accessory }: { levelIndex: number; accessory: SaveData['equippedAccessory'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const level = makeLevel(levelIndex);
    const loose = level.items.filter((i) => !i.hiddenInsideContainerId);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dpr = dprCap();
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const t = still ? 0 : now;
      const s = Math.max(w / WORLD_W, h / WORLD_H) * (1.08 + Math.sin(t / 5200) * 0.04);
      const k = s * dpr;
      g.setTransform(k, 0, 0, k, dpr * ((w - WORLD_W * s) / 2 + Math.sin(t / 3900) * 10), dpr * (h - WORLD_H * s) * 0.45);
      drawRoomStatic(g, level.theme);
      drawRoomMood(g, level.theme, 1, t);
      drawMotes(g, level.theme, t, 8);

      // diễn viên xếp theo dải trống giữa bảng hiệu và cụm nút (toạ độ CSS px)
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const host = cv.parentElement!;
      const top = host.querySelector<HTMLElement>('.title-head')!;
      const low = host.querySelector<HTMLElement>('.title-bottom')!;
      const from = top.offsetTop + top.offsetHeight;
      const to = Math.max(from + 80, low.offsetTop);
      // phủ sáng dịu sau logo và sau cụm nút để chữ luôn đọc được
      const veil = (y0: number, y1: number) => {
        const grad = g.createLinearGradient(0, y0, 0, y1);
        grad.addColorStop(0, 'rgba(253,246,233,1)');
        grad.addColorStop(0.8, 'rgba(253,246,233,0.99)');
        grad.addColorStop(1, 'rgba(253,246,233,0)');
        g.fillStyle = grad;
        g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
      };
      veil(0, from + 56);
      veil(h, low.offsetTop - 36);
      const size = Math.max(56, Math.min(w * 0.28, (to - from) * 0.5, 170));
      const floor = from + (to - from) * 0.5 + size * 0.3;

      loose.slice(0, 3).forEach((it, i) => {
        const x = w * [0.42, 0.55, 0.64][i];
        const y = floor + size * [0.5, 0.62, 0.48][i];
        g.drawImage(sprite(it.itemId), x - size * 0.22, y - size * 0.22, size * 0.44, size * 0.44);
      });

      CREW.forEach((m, i) => {
        const x = w * [0.19, 0.5, 0.81][i] + Math.sin(t / 1500 + i * 2.1) * w * 0.035;
        const hop = Math.abs(Math.sin(t / 300 + i * 1.6)) * size * 0.09;
        const y = floor - size * [0.3, 0.4, 0.3][i];
        g.fillStyle = 'rgba(70,45,25,0.14)';
        g.beginPath();
        g.ellipse(x, y + size * 0.44, size * 0.3, size * 0.07, 0, 0, Math.PI * 2);
        g.fill();
        drawMascot(g, m, i === 1 ? 'cheer' : 'happy', x, y - hop, size, t, accessory);
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [levelIndex, accessory]);
  return <canvas ref={ref} className="diorama" data-accessory={accessory ?? undefined} />;
}

interface Props {
  save: SaveData;
  levelIndex: number;
  onPlay(): void;
  onMap(): void;
  onMode(m: GameMode): void;
  onSound(): void;
  onShop(): void;
  onLanguage(): void;
  onSettings(): void;
  onIntro(): void;
}

export function TitleScreen({ save, levelIndex, onPlay, onMap, onMode, onSound, onShop, onLanguage, onSettings, onIntro }: Props) {
  const { t } = useI18n();
  const started = Object.keys(save.stars).length > 0;
  return (
    <div className="title screen">
      <Diorama levelIndex={levelIndex} accessory={save.equippedAccessory} />
      <div className="title-top">
        <CoinPill coins={save.coins} onClick={onShop} />
        <span className="spacer" />
        <button className="btn-round quick-sound" onClick={onSound} aria-label={t('settings.sound')} aria-pressed={save.musicEnabled || save.sfxEnabled}>
          <IconSound off={!save.musicEnabled && !save.sfxEnabled} />
        </button>
        <button className="btn-round lang-btn" onClick={onLanguage} aria-label={t('lang.title')}>
          <IconGlobe />
        </button>
        <button className="btn-round shop-btn" onClick={onShop} aria-label={t('shop.title')}>
          <IconGift />
        </button>
        <button className="btn-round intro-btn" onClick={onIntro} aria-label={t('title.about')}>
          <IconHelp />
        </button>
        <button className="btn-round" onClick={onSettings} aria-label={t('settings.title')}>
          <IconGear />
        </button>
      </div>
      <div className="title-head">
        <div className="marquee sign">
          <Logo />
          <p>{t('title.tagline')}</p>
        </div>
      </div>
      <div className="title-bottom">
        <button
          className="btn3d btn-primary play-btn"
          onClick={() => {
            audio.unlock();
            audio.boing();
            onPlay();
          }}
        >
          <IconPlay /> {started ? t('title.continue', { n: levelIndex + 1 }) : t('title.play')}
        </button>
        <div className="title-links">
          <button className="btn3d title-map" onClick={onMap}>
            <IconMap /> {t('title.map')}
          </button>
          <div className="modes candy-toggle" data-mode={save.mode}>
            {(['chill', 'rush'] as const).map((m) => (
              <button key={m} className={`btn3d ${save.mode === m ? 'btn-on' : ''}`} aria-pressed={save.mode === m} onClick={() => onMode(m)}>
                <b>{t(`mode.${m}`)}</b>
                <small>{t(`mode.${m}Desc`)}</small>
              </button>
            ))}
          </div>
        </div>
        <span className="version">{VERSION}</span>
      </div>
    </div>
  );
}
