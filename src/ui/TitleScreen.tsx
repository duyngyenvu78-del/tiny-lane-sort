import { useEffect, useRef } from 'react';
import { IconGear, IconBag, IconGlobe, IconHelp, IconMap, IconPlay, IconSound } from '../components/Icons';
import { audio } from '../game/audio';
import { makeLevel } from '../game/buildings';
import type { GameMode, SaveData } from '../game/types';
import { giftState } from '../game/ads';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { drawMascot } from '../render/mascots';
import { layoutFor } from '../game/roomLayout';
import { drawRoomCard } from '../render/isoRoom';
import { drawMotes, roomFor } from '../render/roomThemes';
import { INK, sprite } from '../render/spriteAtlas';
import { CoinPill } from './CoinPill';
import { Awning, Logo } from './Logo';
import { Mascot } from './Mascot';

const VERSION = 'v1.0';
const CREW = ['fox', 'cat', 'bunny'] as const;

/** tiệm thu nhỏ: kệ bày đồ phía sau, quầy gỗ cho mascot đứng, nắng xiên */
function Diorama({ levelIndex, accessory }: { levelIndex: number; accessory: SaveData['equippedAccessory'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const level = makeLevel(levelIndex);
    const goods = level.items.filter((i) => !i.hiddenInsideContainerId);
    const room = roomFor(level);
    const backdrop = document.createElement('canvas');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const block = (x: number, y: number, w: number, h: number, fill: string, r = 9) => {
      g.fillStyle = fill;
      g.strokeStyle = INK;
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
      g.fill();
      g.stroke();
    };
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
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // sân khấu nằm gọn giữa bảng hiệu và cụm nút (toạ độ CSS px)
      const host = cv.parentElement!;
      const top = host.querySelector<HTMLElement>('.title-head')!;
      const low = host.querySelector<HTMLElement>('.title-bottom')!;
      const from = top.offsetTop + top.offsetHeight + 8;
      const to = Math.max(from + 90, low.offsetTop - 8);
      const size = Math.max(44, Math.min(w * 0.29, (to - from) * 0.42, 160));
      const counter = to - Math.min(34, (to - from) * 0.14);
      const shelf = counter - size * 1.12;

      // nền là đúng phòng của tầng đang chơi tiếp, vẽ một lần rồi blit
      if (backdrop.width !== cv.width || backdrop.height !== cv.height) {
        backdrop.width = cv.width;
        backdrop.height = cv.height;
        const bg = backdrop.getContext('2d')!;
        bg.setTransform(dpr, 0, 0, dpr, 0, 0);
        // chỉ vỏ phòng (tường, cửa sổ, sàn), để logo và mascot không rối
        drawRoomCard(bg, room, layoutFor(level.index, level.seed), w, h, { x: 0, y: -60, w: 360, h: 600 }, false);
      }
      g.drawImage(backdrop, 0, 0, w, h);
      // kệ sau lưng bày sẵn đồ, đáy đồ chạm mặt kệ
      const span = Math.min(w - 24, 460);
      const left = (w - span) / 2;
      const small = Math.min(size * 0.5, span / 6.5);
      // còn chỗ thì thêm kệ, tối đa hai tầng
      for (let row = 0; row < 2; row++) {
        const y = shelf - row * small * 1.6;
        if (y - small < from) break;
        for (let i = 0; i < 6; i++) {
          const it = goods[(row * 6 + i) % goods.length];
          g.drawImage(sprite(it.itemId), left + (span / 6) * (i + 0.5) - small / 2, y - small * 0.92, small, small);
        }
        block(left, y, span, 11, '#e9a85c', 5);
      }

      // dây cờ lấp khoảng tường trống phía trên kệ
      if (shelf - small - from > 34) {
        const flags = Math.ceil(w / 34);
        const sag = (x: number) => from + 8 + Math.sin((x / w) * Math.PI) * 14;
        g.strokeStyle = INK;
        g.lineWidth = 1.6;
        g.beginPath();
        for (let x = 0; x <= w; x += 12) g.lineTo(x, sag(x));
        g.stroke();
        for (let i = 0; i < flags; i++) {
          const x = (i + 0.5) * (w / flags);
          g.fillStyle = ['#ffc83d', '#ff7a2f', '#3ec6f5', '#ff5b6e', '#7b6dff'][i % 5];
          g.beginPath();
          g.moveTo(x - 10, sag(x - 10));
          g.lineTo(x + 10, sag(x + 10));
          g.lineTo(x, sag(x) + 20);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }

      // quầy gỗ kéo dài xuống sau cụm nút
      block(-6, counter + 8, w + 12, h - counter, room.counter, 0);
      g.fillStyle = 'rgba(73,40,24,0.12)';
      for (let x = 26; x < w; x += 56) g.fillRect(x, counter + 20, 3, h - counter);
      block(-6, counter - 6, w + 12, 18, '#f6c584', 6);

      CREW.forEach((m, i) => {
        const x = w / 2 + (i - 1) * Math.min(w * 0.3, size * 1.18);
        const hop = Math.abs(Math.sin(t / 420 + i * 1.6)) * size * 0.05;
        g.fillStyle = 'rgba(73,40,24,0.22)';
        g.beginPath();
        g.ellipse(x, counter - 1, size * 0.3, size * 0.06, 0, 0, Math.PI * 2);
        g.fill();
        drawMascot(g, m, i === 1 ? 'cheer' : 'happy', x, counter - size * 0.42 - hop, size, t, accessory);
      });
      g.save();
      g.scale(w / 360, h / 470);
      drawMotes(g, room.glow, t, 14);
      g.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [levelIndex, accessory]);
  return <canvas ref={ref} className="diorama" />;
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
  const gift = giftState(save.adStats);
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
        <button className="btn-round intro-btn" onClick={onIntro} aria-label={t('title.about')}>
          <IconHelp />
        </button>
        <button className="btn-round" onClick={onSettings} aria-label={t('settings.title')}>
          <IconGear />
        </button>
      </div>
      <div className="title-head">
        <div className="marquee">
          <Mascot id="owl" mood="happy" className="peek peek-l" accessory={save.equippedAccessory} />
          <Mascot id="duck" mood="happy" className="peek peek-r" accessory={save.equippedAccessory} />
          <Awning />
          <div className="sign">
            <Logo />
            <p>{t('title.tagline')}</p>
          </div>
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
          <button className="btn3d shop-btn" onClick={onShop}>
            <IconBag /> {t('shop.title')}
            {gift.left > 0 && <span className="gift-dot" aria-hidden="true" />}
          </button>
          <button className="btn3d btn-sky title-map" onClick={onMap}>
            <IconMap /> {t('result.map')}
          </button>
        </div>
        <div className="modes candy-toggle" data-mode={save.mode}>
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
