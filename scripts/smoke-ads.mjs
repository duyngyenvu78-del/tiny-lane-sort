// Kiểm tra nhạc, quảng cáo mẫu, cửa hàng và bố cục banner (?debug=ads).
// SHOTS_DIR=... ảnh chụp; AUDIO_DIR=... xuất WAV nghe thử 4 bản nhạc.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, run, sleep } from './cdp.mjs';

const AUDIO = process.env.AUDIO_DIR ?? '';

await run(process.env.SHOTS_DIR ?? '', async ({ base, send, evaluate, waitFor, tap, click, shot, step, resize }) => {
  const url = (lang = 'vi') => `${base}?debug=ads&lang=${lang}`;
  const save = () => evaluate(`JSON.parse(localStorage.getItem('tls.save'))`);
  const exists = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`);
  const audioState = () => evaluate('__audio.state()');

  /** tải lại với bản lưu cho trước, bỏ qua splash/intro */
  const boot = async (data = {}, { w = 390, h = 844, lang = 'vi' } = {}) => {
    await resize(w, h);
    await send('Page.navigate', { url: url(lang) });
    await waitFor(`document.querySelector('.splash, .play-btn, .intro')`);
    await evaluate(`localStorage.clear();localStorage.setItem('tls.save',JSON.stringify(${JSON.stringify({ version: 2, hasSeenIntro: true, tutorialDone: true, ...data })}))`);
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: url(lang) });
    await click('.splash');
    await waitFor(`document.querySelector('.play-btn')`);
    await sleep(350);
  };
  const stars = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3]));
  /** vào màn `index` từ bản đồ */
  const enter = async (index) => {
    await click('.title-map');
    await waitFor(`document.querySelectorAll('.floor').length===9`);
    await evaluate(`[...document.querySelectorAll('.floor')].find(f=>f.querySelector('.floor-num').textContent==='${index + 1}').scrollIntoView({block:'center'})`);
    await sleep(200);
    const p = await evaluate(`(()=>{const b=[...document.querySelectorAll('.floor')].find(f=>f.querySelector('.floor-num').textContent==='${index + 1}').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
    await tap(p.x, p.y);
    await waitFor('window.__tls');
    await sleep(350);
  };
  const tapUid = async (uid) => {
    const p = await evaluate(`(()=>{const {scene}=__tls;const s=scene.spotOf(${uid}),b=document.querySelector('.room').getBoundingClientRect();
      for(const [dx,dy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25],[-.28,-.28],[.28,-.28],[-.28,.28],[.28,.28]]){
        const x=s.x+dx*s.size,y=s.y+dy*s.size,h=scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===${uid})return {x,y}}return null})()`);
    assert(p, `không chạm được món ${uid}`);
    await tap(p.x, p.y);
  };
  const move = async (m) => {
    if (m.box) {
      const c = await evaluate(`__tls.scene.containerSpot('${m.box}')`);
      await tap(c.x, c.y);
      await sleep(380);
    } else await tapUid(m.uid);
  };
  const winLevel = async () => {
    for (let i = 0; i < 70 && !(await evaluate('__tls.game.over')); i++) await move(await evaluate('__tls.smart()'));
    assert((await evaluate('__tls.game.over')) === 'win', 'chưa thắng');
    await waitFor(`document.querySelector('.stars')`);
  };
  const loseLevel = async () => {
    for (let i = 0; i < 45 && !(await evaluate('__tls.game.over')); i++) {
      await move(await evaluate(`(()=>{const {game,legal,trayFor}=__tls;const all=legal();
        return all.find(a=>a.uid!==undefined&&trayFor(a.uid)<0&&!game.level.items[a.uid].keyFor&&game.level.items[a.uid].pairId===undefined)??all.find(a=>a.uid!==undefined&&trayFor(a.uid)<0)??all[0]})()`));
    }
    assert((await evaluate('__tls.game.over')) === 'full', 'không thua');
    await waitFor(`document.querySelector('.result-replay')`);
  };
  const claim = async () => {
    await waitFor(`document.querySelector('.ad-claim:not(:disabled)')`, 9000);
    await click('.ad-claim');
    await sleep(250);
  };
  const cancel = async () => {
    await click('.ad-cancel');
    await sleep(250);
  };
  /** chữ tràn nút / phần tử lọt ngoài màn hình */
  const overflow = (root) => evaluate(`(()=>{const out=[];for(const el of document.querySelectorAll('${root} button, ${root} b, ${root} h3, ${root} small')){const b=el.getBoundingClientRect();if(!b.width)continue;
    if(el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).display!=='inline')out.push('tràn: '+el.textContent);if(b.left<-1||b.right>innerWidth+1)out.push('lọt ngang: '+el.textContent)}
    const m=document.querySelector('${root} .modal');if(m){const r=m.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)out.push('hộp vượt màn hình')}return out})()`);

  await step('nhạc: tự bật ở cú chạm đầu, công tắc + âm lượng tách riêng, lưu bền', async () => {
    await boot();
    await sleep(300);
    let s = await audioState();
    assert(s.context === 'running' && s.playing === 'title' && s.timer, JSON.stringify(s));
    await click('[aria-label="Cài đặt"]');
    await click('[data-set="musicEnabled"]');
    s = await audioState();
    assert(!s.playing && !s.timer && s.sfxEnabled, `tắt nhạc: ${JSON.stringify(s)}`);
    await click('[data-set="musicEnabled"]');
    await evaluate(`[...document.querySelectorAll('.volume')].forEach((el,i)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,i?'45':'30');el.dispatchEvent(new Event('input',{bubbles:true}))})`);
    await sleep(200);
    await shot('settings');
    const d = await save();
    assert(d.musicVolume === 0.3 && d.sfxVolume === 0.45 && d.musicEnabled, JSON.stringify([d.musicVolume, d.sfxVolume, d.musicEnabled]));
    s = await audioState();
    assert(s.playing === 'title' && s.musicVolume === 0.3, JSON.stringify(s));
  });

  await step('nút loa nhanh tắt/bật cả hai; bản lưu cũ sound/music được chuyển đổi', async () => {
    await boot({ sound: false, music: false });
    let d = await save();
    assert(!d.musicEnabled && !d.sfxEnabled && !('sound' in d), JSON.stringify(d));
    await click('.quick-sound');
    d = await save();
    assert(d.musicEnabled && d.sfxEnabled, 'không bật lại');
    assert((await audioState()).playing === 'title', 'nhạc không chạy lại');
    await click('.quick-sound');
    assert(!(await audioState()).playing, 'nhạc chưa tắt');
  });

  await step('mỗi tòa một bản nhạc; pagehide dừng, pageshow chạy lại', async () => {
    const seen = [];
    for (const [index, track] of [[0, 'morning'], [3, 'lantern'], [6, 'seaside']]) {
      await boot({ stars: stars(index) });
      await enter(index);
      const s = await audioState();
      assert(s.playing === track, `màn ${index + 1}: ${s.playing}`);
      seen.push(s.playing);
    }
    await evaluate(`dispatchEvent(new Event('pagehide'))`);
    assert(!(await audioState()).playing, 'pagehide không dừng');
    await evaluate(`dispatchEvent(new Event('pageshow'))`);
    await sleep(200);
    assert((await audioState()).playing === 'seaside', 'không chạy lại');
    return seen.join(', ');
  });

  await step('x2 xu: đóng sớm không được thưởng, xem đủ 5s được cộng; nhạc dừng khi QC mở', async () => {
    await boot({ coins: 100 });
    await enter(0);
    await winLevel();
    const before = (await save()).coins;
    await shot('result-win');
    await click('.double-coins');
    await waitFor(`document.querySelector('.ad-card[data-ad="rewarded"]')`);
    const s = await audioState();
    assert(s.adPlaying && !s.playing, `nhạc chưa dừng: ${JSON.stringify(s)}`);
    assert(await evaluate(`document.querySelector('.ad-claim').disabled`), 'nhận thưởng được ngay');
    await shot('ad-rewarded');
    await cancel();
    assert((await save()).coins === before && (await exists('.double-coins')), 'đóng sớm vẫn được cộng');
    const t0 = Date.now();
    await click('.double-coins');
    await claim();
    const gained = (await save()).coins - before;
    assert(gained > 0 && !(await exists('.double-coins')), 'không cộng x2');
    assert(!(await audioState()).adPlaying, 'cờ quảng cáo còn treo');
    assert((await save()).adStats.totalRewardedWatched === 1, 'đếm lượt xem sai');
    return `+${gained} xu sau ${Math.round((Date.now() - t0) / 1000)}s`;
  });

  await step('hồi sinh 7/7: đóng sớm vẫn thua, xem đủ thì chơi tiếp', async () => {
    await boot({ stars: stars(1) });
    await enter(1);
    await loseLevel();
    await click('[data-revive="push"]');
    await cancel();
    assert((await evaluate('__tls.game.over')) === 'full', 'đóng sớm vẫn hồi sinh');
    await click('[data-revive="push"]');
    await claim();
    await waitFor('__tls.game.over===null');
  });

  await step('booster hết lượt → xem QC nhận 1 (đóng sớm không nhận)', async () => {
    await boot({ stars: stars(1), boosters: { hint: 0, magnet: 0, undo: 0, bag: 0 } });
    await enter(1);
    await click('[data-booster="magnet"]');
    await click('.booster-watch');
    await cancel();
    assert((await save()).boosters.magnet === 0, 'đóng sớm vẫn nhận booster');
    await click('.booster-watch');
    await claim();
    assert((await save()).boosters.magnet === 1, 'không nhận được booster');
  });

  const conditions = [
    ['2 màn đầu (mới qua 1 màn)', 1, 5, 0, false],
    ['mới xem QC 30s trước', 3, 5, 30, false],
    ['mới qua 1 màn từ QC trước', 3, 0, 500, false],
    ['đủ cả hai điều kiện', 3, 1, 100, true],
  ];
  for (const [label, completed, levels, ago, expected] of conditions) {
    await step(`interstitial — ${label}: ${expected ? 'có hiện' : 'không hiện'}`, async () => {
      await boot({ stars: stars(completed), adStats: { levelsSinceInterstitial: levels, lastInterstitialAt: ago ? Date.now() - ago * 1000 : 0 } });
      await enter(1);
      await loseLevel();
      assert(!(await exists('.ad-overlay')), 'quảng cáo chen ngang trước khi bấm');
      await click('.result-replay');
      await sleep(400);
      assert((await exists('.ad-card[data-ad="interstitial"]')) === expected, expected ? 'không hiện' : 'hiện sai lúc');
      if (expected) {
        assert(await evaluate(`document.querySelector('.ad-close').disabled`), 'đóng được ngay');
        await shot('ad-interstitial');
        await waitFor(`document.querySelector('.ad-close:not(:disabled)')`, 6000);
        await click('.ad-close');
        await sleep(300);
        const d = await save();
        assert(d.adStats.totalInterstitialShown === 1 && d.adStats.levelsSinceInterstitial === 0, JSON.stringify(d.adStats));
      }
      await waitFor('window.__tls && __tls.game.over===null && __tls.game.doneCount===0');
    });
  }

  await step('quà xu mỗi ngày: +40, còn 4/5, cooldown, hết lượt, sang ngày mới', async () => {
    await boot({ coins: 0 });
    await click('.shop-btn');
    await click('[data-tab="coins"]');
    await shot('shop');
    await click('.shop-gift');
    await claim();
    let d = await save();
    assert(d.coins === 40 && d.adStats.rewardedToday === 1, JSON.stringify([d.coins, d.adStats]));
    assert(await evaluate(`document.querySelector('.shop-left').dataset.left==='4' && document.querySelector('.shop-gift').disabled`), 'không cooldown');
    const today = new Date().toLocaleDateString('sv');
    await boot({ adStats: { rewardedToday: 5, rewardedDate: today } });
    await click('.shop-btn');
    await click('[data-tab="coins"]');
    assert(await evaluate(`document.querySelector('.shop-gift').disabled && document.querySelector('.shop-left').dataset.left==='0'`), 'vượt 5 lượt');
    await boot({ adStats: { rewardedToday: 5, rewardedDate: '2000-01-01' } });
    await click('.shop-btn');
    await click('[data-tab="coins"]');
    assert(await evaluate(`!document.querySelector('.shop-gift').disabled`), 'ngày mới không reset');
  });

  await step('No Ads: ẩn banner, chặn interstitial, vẫn còn rewarded', async () => {
    await boot({ stars: stars(3), adStats: { levelsSinceInterstitial: 5 } });
    await click('.shop-btn');
    await click('[data-tab="coins"]');
    await click('.shop-noads-btn');
    assert((await save()).removeAds === true, 'không lưu removeAds');
    await click('[aria-label="Đóng"]');
    await enter(1);
    assert(!(await exists('.ad-banner-slot')), 'banner còn hiện');
    await loseLevel();
    assert(await exists('[data-revive="push"]'), 'mất nút rewarded');
    await click('.result-replay');
    await sleep(500);
    assert(!(await exists('.ad-overlay')), 'vẫn hiện interstitial');
  });

  await step('?debug=ads: bảng soi, reset cooldown, bật/tắt removeAds; không có khi chơi thường', async () => {
    await boot({ adStats: { lastInterstitialAt: Date.now(), levelsSinceInterstitial: 0 } });
    await click('.ad-debug-pill');
    await shot('debug-panel');
    await click('.ad-debug-reset');
    assert(await evaluate(`document.querySelector('[data-k="cooldown"]').textContent.includes('0s · 0')`), 'chưa reset');
    await click('.ad-debug-noads');
    assert((await save()).removeAds, 'không bật removeAds');
    await send('Page.navigate', { url: `${base}?lang=vi` });
    await sleep(900);
    assert(!(await exists('.ad-debug')), 'bảng debug lộ ra ngoài');
  });

  for (const [w, h, inset] of [[360, 640, 0], [390, 844, 34], [768, 1024, 20], [1024, 768, 20]]) {
    const tag = `${w}x${h}`;
    await step(`${tag} banner: bản đồ, màn chơi, cửa hàng, quảng cáo (safe-area đáy ${inset}px)`, async () => {
      let safe = false;
      if (inset) {
        try {
          await send('Emulation.setSafeAreaInsetsOverride', { insets: { top: inset + 13, bottom: inset } });
          safe = true;
        } catch {
          /* Chrome cũ không giả lập được */
        }
      }
      await boot({ stars: stars(1) }, { w, h });
      assert(!(await exists('.ad-banner-slot')), 'banner ở Title');
      await click('.title-map');
      await waitFor(`document.querySelector('.ad-banner')`);
      await sleep(400);
      await shot(`${tag}-map`);
      await click('.coin-btn');
      await sleep(400);
      await shot(`${tag}-shop`);
      let bad = await overflow('.scrim');
      await click('[aria-label="Đóng"]');
      await click('.map .go-home');
      await enter(1);
      await shot(`${tag}-play`);
      const m = await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const boosters=[...document.querySelectorAll('.booster')].map(b=>b.getBoundingClientRect());
        return {gap:r('.ad-banner').top-Math.max(...boosters.map(b=>b.bottom)),min:Math.min(...boosters.map(b=>Math.min(b.width,b.height))),field:r('.playfield').height/innerHeight*100,bottom:innerHeight-r('.ad-banner').bottom,over:r('.bottom-bar').bottom>r('.ad-banner-slot').top+0.5}})()`);
      assert(!m.over && m.gap >= 8, `booster sát banner: ${m.gap}`);
      assert(m.min >= 47.5, `booster ${m.min}`);
      assert(!safe || m.bottom >= inset - 0.5, `banner lấn vùng an toàn: ${m.bottom}`);
      assert(m.field >= 50, `sân chơi ${m.field.toFixed(0)}%`);
      await click('[data-booster="magnet"]');
      await click('[data-booster="magnet"]');
      await sleep(300);
      await click('.booster-watch');
      await sleep(400);
      await shot(`${tag}-ad`);
      bad = bad.concat(await overflow('.ad-overlay'));
      await cancel();
      if (safe) await send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
      assert(!bad.length, bad.join('; '));
      return `cách booster ${Math.round(m.gap)}px · sân chơi ${Math.round(m.field)}% · booster ≥ ${Math.round(m.min)}px${inset && !safe ? ' · (không giả lập được safe-area)' : ''}`;
    });
  }

  await step('cửa hàng ở 360x640 với de / ja / th / fr không tràn chữ', async () => {
    const bad = [];
    for (const lang of ['de', 'ja', 'th', 'fr']) {
      await boot({}, { w: 360, h: 640, lang });
      await click('.shop-btn');
      await sleep(350);
      await shot(`shop-${lang}`);
      bad.push(...(await overflow('.scrim')).map((x) => `${lang} ${x}`));
    }
    assert(!bad.length, bad.slice(0, 5).join('; '));
  });

  await step('dựng nhạc offline: 4 bản có tiếng, không vỡ đỉnh', async () => {
    await boot();
    if (AUDIO) mkdirSync(AUDIO, { recursive: true });
    const notes = [];
    for (const id of ['title', 'morning', 'lantern', 'seaside']) {
      const r = await evaluate(`__audio.render('${id}',20).then(d=>{let peak=0,sum=0;for(const v of d){peak=Math.max(peak,Math.abs(v));sum+=v*v}
        const pcm=new Int16Array(d.length);for(let i=0;i<d.length;i++)pcm[i]=Math.max(-1,Math.min(1,d[i]))*32767;
        const bytes=new Uint8Array(pcm.buffer);let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));
        return {peak,rms:Math.sqrt(sum/d.length),b64:btoa(s)}})`);
      assert(r.peak > 0.05 && r.peak < 0.99 && r.rms > 0.01, `${id} peak ${r.peak} rms ${r.rms}`);
      notes.push(`${id} đỉnh ${r.peak.toFixed(2)} rms ${r.rms.toFixed(3)}`);
      if (AUDIO) {
        const pcm = Buffer.from(r.b64, 'base64');
        const head = Buffer.alloc(44);
        head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
        head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(22050, 24); head.writeUInt32LE(44100, 28);
        head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
        writeFileSync(join(AUDIO, `${id}.wav`), Buffer.concat([head, pcm]));
      }
    }
    return notes.join(' · ');
  });
});
