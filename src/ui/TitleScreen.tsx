import { useEffect, useRef } from 'react';
import { IconBroom, IconDrawer, IconGear, IconGlobe, IconHelp, IconLayers, IconMap, IconPlay, IconSound } from '../components/Icons';
import { makeLevel, WORLD_H, WORLD_W } from '../game/buildings';
import type { GameMode, SaveData } from '../game/types';
import { useI18n } from '../i18n';
import { NATIVE_NAMES } from '../i18n/detectLocale';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { drawMotes, drawRoomMood, drawRoomStatic } from '../render/roomThemes';
import { sprite } from '../render/spriteAtlas';

const VERSION = 'v1.0';

/** diorama sống: zoom cận, trôi nhẹ, mascot nhún, ngăn kéo hé sáng */
function Diorama({ levelIndex }: { levelIndex: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const level = makeLevel(levelIndex);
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
      drawRoomMood(g, level.theme, 0.8, t);
      // mọi thứ xếp theo bề rộng thế giới đang nhìn thấy để không bị xén mép
      const seen = Math.min(WORLD_W, w / s);
      const left = (WORLD_W - seen) / 2;
      const at = (f: number) => left + seen * f;
      level.items
        .filter((i) => !i.hiddenInsideContainerId)
        .slice(0, 5)
        .forEach((it, i) => {
          const spot = [[0.2, 262], [0.46, 282], [0.24, 322], [0.5, 340], [0.33, 232]][i];
          g.drawImage(sprite(it.itemId), at(spot[0]) - 24, spot[1] - 24, 48, 48);
        });
      // ngăn kéo hé sáng
      const bw = Math.min(90, seen * 0.34);
      const bx = at(0.78) - bw / 2;
      const glow = g.createRadialGradient(bx + bw / 2, 285, 4, bx + bw / 2, 285, bw * 0.8);
      glow.addColorStop(0, `rgba(255,224,130,${0.75 + Math.sin(t / 500) * 0.2})`);
      glow.addColorStop(1, 'rgba(255,224,130,0)');
      g.fillStyle = glow;
      g.fillRect(bx - bw * 0.3, 215, bw * 1.6, 140);
      g.fillStyle = '#a86f43';
      g.strokeStyle = '#593822';
      g.lineWidth = 3;
      for (const [x, y, ww, hh] of [[bx, 268, bw, 62], [bx + 8, 276, bw - 16, 20]]) {
        g.fillRect(x, y, ww, hh);
        g.strokeRect(x, y, ww, hh);
      }
      g.drawImage(sprite('sweets-4'), bx + bw / 2 - 18, 250, 36, 36);
      g.fillStyle = '#f2b949';
      g.fillRect(bx + bw / 2 - 12, 308, 24, 9);
      g.strokeRect(bx + bw / 2 - 12, 308, 24, 9);
      const size = Math.min(84, seen * 0.34);
      (['fox', 'cat', 'bunny'] as const).forEach((m, i) => {
        const bob = Math.sin(t / 380 + i * 1.8) * 4;
        drawMascot(g, m, i === 2 ? 'cheer' : i ? 'happy' : 'idle', at(0.18 + i * 0.32), 208 + bob, size);
      });
      drawMotes(g, level.theme, t, 18);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [levelIndex]);
  return <canvas ref={ref} className="diorama" />;
}

interface Props {
  save: SaveData;
  levelIndex: number;
  onPlay(): void;
  onMap(): void;
  onMode(m: GameMode): void;
  onSound(): void;
  onLanguage(): void;
  onSettings(): void;
  onIntro(): void;
}

export function TitleScreen({ save, levelIndex, onPlay, onMap, onMode, onSound, onLanguage, onSettings, onIntro }: Props) {
  const { t, lang } = useI18n();
  const started = Object.keys(save.stars).length > 0;
  return (
    <div className="title screen">
      <Diorama levelIndex={levelIndex} />
      <div className="title-top">
        <button className="btn-round lang-btn" onClick={onLanguage} aria-label={t('lang.title')}>
          <IconGlobe />
          <span>{NATIVE_NAMES[lang]}</span>
        </button>
        <span className="spacer" />
        <button className="btn-round" onClick={onSound} aria-label={t('settings.sound')} aria-pressed={save.sound}>
          <IconSound off={!save.sound} />
        </button>
        <button className="btn-round intro-btn" onClick={onIntro} aria-label={t('title.about')}>
          <IconHelp />
        </button>
        <button className="btn-round" onClick={onSettings} aria-label={t('settings.title')}>
          <IconGear />
        </button>
      </div>
      <div className="title-head">
        <div className="sign">
          <h1>{t('app.name')}</h1>
          <p>{t('title.tagline')}</p>
        </div>
        <div className="pills">
          <span><IconLayers />{t('title.pill1')}</span>
          <span><IconDrawer />{t('title.pill2')}</span>
          <span><IconBroom />{t('title.pill3')}</span>
        </div>
      </div>
      <div className="title-bottom">
        <button className="btn3d btn-primary play-btn" onClick={onPlay}>
          <IconPlay /> {started ? t('title.continue', { n: levelIndex + 1 }) : t('title.play')}
        </button>
        <button className="btn3d wide" onClick={onMap}>
          <IconMap /> {t('title.map')}
        </button>
        <div className="modes">
          {(['chill', 'rush'] as const).map((m) => (
            <button key={m} className={`btn3d ${save.mode === m ? 'btn-on' : ''}`} aria-pressed={save.mode === m} onClick={() => onMode(m)}>
              <b>{t(`mode.${m}`)}</b>
              <small>{t(`mode.${m}Desc`)}</small>
            </button>
          ))}
        </div>
        <span className="version">{VERSION}</span>
      </div>
    </div>
  );
}
