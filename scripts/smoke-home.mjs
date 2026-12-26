// Kiểm tra nút Trang chủ, kinh tế xu, cửa hàng, phụ kiện và bố cục. SHOTS_DIR=... để lưu ảnh.
import { assert, run, sleep } from './cdp.mjs';

await run(process.env.SHOTS_DIR ?? '', async ({ base, send, evaluate, waitFor, tap, click, shot, step, resize }) => {
  const url = (lang) => `${base}?debug=1&lang=${lang}`;
  const save = () => evaluate(`JSON.parse(localStorage.getItem('tls.save'))`);
  const exists = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`);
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
  const enter = async () => {
    await click('.play-btn');
    await waitFor('window.__tls');
    await sleep(400);
  };
  /** một nước đi đúng */
  const move = async () => {
    const m = await evaluate('__tls.smart()');
    const p = m.box
      ? await evaluate(`__tls.scene.containerSpot('${m.box}')`)
      : await evaluate(`(()=>{const s=__tls.scene.spotOf(${m.uid}),b=document.querySelector('.room').getBoundingClientRect();
          for(const [dx,dy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25],[-.28,-.28],[.28,.28]]){const x=s.x+dx*s.size,y=s.y+dy*s.size,h=__tls.scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===${m.uid})return {x,y}}return null})()`);
    assert(p, 'không chạm được');
    await tap(p.x, p.y);
    await sleep(400);
  };
  const loseLevel = async () => {
    for (let i = 0; i < 45 && !(await evaluate('__tls.game.over')); i++) {
      const uid = await evaluate(`(()=>{const {game,legal,trayFor}=__tls;const all=legal().filter(a=>a.uid!==undefined);
        return (all.find(a=>trayFor(a.uid)<0&&!game.level.items[a.uid].keyFor&&game.level.items[a.uid].pairId===undefined)??all.find(a=>trayFor(a.uid)<0)??all[0])?.uid})()`);
      const p = await evaluate(`(()=>{const s=__tls.scene.spotOf(${uid}),b=document.querySelector('.room').getBoundingClientRect();
        for(const [dx,dy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25],[-.28,-.28],[.28,.28]]){const x=s.x+dx*s.size,y=s.y+dy*s.size,h=__tls.scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===${uid})return {x,y}}return null})()`);
      await tap(p.x, p.y);
    }
    await waitFor(`document.querySelector('.result-nav')`);
    await sleep(500);
  };
  const onTitle = async () => {
    await waitFor(`document.querySelector('.title .play-btn')`);
    assert(!(await exists('.play')) && !(await exists('.scrim')), 'chưa về Trang chủ');
  };
  /** nút/badge lọt ngoài màn hình, bị khung cuộn ngang cắt, chữ tràn nút, pill chồng nhau */
  const problems = () => evaluate(`(()=>{const out=[];const root=document.querySelector('.ad-overlay')??[...document.querySelectorAll('.scrim')].pop()??document.querySelector('.frame');
    for(const el of root.querySelectorAll('button,.badge,.chip,.next-up')){const b=el.getBoundingClientRect();if(!b.width)continue;
      const inScroll=el.closest('.modal-body,.map-scroll');
      if(b.left<-0.5||b.right>innerWidth+0.5||(!inScroll&&(b.top<-0.5||b.bottom>innerHeight+0.5)))out.push('lọt: '+(el.textContent||el.className));
      if(el.matches('button')&&el.scrollWidth>el.clientWidth+1&&!el.querySelector('.badge'))out.push('tràn: '+el.textContent)}
    for(const sel of ['.hud-bar','.title-top','.map-tools','.title-links','.result-nav','.shop-tabs']){const row=root.querySelector(sel);if(!row)continue;
      const r=[...row.children].map(e=>e.getBoundingClientRect()).filter(b=>b.width);
      for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++)if(Math.min(r[i].right,r[j].right)-Math.max(r[i].left,r[j].left)>1&&Math.min(r[i].bottom,r[j].bottom)-Math.max(r[i].top,r[j].top)>1)out.push('chồng nhau trong '+sel)}
    return [...new Set(out)]})()`);

  await step('màn 1: || → Trang chủ; chưa thao tác thì thoát ngay', async () => {
    await boot();
    await enter();
    await click('.play .hud-bar > .btn-round:first-child');
    await click('.go-home');
    await onTitle();
  });

  await step('đã nhặt 1 món: hỏi lại, Ở lại giữ màn, Về Trang chủ thì thoát', async () => {
    await boot();
    await enter();
    await move();
    await click('.play .hud-bar > .btn-round:first-child');
    assert((await exists('.go-map')) && (await exists('.replay-intro')), 'thiếu nút');
    await shot('pause');
    await click('.go-home');
    await waitFor(`document.querySelector('.leave-stay')`);
    await shot('leave');
    await click('.leave-stay');
    await click('[aria-label="Đóng"]');
    assert((await exists('.play')) && (await evaluate(`__tls.game.status.some(s=>s!=='board'&&s!=='hidden')`)), 'mất màn đang chơi');
    await click('.play .hud-bar > .btn-round:first-child');
    await click('.go-home');
    await click('.leave-go');
    await onTitle();
  });

  await step('xem lại giới thiệu ngay trong màn chơi', async () => {
    await boot();
    await enter();
    await click('.play .hud-bar > .btn-round:first-child');
    await click('.replay-intro');
    await waitFor(`document.querySelector('.intro')`);
  });

  await step('pill 120 xu (+) → cửa hàng → mua Hoàn tác: 120 → 60 xu, 1 → 2', async () => {
    await boot();
    await enter();
    await click('.play .coin-btn');
    await shot('shop-boosters');
    await click('[data-item="boost.undo"] .shop-buy');
    await sleep(200);
    const d = await save();
    assert(d.coins === 60 && d.boosters.undo === 2, JSON.stringify([d.coins, d.boosters]));
    await click('[data-item="boost.magnet"] .shop-buy');
    assert((await exists('.shop-short .shop-earn')) && (await save()).coins === 60, 'không báo thiếu xu');
    await shot('shop-short');
    await click('.shop-earn');
    assert(await exists('.shop-gift'), 'không chuyển sang tab xu');
  });

  await step('cửa hàng mở khi đang chơi Thử Thách: đồng hồ dừng, đóng thì chạy tiếp', async () => {
    await boot({ mode: 'rush' });
    await enter();
    await click('.play .coin-btn');
    const a = await evaluate('__tls.game.timeLeft');
    await sleep(1600);
    const b = await evaluate('__tls.game.timeLeft');
    assert(a === b, `đồng hồ vẫn chạy ${a} → ${b}`);
    await click('[aria-label="Đóng"]');
    await sleep(1600);
    assert((await evaluate('__tls.game.timeLeft')) < b, 'không chạy lại');
  });

  await step('gói combo 280 xu: mỗi loại +2', async () => {
    await boot({ coins: 300 });
    await click('.shop-btn');
    await click('[data-item="pack.quick"] .shop-buy');
    const d = await save();
    assert(d.coins === 20 && Object.values(d.boosters).every((n) => n === 3), JSON.stringify([d.coins, d.boosters]));
  });

  await step('mua Mũ Rơm Nắng → đeo trên mascot ở Trang chủ và TopHud, gỡ được, lưu bền', async () => {
    await boot();
    await click('.coin-btn');
    await click('[data-tab="decor"]');
    await click('[data-item="strawHat"] .shop-buy');
    await sleep(200);
    let d = await save();
    assert(d.coins === 20 && d.equippedAccessory === 'strawHat' && d.ownedItems.includes('strawHat'), JSON.stringify(d));
    await shot('shop-decor');
    await click('[aria-label="Đóng"]');
    assert(await evaluate(`document.querySelectorAll('.title .mascot[data-accessory="strawHat"]').length===2`), 'Title chưa đeo');
    await sleep(300);
    await shot('title-hat');
    await enter();
    assert(await evaluate(`document.querySelectorAll('.tray .mascot[data-accessory="strawHat"]').length===3`), 'TopHud chưa đeo');
    await shot('play-hat');
    await click('.play .coin-btn');
    await click('[data-tab="decor"]');
    await click('[data-item="strawHat"] .shop-equip');
    await click('[aria-label="Đóng"]');
    d = await save();
    assert(d.equippedAccessory === null && d.ownedItems.length === 1 && !(await exists('.tray .mascot[data-accessory]')), 'không gỡ được');
  });

  await step('booster về 0: badge +, popup mua & dùng / xem QC', async () => {
    await boot({ coins: 200 });
    await enter();
    await move();
    await click('[data-booster="hint"]');
    await click('[data-booster="hint"]');
    await waitFor(`document.querySelector('.booster-buy')`);
    assert((await exists('.booster-watch')) && (await exists('[data-booster="hint"] .badge-plus')), 'thiếu nút QC hoặc badge +');
    await shot('booster-popup');
    await click('.booster-buy');
    const d = await save();
    assert(d.coins === 120 && d.boosters.hint === 0 && !(await exists('.scrim')), JSON.stringify([d.coins, d.boosters]));
  });

  await step('thua 7/7: hồi sinh 100 xu / xem QC / chơi lại / trang chủ', async () => {
    await boot({ coins: 120, stars: { 0: 1 } });
    await enter();
    await loseLevel();
    for (const sel of ['.coin-revive', '[data-revive="push"]', '.result-replay', '.result-map', '.result-home']) assert(await exists(sel), `thiếu ${sel}`);
    await shot('result-lose');
    await click('.coin-revive');
    await sleep(300);
    assert((await save()).coins === 20 && (await evaluate('__tls.game.over')) === null, 'không hồi sinh');
  });

  await step('thắng màn: cộng xu theo sao; về Trang chủ từ kết quả', async () => {
    await boot({ coins: 0 });
    await enter();
    for (let i = 0; i < 70 && !(await evaluate('__tls.game.over')); i++) await move();
    await waitFor(`document.querySelector('.stars')`);
    await sleep(600);
    const coins = (await save()).coins;
    assert(coins >= 100 && coins <= 120, `T1 3 sao phải 100–120, được ${coins}`);
    await shot('result-win');
    await click('.result-home');
    await onTitle();
    return `+${coins} xu`;
  });

  await step('bản đồ: nút nhà ≥ 44px, mở khóa sớm 200 xu', async () => {
    await boot({ coins: 250 });
    await click('.title-map');
    const s = await evaluate(`(()=>{const b=document.querySelector('.map .go-home').getBoundingClientRect();return [b.width,b.height,b.left]})()`);
    assert(s[0] >= 44 && s[1] >= 44 && s[2] < 40, JSON.stringify(s));
    await evaluate(`document.querySelector('.floor[data-locked]').scrollIntoView({block:'center'})`);
    await shot('map');
    await click('.floor[data-locked]');
    await shot('unlock');
    await click('.unlock-early');
    await sleep(200);
    const d = await save();
    assert(d.coins === 50 && d.unlockedEarly.length === 1, JSON.stringify([d.coins, d.unlockedEarly]));
    await click('.map .go-home');
    await onTitle();
  });

  await step('VIP chỉ vàng: không có nút video; mua được khi đủ xu', async () => {
    await boot({ coins: 2000 });
    await click('.shop-btn');
    for (const tab of ['boosters', 'decor', 'fx']) {
      await click(`[data-tab="${tab}"]`);
      const bad = await evaluate(`[...document.querySelectorAll('[data-payment="coin_only"]')].filter(e=>e.querySelector('.shop-video')||!e.querySelector('.tag-vip')).map(e=>e.dataset.item)`);
      assert(!bad.length, bad.join());
    }
    await click('[data-item="frame.royal"] .shop-buy');
    await click('[data-item="fx.gems"] .shop-head');
    await sleep(500);
    await shot('vip-fx-preview');
    const d = await save();
    assert(d.coins === 500 && d.equippedFrame === 'royal', JSON.stringify([d.coins, d.equippedFrame]));
    await click('.modal-head .btn-round');
    await enter();
    assert(await evaluate(`document.querySelectorAll('.tray.fr-royal').length===3`), 'khung không hiện trong màn');
    await shot('play-royal');
  });

  await step('vàng hoặc video: 2 video mở Mũ Rơm, tiến độ lưu qua lần tải lại', async () => {
    const claim = async () => {
      await waitFor(`document.querySelector('.ad-claim:not(:disabled)')`, 9000);
      await click('.ad-claim');
      await sleep(300);
    };
    await boot({ coins: 0 });
    await click('.shop-btn');
    await click('[data-tab="decor"]');
    await click('[data-item="strawHat"] .shop-video');
    await claim();
    let d = await save();
    assert(d.shopAdProgress.strawHat === 1 && !d.ownedItems.length, JSON.stringify(d.shopAdProgress));
    await send('Page.reload');
    await click('.splash');
    await click('.shop-btn');
    await click('[data-tab="decor"]');
    assert(await evaluate(`document.querySelector('[data-item="strawHat"] .shop-video').textContent.includes('1/2')`), 'mất tiến độ');
    await click('[data-item="strawHat"] .shop-video');
    await claim();
    d = await save();
    assert(d.ownedItems.includes('strawHat') && d.equippedAccessory === 'strawHat' && !d.shopAdProgress.strawHat, JSON.stringify(d));
  });

  await step('phụ kiện mua từ bản trước vẫn còn', async () => {
    await boot({ ownedAccessories: ['tinyCrown'], equippedAccessory: 'tinyCrown' });
    const d = await save();
    assert(d.ownedItems.includes('tinyCrown') && d.equippedAccessory === 'tinyCrown', JSON.stringify(d));
  });

  await step('màn 1: đứng yên 5 giây thì có gợi ý', async () => {
    await boot();
    await enter();
    await evaluate(`(()=>{const h=__tls.scene.highlight.bind(__tls.scene);window.__hints=0;__tls.scene.highlight=(u,m)=>{window.__hints++;h(u,m)}})()`);
    await sleep(7000);
    assert((await evaluate('__hints')) >= 1, 'không gợi ý');
    await shot('hint');
  });

  await step('bản lưu cũ giữ nguyên xu, sao, booster', async () => {
    await boot({ coins: 777, stars: { 0: 3, 1: 2 }, boosters: { hint: 5 } });
    const d = await save();
    assert(d.coins === 777 && d.stars[1] === 2 && d.boosters.hint === 5 && d.boosters.undo === 1 && d.ownedItems.length === 0, JSON.stringify(d));
  });

  const sizes = [[360, 640, 'de'], [390, 844, 'vi'], [768, 1024, 'vi'], [1280, 720, 'vi'], [390, 844, 'fr'], [360, 640, 'th']];
  for (const [w, h, lang] of sizes) {
    await step(`${w}x${h} ${lang}: không tràn nút, không cắt badge`, async () => {
      const bad = [];
      const check = async (name) => {
        await sleep(450);
        await shot(`${w}x${h}-${lang}-${name}`);
        bad.push(...(await problems()).map((x) => `${name} ${x}`));
      };
      await boot({ coins: 9999, stars: { 0: 3 }, equippedAccessory: 'tinyCrown', ownedItems: ['tinyCrown'], mode: 'rush' }, { w, h, lang });
      await check('title');
      await click('.title-map');
      await check('map');
      await click('.map .shop-btn');
      for (const tab of ['boosters', 'decor', 'fx', 'coins']) {
        await click(`[data-tab="${tab}"]`);
        await check(`shop-${tab}`);
      }
      await click('.modal-head .btn-round');
      await click('.map .go-home');
      await enter();
      await check('play');
      await click('.play .hud-bar > .btn-round:first-child');
      await check('pause');
      await click('.modal-head .btn-round');
      await loseLevel();
      await check('lose');
      assert(!bad.length, bad.slice(0, 6).join('; '));
    });
  }
});
