import { useEffect, useRef } from 'react';
import { IconGear, IconBag, IconGlobe, IconHelp, IconMap, IconPlay, IconSound } from '../components/Icons';
import { audio } from '../game/audio';
import { itemKey, shopKey } from '../game/mergeChains';
import type { SaveData } from '../game/types';
import { ads, giftState } from '../game/ads';
import { affordable } from '../game/shopCatalog';
import { useI18n } from '../i18n';
import { dprCap } from '../render/device';
import { itemIcon } from '../render/itemArt';
import { drawMascot } from '../render/mascots';
import { CoinPill } from './CoinPill';
import { Awning, Logo } from './Logo';
import { Mascot } from './Mascot';

const VERSION = 'v1.0';
const CREW = ['fox', 'cat', 'bunny'] as const;

/** hai kệ không trùng món: kẹo C1–C4 ở trên, bánh C1–C6 ở dưới */
const SHELVES = [[1, 2, 3, 4, 5, 6].map((n) => itemKey('bake', n)), [1, 2, 3, 4].map((n) => itemKey('candy', n))];

/** tiệm thu nhỏ: kệ bày đồ phía sau, quầy gỗ cho mascot đứng, nắng xiên */
function Diorama({ accessory }: { accessory: SaveData['equippedAccessory'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    /** khối 2.5D: bóng tiếp đất, đáy dày, mặt sáng trên; không viền mực */
    const block = (x: number, y: number, w: number, h: number, face: string, side: string, r = 9, depth = 5) => {
      const path = (dy: number) => {
        g.beginPath();
        g.roundRect ? g.roundRect(x, y + dy, w, h, r) : g.rect(x, y + dy, w, h);
        g.fill();
      };
      g.fillStyle = 'rgba(90,52,20,0.18)';
      path(depth + 4);
      g.fillStyle = side;
      path(depth);
      g.fillStyle = face;
      path(0);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillRect(x + r, y + 1, Math.max(0, w - r * 2), 2);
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
      const size = Math.max(40, Math.min(w * 0.29, (to - from) * 0.38, 150));
      const counter = to - Math.min(34, (to - from) * 0.14);
      const shelf = counter - size * 1.1;

      const wall = g.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, '#fbe7c2');
      wall.addColorStop(0.55, '#fff6e2');
      g.fillStyle = wall;
      g.fillRect(0, 0, w, h);

      // hai kệ gỗ vừa khít khung, món căn giữa từng tầng
      const span = Math.min(w - 24, 460);
      const left = (w - span) / 2;
      const small = Math.max(20, Math.min(size * 0.5, span / 6.6, (shelf - from - 10) / 2.3));
      SHELVES.forEach((row, level) => {
        const y = shelf - level * (small + 22);
        const gap = span / SHELVES[0].length;
        const start = w / 2 - (gap * row.length) / 2;
        block(left, y, span, 9, '#e8b577', '#b27c45', 5);
        row.forEach((id, i) => g.drawImage(itemIcon(id), start + gap * (i + 0.5) - small / 2, y - small * 0.94, small, small));
      });

      // dây cờ lấp khoảng tường trống phía trên kệ
      if (shelf - small * 2 - 22 - from > 40) {
        const flags = Math.ceil(w / 34);
        const sag = (x: number) => from + 8 + Math.sin((x / w) * Math.PI) * 14;
        g.strokeStyle = 'rgba(150,100,60,0.45)';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let x = 0; x <= w; x += 12) g.lineTo(x, sag(x));
        g.stroke();
        for (let i = 0; i < flags; i++) {
          const x = (i + 0.5) * (w / flags);
          g.fillStyle = ['#ffd45c', '#ff9d5c', '#7fd3ee', '#ff8a94', '#a99cff'][i % 5];
          g.beginPath();
          g.moveTo(x - 10, sag(x - 10));
          g.lineTo(x + 10, sag(x + 10));
          g.lineTo(x, sag(x) + 19);
          g.closePath();
          g.fill();
        }
      }

      // quầy gỗ có chiều sâu: mặt quầy dày, thân quầy tối dần với các tấm ván bo nổi
      const body = g.createLinearGradient(0, counter, 0, h);
      body.addColorStop(0, '#cf9258');
      body.addColorStop(1, '#8f5c33');
      g.fillStyle = body;
      g.fillRect(0, counter + 6, w, h - counter);
      for (let x = 10; x < w; x += 64) block(x, counter + 24, 52, h - counter, 'rgba(255,226,184,0.16)', 'rgba(90,52,20,0.18)', 10, 3);
      block(-8, counter - 6, w + 16, 17, '#f4cb90', '#ad7440', 8, 7);

      CREW.forEach((m, i) => {
        const x = w / 2 + (i - 1) * Math.min(w * 0.3, size * 1.18);
        const hop = Math.abs(Math.sin(t / 420 + i * 1.6)) * size * 0.05;
        g.fillStyle = 'rgba(73,40,24,0.22)';
        g.beginPath();
        g.ellipse(x, counter - 1, size * 0.3, size * 0.06, 0, 0, Math.PI * 2);
        g.fill();
        drawMascot(g, m, i === 1 ? 'cheer' : 'happy', x, counter - size * 0.42 - hop, size, t, accessory);
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [accessory]);
  return <canvas ref={ref} className="diorama" />;
}

interface Props {
  save: SaveData;
  onPlay(): void;
  onMap(): void;
  onSound(): void;
  onShop(): void;
  onCoins(): void;
  onLanguage(): void;
  onSettings(): void;
  onIntro(): void;
}

export function TitleScreen({ save, onPlay, onMap, onSound, onShop, onCoins, onLanguage, onSettings, onIntro }: Props) {
  const { t } = useI18n();
  const started = Object.keys(save.merge.shops).length > 0;
  const shop = save.merge.shop;
  const gift = giftState(save.adStats);
  // chấm xanh: đang có video lĩnh được, hoặc có món mới vừa đủ tiền mua
  const news = (ads.canReward() && gift.left > 0 && gift.wait === 0) || affordable(save).some((id) => !save.shopSeen.includes(id));
  return (
    <div className="title screen">
      <Diorama accessory={save.equippedAccessory} />
      <div className="title-top">
        <CoinPill coins={save.coins} onClick={onCoins} />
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
          <IconPlay />
          <span className="play-label">
            {started ? t('title.continue') : t('title.play')}
            {started && <small>{t(`floor.${shopKey(shop)}`)}</small>}
          </span>
        </button>
        <div className="title-links">
          <button className="btn3d shop-btn" onClick={onShop}>
            <IconBag /> {t('shop.title')}
            {news && <span className="gift-dot" aria-hidden="true" />}
          </button>
          <button className="btn3d btn-sky title-map" onClick={onMap}>
            <IconMap /> {t('result.map')}
          </button>
        </div>
        <span className="version">{VERSION}</span>
      </div>
    </div>
  );
}
