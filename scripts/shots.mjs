// Soát màn Merge-2 bằng Chrome có sẵn (cần `npm run build` trước). Dùng: node scripts/shots.mjs [thư_mục_ảnh]
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { assert, run, sleep } from './cdp.mjs';

const OUT = process.argv[2] ?? '/dev/shm/tls-shots';

await run(OUT, async ({ base, send, evaluate, waitFor, tap, click, shot, step, resize }) => {
  const bad = [];
  const misses = async () => bad.push(...(await evaluate(`performance.getEntriesByType('resource').filter(e=>e.responseStatus>=400).map(e=>e.name)`)));
  const open = async (save, w = 390, h = 844, extra = '') => {
    await resize(w, h);
    await send('Page.navigate', { url: `${base}icon.svg` });
    await sleep(200);
    await evaluate(`localStorage.clear(); ${save ? `localStorage.setItem('tls.save', ${JSON.stringify(JSON.stringify(save))})` : ''}`);
    await send('Page.navigate', { url: `${base}?${extra.includes('lang=') ? '' : 'lang=vi&'}debug=1${extra}` });
    await waitFor(`document.querySelector('.splash')`);
    await evaluate(`document.querySelector('.splash').click()`);
    await waitFor(`document.querySelector('.play-btn, .intro')`);
    await sleep(600);
  };
  // bản lưu đã qua hướng dẫn; người mới tinh dùng `newbie`
  const newbie = { version: 3, hasSeenIntro: true, coins: 120 };
  const fresh = { ...newbie, ftueDone: true };
  const play = async () => {
    await click('.play-btn');
    await waitFor('window.__tls');
    await sleep(700);
  };
  const saved = () => evaluate(`JSON.parse(localStorage.getItem('tls.save'))`);
  const spot = (i) => evaluate(`__tls.board.spotOf(${i})`);
  const tapCell = async (i) => {
    const p = await spot(i);
    await tap(p.x, p.y);
    await sleep(120);
  };
  const mouse = (type, p) => send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: 1, clickCount: 1 });
  const cells = (expr) => evaluate(`__tls.state.board.map((c,i)=>[c,i]).filter(([c])=>${expr}).map(([,i])=>i)`);
  /** thẻ khách, nút, bàn đều nằm trọn trong khung, ô đủ to để chạm */
  const layout = async () => {
    const out = await evaluate(`(()=>{const out=[];const f=document.querySelector('.frame').getBoundingClientRect();
      for(const el of [...document.querySelectorAll('.topbar>:not(.fever),.progress-row>*,.order,.shelf-slot,.strip,.navrow button,.boardwrap')].filter(e=>e.offsetWidth)){const b=el.getBoundingClientRect();
        if(b.left<f.left-1||b.right>f.right+1||b.top<-1||b.bottom>innerHeight+1)out.push('lọt ngoài '+el.className);
        if(el.matches('.order')){const kids=[...el.querySelectorAll('.order-items,.tipbar,.serve,.order-pay')].map(e=>e.getBoundingClientRect());
          for(const k of kids)if(k.bottom>b.bottom+1||k.right>b.right+1)out.push('phiếu tràn nội dung');
          for(let i=0;i<kids.length;i++)for(let j=i+1;j<kids.length;j++){const A=kids[i],B=kids[j];if(Math.min(A.right,B.right)-Math.max(A.left,B.left)>1&&Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top)>2)out.push('phiếu đè nhau')}}
        if(!el.matches('.boardwrap,.topbar>*')&&el.scrollWidth>el.clientWidth+2)out.push('tràn ngang '+el.className+' '+el.textContent)}
      const bar=[...document.querySelectorAll('.topbar>:not(.fever)')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());
      for(let i=1;i<bar.length;i++)if(bar[i-1].right>bar[i].left+0.5)out.push('thanh trên chồng nhau');
      for(const [a,b] of [['.topbar','.progress-row'],['.progress-row','.orders'],['.topbar','.orders'],['.orders','.boardwrap'],['.boardwrap','.dock']]){const A=document.querySelector(a).getBoundingClientRect(),B=document.querySelector(b).getBoundingClientRect();
        if(Math.min(A.right,B.right)-Math.max(A.left,B.left)>1&&Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top)>1)out.push('chồng lấn '+a+'/'+b)}
      return out})()`);
    assert(!out.length, out.slice(0, 4).join(' | '));
    return `ô ${Math.round((await spot(0)).size / 0.82)}px`;
  };

  await step('migration bản lưu v2: giữ vàng, phụ kiện, bỏ QC; hoàn booster', async () => {
    await open({ version: 2, hasSeenIntro: true, coins: 500, removeAds: true, ownedItems: ['chefHat'], equippedAccessory: 'chefHat', stars: { 0: 3 }, boosters: { hint: 3, magnet: 1, undo: 1, bag: 1 } });
    await play();
    const s = await saved();
    assert(s.version === 3 && s.coins === 660 && s.removeAds && s.ownedItems.includes('chefHat') && s.equippedAccessory === 'chefHat', JSON.stringify([s.version, s.coins, s.removeAds, s.ownedItems]));
  });
  await step('bản lưu hỏng không trắng màn', async () => {
    await open({ ...fresh, merge: { shop: 9, shops: { 0: { shop: 0, board: [1] } }, cleared: 'x' }, energy: { value: 'a' } });
    await play();
    assert((await evaluate('__tls.state.board.length')) === 56, 'bàn sai');
    await misses();
  });
  await step('title', async () => {
    await open(fresh);
    await shot('390-title');
  });
  await step('tiệm 1 mở màn · 390x844', async () => {
    await play();
    await shot('390-shop1-start');
    const mascot = await evaluate(`Math.min(...[...document.querySelectorAll('.order .mascot')].map(e=>e.getBoundingClientRect().height))`);
    assert(mascot >= 44, `mascot nhỏ ${mascot}px`);
    const wraps = (await cells(`c?.t==='wrap'`)).length;
    assert(wraps === 17, `ô giấy ${wraps}`);
    return `${await layout()}, ${wraps}/56 ô giấy`;
  });
  await step('chạm Máy Sinh Đồ trừ 1⚡', async () => {
    const [gen] = await cells(`c?.t==='gen'`);
    const before = (await cells('!c')).length;
    await tapCell(gen);
    await sleep(500);
    const s = await saved();
    assert(s.energy.value === 99 && (await cells('!c')).length === before - 1, `⚡ ${s.energy.value}`);
  });
  await step('chạm-chọn: viền sáng món ghép được', async () => {
    const [a] = await evaluate('__tls.pairs()[0]');
    await tapCell(a);
    await sleep(300);
    await shot('390-shop1-selected');
  });
  await step('chạm-chạm ghép lên cấp', async () => {
    const [a, b] = await evaluate('__tls.pairs().find(([,b])=>__tls.state.board[b].t==="item")');
    const id = await evaluate(`__tls.state.board[${a}].id`);
    // bỏ chọn trước rồi chạm lần lượt
    const [empty] = await cells('!c');
    await tapCell(empty);
    await tapCell(a);
    await tapCell(b);
    const now = await evaluate(`__tls.state.board[${b}]?.id`);
    assert(now && now !== id && (await evaluate(`__tls.state.board[${a}]`)) === null, `${id} -> ${now}`);
    return `${id} → ${now}`;
  });
  await step('kéo-thả: xé giấy đúng bóng', async () => {
    await evaluate(`(()=>{const b=__tls.state.board;const w=b.findIndex(c=>c?.t==='wrap'&&c.id==='bake-2');const e=b.findIndex(c=>!c);b[e]={t:'item',id:'bake-2'};window.__p=[e,w]})()`);
    const [from, to] = await evaluate('__p');
    const a = await spot(from);
    const z = await spot(to);
    await mouse('mousePressed', a);
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', { x: a.x + ((z.x - a.x) * i) / 6, y: a.y + ((z.y - a.y) * i) / 6 });
    await sleep(200);
    await shot('390-shop1-dragging');
    await mouse('mouseReleased', z);
    await sleep(90);
    await shot('390-shop1-unwrap');
    assert((await evaluate(`__tls.state.board[${to}].t + __tls.state.board[${to}].id`)) === 'itembake-3', 'không xé được giấy');
  });
  await step('bán + hoàn tác 5s', async () => {
    const [at] = await cells(`c?.t==='item'&&c.id==='bake-3'`);
    const coins = (await saved()).coins;
    // món vừa ghép đang được chọn sẵn
    if (!(await evaluate(`!!document.querySelector('.strip-sell')`))) await tapCell(at);
    await click('.strip-sell');
    assert((await saved()).coins === coins + 4, 'không cộng vàng');
    await shot('390-shop1-sold');
    await click('.strip-undo');
    assert((await saved()).coins === coins && (await evaluate(`__tls.state.board[${at}]?.id`)) === 'bake-3', 'hoàn tác hỏng');
  });
  await step('kho tạm cất và lấy', async () => {
    const [at] = await cells(`c?.t==='item'&&c.id==='bake-3'`);
    if (!(await evaluate(`!!document.querySelector('.strip-store')`))) await tapCell(at);
    await click('.strip-store');
    assert((await saved()).merge.shops[0].bag[0] === 'bake-3', 'chưa vào kho');
    await click('.open-bag');
    await shot('390-shop1-bag');
    await click('.bag-slot:not(:disabled)');
    assert((await saved()).merge.shops[0].bag[0] === null, 'chưa lấy ra');
  });
  await step('bàn kín: không trừ ⚡, sáng cặp ghép', async () => {
    await evaluate(`(()=>{const b=__tls.state.board;window.__keep=b.slice();b.forEach((c,i)=>{if(!c)b[i]={t:'item',id:'candy-1'}})})()`);
    const before = (await saved()).energy.value;
    const [gen] = await cells(`c?.t==='gen'`);
    await tapCell(gen);
    await sleep(300);
    await shot('390-shop1-full');
    assert((await saved()).energy.value === before, 'bị trừ năng lượng');
    assert(!(await evaluate(`!!document.querySelector('.toast')`)), 'còn chú thích bàn kín');
    await evaluate(`__keep.forEach((c,i)=>__tls.state.board[i]=c)`);
  });
  await step('đủ món → nút GIAO → giao đơn', async () => {
    await evaluate(`(()=>{const b=__tls.state.board;for(const id of __tls.state.orders[0].items){const e=b.findIndex(c=>!c);b[e]={t:'item',id}}})()`);
    await waitFor(`document.querySelector('.serve')`);
    await sleep(300);
    await shot('390-shop1-ready');
    const coins = (await saved()).coins;
    await click('.order-ready');
    await sleep(500);
    await shot('390-shop1-served');
    const s = await saved();
    assert(s.coins > coins && s.merge.shops[0].served === 1 && s.hearts === 1, JSON.stringify([s.coins, s.hearts]));
    await sleep(900);
  });
  await step('Hóa Đơn Chốt Ca → mở Tiệm 2', async () => {
    await evaluate(`(()=>{const s=__tls.state;s.orders=[s.orders[0]];s.called=5;s.served=4;const b=s.board;for(const id of s.orders[0].items){const e=b.findIndex(c=>!c);b[e]={t:'item',id}}})()`);
    await waitFor(`document.querySelector('.order-ready')`);
    await click('.order-ready');
    await waitFor(`document.querySelector('.receipt-claim')`);
    await sleep(500);
    await shot('390-receipt');
    const coins = (await saved()).coins;
    await click('.receipt-claim');
    await waitFor(`window.__tls.state.shop === 1`);
    await sleep(900);
    const s = await saved();
    assert(s.coins === coins + 80 + 40 && s.stars.shop0 === 3 && s.merge.cleared.includes(0) && s.merge.shop === 1, JSON.stringify([s.coins - coins, s.merge.cleared]));
    assert(!(await evaluate(`!!document.querySelector('.ad-overlay')`)), 'interstitial ở ca 1');
    await shot('390-shop2');
    return await layout();
  });
  await step('tiệm 2 · 768x1024', async () => {
    const save = await saved();
    await open(save, 768, 1024);
    await play();
    await shot('768-shop2');
    const info = await layout();
    await misses();
    return info;
  });
  await step('tiệm 3 (VIP) · 375x667', async () => {
    await open({ ...fresh, merge: { shop: 2, shops: {}, cleared: [0, 1] } }, 375, 667);
    await play();
    await evaluate(`Object.assign(__tls.state.orders[0],{vip:true,items:['flower-5','ribbon-3']})`);
    await sleep(500);
    await shot('375-shop3');
    const mascot = await evaluate(`Math.min(...[...document.querySelectorAll('.order .mascot')].map(e=>e.getBoundingClientRect().height))`);
    assert(mascot >= 36, `mascot nhỏ ${mascot}px`);
    return await layout();
  });
  await step('iPad ngang · 1024x768', async () => {
    await open({ ...fresh, merge: { shop: 2, shops: {}, cleared: [0, 1] } }, 1024, 768);
    await play();
    await shot('1024-shop3');
    return await layout();
  });
  await step('bản đồ + shop + intro', async () => {
    await open({ ...fresh, merge: { shop: 1, shops: {}, cleared: [0] } });
    await click('.title-map');
    await sleep(600);
    await shot('390-map');
    await click('.map-tools .shop-btn');
    await sleep(500);
    await shot('390-shop-modal');
    await open(fresh, 390, 844, '&intro=1');
    await sleep(1200);
    await shot('390-intro1');
    await click('.next-btn');
    await sleep(2200);
    await shot('390-intro2');
    await click('.next-btn');
    await sleep(2000);
    await shot('390-intro3');
    await misses();
  });

  // ---------- Đợt 2 ----------
  const count = async (sel) => evaluate(`document.querySelectorAll('${sel}').length`);
  const energyNow = async () => (await saved()).energy.value;
  const gens = () => cells(`c?.t==='gen'`);
  const freeCells = () => cells('!c');
  /** chạm máy và trả về món vừa nhả */
  const produce = async () => {
    const before = await evaluate(`JSON.stringify(__tls.state.board)`);
    const [gen] = await gens();
    await tapCell(gen);
    await sleep(450);
    return evaluate(`(()=>{const old=${before};const i=__tls.state.board.findIndex((c,i)=>c?.t==='item'&&!old[i]);return i<0?null:__tls.state.board[i].id})()`);
  };
  const level = (id) => Number(id?.split('-')[1]);
  const watch = async () => {
    await waitFor(`document.querySelector('.ad-claim:not(:disabled)')`, 12000);
    await click('.ad-claim');
    await sleep(500);
  };
  const shop2 = (more = {}) => ({ ...fresh, tutorialDone: true, merge: { shop: 1, shops: {}, cleared: [0] }, ...more });

  await step('bản lưu Đợt 1: mặc định công tắc, chuỗi lửa, sổ tay ghi bù', async () => {
    await open(shop2());
    await play();
    const s = await saved();
    assert(s.boost === 1 && s.streak.level === 1 && s.album.found.includes('bake-6') && !s.album.claimed.length, JSON.stringify([s.boost, s.streak, s.album.found.length]));
  });
  await step('công tắc ×2 khóa tới đơn thứ 3, mở rồi ra cấp 2 tốn 2⚡', async () => {
    await open({ ...fresh, tutorialDone: true });
    await play();
    await click('.boost-btn');
    assert((await saved()).boost === 1, 'mở quá sớm');
    await evaluate('__tls.state.served=2');
    await sleep(400);
    await click('.boost-btn');
    assert((await saved()).boost === 2, 'chưa lên ×2');
    const before = await energyNow();
    const id = await produce();
    assert(level(id) === 2 && (await energyNow()) === before - 2, `${id} ${await energyNow()}`);
    await click('.boost-btn');
    assert((await saved()).boost === 1, 'Tiệm 1 không được có ×4');
  });
  await step('×4 ở Tiệm 2: tốn 4⚡ ra cấp 3–4; thiếu ⚡ thì về ×1', async () => {
    await open(shop2({ boost: 4 }));
    await play();
    const id = await produce();
    assert(level(id) >= 3 && (await energyNow()) === 96, `${id} ${await energyNow()}`);
    await open(shop2({ boost: 4, energy: { value: 3, at: Date.now() } }));
    await play();
    const low = await produce();
    const s = await saved();
    assert(level(low) <= 2 && s.boost === 1 && s.energy.value === 2, JSON.stringify([low, s.boost, s.energy.value]));
  });
  await step('cạn ⚡ → Cửa hàng mở đúng tab ⚡, video +25⚡ dùng hạn mức ngày', async () => {
    await open(shop2({ energy: { value: 0, at: Date.now() } }));
    await play();
    await produce();
    await waitFor(`document.querySelector('[data-tab=energy][aria-selected=true]')`);
    await click('[data-item="energy.25"] .shop-video');
    await watch();
    assert((await energyNow()) === 25 && (await saved()).adStats.refillsToday === 1, `⚡ ${await energyNow()}`);
  });
  await step('Giờ Cao Điểm: +1 cấp miễn phí, đếm lượt, viền sáng', async () => {
    await open(shop2({ streak: { level: 3, heat: 70000, rush: 3 } }));
    await play();
    assert(await evaluate(`!!document.querySelector('.fever-3')`), 'không có thanh lửa');
    const id = await produce();
    const s = await saved();
    assert(level(id) >= 2 && s.streak.rush === 2 && s.energy.value === 99 && s.merge.shops[1].feverUps === 1, JSON.stringify([id, s.streak, s.merge.shops[1].feverUps]));
    await shot('390-rush');
  });
  await step('bàn ×2 + bong bóng bản sao (ghép ≥ C4)', async () => {
    await open(shop2({ boost: 2, streak: { level: 2, heat: 60000, rush: 0 } }));
    await play();
    await evaluate(`(()=>{const b=__tls.state.board;const e=b.map((c,i)=>c?-1:i).filter(i=>i>=0);b[e[0]]={t:'item',id:'tea-3'};b[e[1]]={t:'item',id:'tea-3'};window.__p=[e[0],e[1]];window.__r=Math.random;Math.random=()=>0.01})()`);
    const [a, b] = await evaluate('__p');
    await tapCell(a);
    await tapCell(b);
    await evaluate('Math.random=window.__r');
    await sleep(800);
    assert((await cells(`c?.t==='bubble'&&c.id==='tea-4'`)).length === 1, 'không có bong bóng');
    await shot('390-board-x2-bubble');
    return await layout();
  });
  await step('bong bóng: mở bằng Vàng, xem video, hết giờ nổ +2🪙', async () => {
    const [at] = await cells(`c?.t==='bubble'`);
    await tapCell(at);
    await waitFor(`document.querySelector('.bubble-buy')`);
    await sleep(400);
    await shot('390-bubble-modal');
    let coins = (await saved()).coins;
    await click('.bubble-buy');
    assert((await saved()).coins === coins - 36 && (await evaluate(`__tls.state.board[${at}].t`)) === 'item', 'mua hỏng ');
    const [e1, e2] = await freeCells();
    await evaluate(`__tls.state.board[${e1}]={t:'bubble',id:'tea-4',left:60000}`);
    await tapCell(e1);
    coins = (await saved()).coins;
    await click('.bubble-watch');
    await watch();
    assert((await saved()).coins === coins && (await evaluate(`__tls.state.board[${e1}].t`)) === 'item', 'video hỏng');
    await evaluate(`__tls.state.board[${e2}]={t:'bubble',id:'tea-4',left:400}`);
    await sleep(1200);
    assert((await evaluate(`__tls.state.board[${e2}]`)) === null && (await saved()).coins === coins + 2, 'không nổ');
  });
  await step('Sổ Tay: chấm đỏ, nhận thưởng, 9 trang', async () => {
    assert((await count('.open-album .new-dot')) === 1, 'không có chấm đỏ');
    await click('.open-album');
    await waitFor(`document.querySelector('.album')`);
    await sleep(500);
    assert((await count('.album-tabs button')) === 9, 'thiếu trang');
    const before = await saved();
    await click('.album-item.waiting');
    const s = await saved();
    assert(s.coins > before.coins && s.album.claimed.length === 1, JSON.stringify([s.coins - before.coins, s.album.claimed]));
    await shot('390-album');
    await click('.album-tabs button:nth-child(7)');
    assert((await count('.album-item')) === 10, 'trang 7 phải đủ 10 món');
    await shot('390-album-p7');
  });
  await step('bản đồ: Tiệm 1 lên đèn, Tiệm 2 có tiến độ', async () => {
    await open(shop2());
    await click('.title-map');
    await sleep(700);
    const looks = await evaluate(`[...document.querySelectorAll('.facade')].map(e=>e.dataset.look).join()`);
    assert(looks === 'locked,locked,locked,locked,locked,locked,locked,plain,lit' || looks === 'locked,plain,lit,locked,locked,locked,locked,locked,locked', looks);
    await evaluate(`document.querySelector('.floor[data-shop="0"]').scrollIntoView({block:'end'})`);
    await sleep(500);
    await shot('390-map-lit');
  });
  await step('12 ngôn ngữ · 375x667: không chữ nào bị cắt ở thanh đáy', async () => {
    const cut = [];
    for (const lang of ['vi', 'en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'th', 'id', 'es', 'fr', 'de', 'pt-BR']) {
      await open(shop2(), 375, 667, `&lang=${lang}`);
      await play();
      const out = await evaluate(`[...document.querySelectorAll('.navrow span, .shift')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)`);
      if (out.length) cut.push(`${lang}: ${out.join('/')}`);
      await layout().catch((e) => cut.push(`${lang}: ${e.message}`));
    }
    await misses();
    assert(!cut.length, cut.join(' · '));
  });
  // ---------- Đợt 3 ----------
  const at3 = (shop, more = {}) => ({ ...fresh, tutorialDone: true, coins: 2000, merge: { shop, shops: {}, cleared: Array.from({ length: shop }, (_, i) => i) }, ...more });
  /** đặt món vào ô trống, trả về chỉ số ô */
  const put = (...ids) => evaluate(`(()=>{const b=__tls.state.board;return ${JSON.stringify(ids)}.map(id=>{const e=b.findIndex(c=>!c);b[e]={t:'item',id};return e})})()`);
  const dragTool = async (tool, cell) => {
    const a = await evaluate(`(()=>{const b=document.querySelector('.tool-${tool}').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
    const z = await spot(cell);
    await mouse('mousePressed', a);
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', { x: a.x + ((z.x - a.x) * i) / 6, y: a.y + ((z.y - a.y) * i) / 6 });
    await mouse('mouseReleased', z);
    await sleep(350);
  };
  for (const [shop, name] of [[3, 'shop4-cafe'], [5, 'shop6-pottery'], [6, 'shop7-icecream'], [8, 'shop9-greenhouse']]) {
    await step(`Tiệm ${shop + 1}: sinh đúng chuỗi, đủ hình`, async () => {
      await open(at3(shop));
      await play();
      const made = [];
      for (let i = 0; i < 4; i++) made.push(await produce());
      assert(made.every(Boolean), made.join());
      // bày thêm cả hai chuỗi của tiệm để soát hình
      const chains = [...new Set(made.map((id) => id.split('-')[0]))];
      await evaluate(`(()=>{const b=__tls.state.board;const ids=[];for(const c of ${JSON.stringify(chains)})for(let l=1;l<=6;l++)ids.push(c+'-'+l);
        for(const id of ids){if(!['coffee','clay','ice','cloud','cookie','brush','card','wing'].includes(id.split('-')[0])||(['cookie','brush','card','wing'].includes(id.split('-')[0])&&+id.split('-')[1]>4))continue;const e=b.findIndex(c=>!c);if(e>=0)b[e]={t:'item',id}}})()`);
      await sleep(500);
      await shot(`390-${name}`);
      return `${await layout()} · ${made.join(' ')}`;
    });
  }
  await step('Kéo Tách Đôi và Sao Hợp Nhất: kéo thả, trừ đúng số', async () => {
    await open(at3(5, { tools: { star: 1, split: 1 }, toolGifts: [2, 5] }));
    await play();
    const [a] = await put('clay-3');
    await dragTool('split', a);
    let s = await saved();
    assert(s.tools.split === 0 && (await cells(`c?.id==='clay-2'`)).length >= 2, 'tách hỏng ' + JSON.stringify(s.tools));
    const [b] = await put('clay-5');
    await dragTool('star', b);
    s = await saved();
    assert(s.tools.star === 0 && (await evaluate(`__tls.state.board[${b}].id`)) === 'clay-6', 'sao hỏng ' + JSON.stringify(s.tools));
    await shot('390-tools');
  });
  await step('quà đạo cụ một lần khi tới Tiệm 6', async () => {
    await open(at3(5));
    await play();
    const s = await saved();
    assert(s.tools.star === 1 && s.tools.split === 1, JSON.stringify(s.tools));
  });
  await step('sự kiện: ghép cộng điểm, đạt mốc nhận ⚡', async () => {
    await open(at3(1));
    await play();
    await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('tls.save'));return s.event})()`);
    const before = (await saved()).event;
    const [a, b] = await put('tea-4', 'tea-4');
    await tapCell(a);
    await tapCell(b);
    await sleep(400);
    const s = await saved();
    assert(s.event.points >= before.points + 8, `${before.points} -> ${s.event.points}`);
    return `+${s.event.points - before.points} điểm`;
  });
  await step('Nhiệm Vụ Ngày: chấm đỏ, mở Rương Bất Ngờ một lần', async () => {
    await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('tls.save'));for(const q of s.daily.quests)q.done=q.goal;localStorage.setItem('tls.save',JSON.stringify(s))})()`);
    const save = await saved();
    await open(save);
    await play();
    assert((await count('.quest-btn .new-dot')) === 1, 'không có chấm đỏ');
    await click('.quest-btn');
    await waitFor(`document.querySelector('.quests')`);
    await sleep(500);
    await shot('390-quests');
    const before = await saved();
    await click('.chest-btn');
    const s = await saved();
    assert(s.daily.opened && JSON.stringify([s.coins, s.energy.value, s.tools]) !== JSON.stringify([before.coins, before.energy.value, before.tools]), 'rương rỗng');
    assert(await evaluate(`document.querySelector('.chest-btn').disabled`), 'mở được lần hai');
  });
  const openShopAt = async (tab) => {
    await click('.title-links .shop-btn');
    await waitFor(`document.querySelector('.shop-tabs')`);
    await click(`[data-tab=${tab}]`);
    await sleep(500);
  };
  const press = async (id, sel = '.shop-buy') => {
    const ok = await evaluate(`(()=>{const el=document.querySelector('[data-item="${id}"] ${sel}');el?.scrollIntoView({block:'center'});if(!el||el.disabled)return false;el.click();return true})()`);
    assert(ok, 'không bấm được ' + id + ' ' + sel);
    await sleep(850);
  };
  const columns = () => evaluate(`getComputedStyle(document.querySelector('.shop-list')).gridTemplateColumns.split(' ').length`);
  const modalFits = () => evaluate(`(()=>{const m=document.querySelector('.modal').getBoundingClientRect();return [...document.querySelectorAll('.shop-item')].filter(e=>{const b=e.getBoundingClientRect();return b.left<m.left||b.right>m.right||e.scrollWidth>e.clientWidth+1}).map(e=>e.dataset.item)})()`);
  await step('cửa hàng 390: mua Búa, Sao, Bình +50⚡, ô kho, bấm đúp chỉ tính một', async () => {
    await open({ ...fresh, coins: 3000, energy: { value: 10, at: Date.now() }, merge: { shop: 0, shops: {}, cleared: [] } });
    await openShopAt('energy');
    await shot('390-shop-energy');
    assert((await columns()) === 2, 'không phải 2 cột');
    await evaluate(`document.querySelector('.modal-body').scrollTop=600`);
    assert(await evaluate(`(()=>{const a=document.querySelector('.shop-coins').getBoundingClientRect(),m=document.querySelector('.modal-body').getBoundingClientRect();return a.top>=m.top-1&&a.bottom<m.bottom})()`), 'cuộn mất số Vàng');
    await shot('390-shop-energy-scrolled');
    await evaluate(`document.querySelector('.modal-body').scrollTop=0`);
    assert(!(await modalFits()).length, 'thẻ tràn ' + (await modalFits()));
    await press('energy.50');
    await evaluate(`(()=>{const b=document.querySelector('[data-item="tool.mallet"] .shop-buy');b.click();b.click()})()`);
    await sleep(850);
    await press('tool.star');
    await press('bag.5');
    const s = await saved();
    assert(s.coins === 3000 - 100 - 80 - 90 - 100 && s.tools.mallet === 1 && s.tools.star === 1 && s.bagSlots === 5 && s.energy.value >= 60, JSON.stringify([s.coins, s.tools, s.bagSlots, s.energy.value]));
    assert((await count('[data-item="bag.6"]')) === 1 && (await count('[data-item="bag.5"]')) === 0, 'không chuyển sang ô kho kế');
  });
  await step('cửa hàng: mua và trang bị skin bàn + hiệu ứng, không đủ Vàng báo đúng', async () => {
    await click('[data-tab=board]');
    await sleep(500);
    await press('skin.bluepot');
    assert((await saved()).boardSkin === 'bluepot' && (await count('[data-item="skin.bluepot"] .shop-equip.btn-on')) === 1, 'mua xong chưa trang bị');
    await press('skin.oak', '.shop-equip');
    await press('skin.bluepot', '.shop-equip');
    await shot('390-shop-board');
    await click('[data-tab=mascot]');
    await sleep(500);
    await shot('390-shop-mascot');
    await click('[data-tab=fx]');
    await sleep(500);
    await press('fx.sakura');
    await shot('390-shop-fx');
    await click('[data-tab=packs]');
    await sleep(400);
    await shot('390-shop-packs');
    const s = await saved();
    assert(s.boardSkin === 'bluepot' && s.equippedTapFx === 'sakura', JSON.stringify([s.boardSkin, s.equippedTapFx]));
    await open({ ...s, coins: 0 });
    await openShopAt('energy');
    await press('tool.star');
    assert((await count('.shop-note.no')) === 1 && (await saved()).coins === 0, 'không báo thiếu vàng');
  });
  await step('tải lại: giữ đồ đã mua; thanh đạo cụ, Búa phá khóa, skin mới vào ván', async () => {
    const save = await saved();
    await open(save);
    await play();
    let s = await saved();
    assert(s.boardSkin === 'bluepot' && s.equippedTapFx === 'sakura' && s.bagSlots === 5 && s.tools.mallet === 1 && s.tools.star === 1, JSON.stringify([s.boardSkin, s.tools, s.bagSlots]));
    assert((await evaluate('__tls.state.bag.length')) === 5 && (await count('.toolrail [data-tool]')) === 2, 'thiếu ô kho hoặc đạo cụ');
    await shot('390-skin-bluepot-tools');
    const [at] = await cells(`c?.t==='wrap'`);
    await click('[data-tool=mallet]');
    await tapCell(at);
    await sleep(400);
    s = await saved();
    assert(s.tools.mallet === 0 && (await evaluate(`__tls.state.board[${at}].t`)) === 'item', 'búa không phá');
    return await layout();
  });
  await step('ProMax: Bình 120⚡, Gói Khởi Đầu, Rương văng 3 món', async () => {
    await open({ ...fresh, coins: 3000, merge: { shop: 0, shops: {}, cleared: [] } });
    await openShopAt('packs');
    await press('perk.bigTank');
    await press('pack.starter');
    await click('[data-tab=energy]');
    await press('tool.chest');
    let s = await saved();
    assert(s.perks.bigTank && s.tools.chest === 1 && s.tools.split === 2 && s.coins === 3000 - 900 - 450 + 150 - 120, JSON.stringify([s.perks, s.tools, s.coins]));
    await open(s);
    await play();
    await sleep(900);
    s = await saved();
    assert(s.tools.chest === 0, 'rương chưa mở');
    assert((await evaluate(`document.querySelector('.chip.energy').textContent`)).includes('120'), 'trần ⚡ chưa nâng');
  });
  await step('cửa hàng · lưới 3 cột iPad 768x1024', async () => {
    await open({ ...fresh, coins: 500 }, 768, 1024);
    await openShopAt('energy');
    await shot('768-shop');
    assert((await columns()) === 3, 'không phải 3 cột: ' + (await columns()));
    assert(!(await modalFits()).length, 'thẻ tràn ' + (await modalFits()));
    await click('[data-tab=board]');
    await sleep(400);
    await shot('768-shop-board');
  });
  await step('Phố Đêm Vô Tận: mở sau Tiệm 9, chốt ca sang đêm kế', async () => {
    await open(at3(9));
    await play();
    assert((await evaluate('__tls.state.shop')) === 9, 'không vào Phố Đêm');
    await shot('390-night');
    await evaluate(`(()=>{const s=__tls.state;s.orders=[s.orders[0]];s.called=6;s.served=5;const b=s.board;for(const id of s.orders[0].items){const e=b.findIndex(c=>!c);b[e]={t:'item',id}}})()`);
    await waitFor(`document.querySelector('.order-ready')`);
    await click('.order-ready');
    await waitFor(`document.querySelector('.receipt-claim')`);
    await click('.receipt-claim');
    await waitFor(`window.__tls?.state.night === 1`);
    return `đêm ${1 + (await evaluate('__tls.state.night'))}`;
  });
  await step('bản đồ 3 tòa + Phố Đêm', async () => {
    await open(at3(6));
    await click('.title-map');
    await sleep(700);
    assert((await count('.facade')) === 9 && (await count('.night-card:disabled')) === 1, 'bản đồ thiếu');
    await shot('390-map-wave3');
    await evaluate(`document.querySelector('.night-card').scrollIntoView({block:'end'})`);
    await sleep(400);
    await shot('390-map-wave3-end');
  });
  await step('Tiệm 7 · iPad 768x1024', async () => {
    await open(at3(6, { tools: { star: 2, split: 1 }, toolGifts: [2, 5] }), 768, 1024);
    await play();
    for (let i = 0; i < 4; i++) await produce();
    await shot('768-shop7');
    return await layout();
  });
  await step('Tiệm 4 · 375x667 có đạo cụ và chuỗi lửa', async () => {
    await open(at3(3, { tools: { star: 2, split: 1 }, toolGifts: [2, 5], streak: { level: 3, heat: 70000, rush: 3 } }), 375, 667);
    await play();
    await shot('375-shop4');
    return await layout();
  });
  // ---------- Đợt 4 ----------
  const info = (i) => evaluate(`__tls.state.board[${i}]`);
  await step('bàn mở màn Tiệm 1: domino, không lặp Bột', async () => {
    await open(fresh);
    await play();
    await sleep(600);
    const flour = (await cells(`c?.t==='item'&&c.id==='bake-2'`)).length;
    const locked = (await cells(`c?.t==='wrap'`)).length;
    assert(flour <= 3 && locked === 17, `bột mở ${flour}, khóa ${locked}`);
    await shot('390-t1-open');
  });
  await step('thùng gỗ bung khi ghép sát cạnh, Đơn Nóng, Máy Chế Biến', async () => {
    await open(at3(1));
    await play();
    const [crate] = await cells(`c?.t==='crate'`);
    const [conv] = await cells(`c?.t==='conv'`);
    assert(crate !== undefined && conv !== undefined && (await count('.order-hot')) === 1, 'thiếu thùng / máy / đơn nóng');
    await sleep(600);
    await shot('390-t2-open');
    // ghép ngay cạnh một thùng
    const [a, b] = await evaluate(`(()=>{const s=__tls.state,b=s.board;const near=[${crate}-7,${crate}+7,${crate}-1,${crate}+1].filter(i=>i>=0&&i<56);
      const to=near.find(i=>!b[i]||b[i].t==='item');const from=b.findIndex((c,i)=>!c&&i!==to);b[to]={t:'item',id:'tea-1'};b[from]={t:'item',id:'tea-1'};return [from,to]})()`);
    const hp = (await info(crate)).hp;
    await tapCell(a);
    await tapCell(b);
    await sleep(400);
    const after = await info(crate);
    assert(hp > 1 ? after.hp === hp - 1 : after.t === 'item', 'thùng không bung ' + JSON.stringify(after));
    // nạp Trà đá C3 vào máy rồi lấy mẻ
    const [feed] = await put('tea-3');
    await tapCell(feed);
    await tapCell(conv);
    await sleep(300);
    const left = (await info(conv)).left;
    assert(left >= 3, 'chưa nạp được ' + left);
    await shot('390-t2-conv');
    const items = (await cells(`c?.t==='item'`)).length;
    await tapCell(conv);
    await sleep(500);
    assert((await info(conv)).left === left - 1 && (await cells(`c?.t==='item'`)).length === items + 1, 'mẻ không nhả');
  });
  await step('chụp kính nứt rồi vỡ, lò quá nhiệt văng bột, chạm để dọn', async () => {
    await open(at3(4));
    await play();
    const [glass] = await cells(`c?.t==='glass'`);
    assert(glass !== undefined, 'không có kính');
    await evaluate(`__tls.state.board[${glass}].hp=1`);
    const [gen] = await cells(`c?.t==='gen'`);
    await evaluate(`window.__r=Math.random;Math.random=()=>0.05`);
    for (let i = 0; i < 6; i++) await tapCell(gen);
    await evaluate('Math.random=window.__r');
    await sleep(500);
    const scrap = await cells(`c?.t==='scrap'`);
    assert(scrap.length > 0, 'không văng bột');
    await shot('390-t5-heat');
    await tapCell(scrap[0]);
    assert((await info(scrap[0])) === null, 'không dọn được');
    const [locked] = await cells(`c?.t==='glass'&&c.hp===2`);
    const id = (await info(locked)).id;
    const [match] = await put(id);
    await tapCell(match);
    await tapCell(locked);
    assert((await info(locked)).t === 'item', 'thả món trùng không phá kính');
  });
  await step('Hóa Đơn Chốt Ca chấm 1–3★', async () => {
    await open(at3(1));
    await play();
    await evaluate(`(()=>{const s=__tls.state;s.spent=38;s.orders=[s.orders[0]];s.called=7;s.served=6;const b=s.board;for(const id of s.orders[0].items){const e=b.findIndex(c=>!c);b[e]={t:'item',id}}})()`);
    await waitFor(`document.querySelector('.order-ready')`);
    await click('.order-ready');
    await waitFor(`document.querySelector('.star-row')`);
    await sleep(900);
    assert((await count('.star-row i.on')) === 2, 'sai số sao');
    await shot('390-receipt-stars');
  });
  await step('iPad: hai cột, Kệ Kho kéo thả hai chiều', async () => {
    for (const [w, h] of [[768, 1024], [1024, 768]]) {
      await open(at3(4, { bagSlots: 8 }), w, h);
      await play();
      assert((await count('.shelf-slot')) === 8 && (await evaluate(`document.querySelector('.shelf').offsetWidth`)) > 0, 'không có kệ kho');
      const drag = async (a, z) => {
        await mouse('mousePressed', a);
        for (let i = 1; i <= 6; i++) await mouse('mouseMoved', { x: a.x + ((z.x - a.x) * i) / 6, y: a.y + ((z.y - a.y) * i) / 6 });
        await mouse('mouseReleased', z);
        await sleep(350);
      };
      const slot = () => evaluate(`(()=>{const b=document.querySelector('[data-shelf="0"]').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
      const [from] = await put('feast-2');
      await sleep(200);
      await drag(await spot(from), await slot());
      assert((await evaluate('__tls.state.bag[0]')) === 'feast-2' && (await info(from)) === null, 'không cất được');
      await drag(await slot(), await spot(from));
      assert((await evaluate('__tls.state.bag[0]')) === null && (await info(from))?.id === 'feast-2', 'không kéo ra được');
      await put('feast-3');
      await drag(await spot(from), await slot());
      await produce();
      await sleep(500);
      await shot(`${w}-wide`);
      await layout();
    }
    await open(at3(1), 1440, 900);
    await play();
    await shot('1440-wide');
    return await layout();
  });

  // ---------- bàn tay 3 bước ----------
  const stepName = () => evaluate(`document.querySelector('.ftue')?.dataset.ftue ?? null`);
  /** đầu ngón tay nằm trong ô/nút đích; không chữ, không lớp mờ, không chặn chạm; đủ giao diện */
  const hand = async (target) => {
    const out = await evaluate(`(()=>{const out=[];const host=document.querySelector('.ftue'),h=host.getBoundingClientRect(),el=host.querySelector('.ftue-hand');
      const x=h.x+ +el.dataset.x,y=h.y+ +el.dataset.y,b=${target};
      if(x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)out.push('lệch tay '+JSON.stringify([x,y,b]));
      if(host.textContent.trim())out.push('có chữ');
      if(getComputedStyle(host).pointerEvents!=='none')out.push('chặn chạm');
      if(document.querySelector('.ftue-dim,.ftue-caption,.micro'))out.push('còn lớp mờ/chú thích');
      for(const q of ['.progress-row','.open-shop',innerWidth<700?'.open-bag':'.shelf','.open-album','.open-map']){const e=document.querySelector(q);if(!e||!e.offsetWidth||getComputedStyle(e).visibility==='hidden')out.push('ẩn '+q)}
      return out})()`);
    assert(!out.length, out.join(' | '));
  };
  const cellBox = (i) => `(()=>{const p=__tls.board.spotOf(${i}),w=p.size/0.82;return {x:p.x-w/2,y:p.y-w/2,w,h:w}})()`;
  const serveBox = `(()=>{const b=document.querySelector('[data-order="0"] .serve').getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}})()`;
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    await step(`bàn tay 3 bước Tiệm 1 · ${w}x${h}`, async () => {
      await open(newbie, w, h);
      await play();
      await waitFor(`document.querySelector('.ftue-hand')`);
      await sleep(400);
      const oven = await evaluate(`__tls.state.board.findIndex(c=>c?.t==='gen'&&c.g==='oven')`);
      assert((await stepName()) === 'tap' && (await count('.ftue-x')) === 1, 'thiếu bước 1');
      await hand(cellBox(oven));
      await shot(`${w}-ftue1-tap`);
      await tapCell(oven);
      await sleep(800);
      assert((await stepName()) === 'merge', 'không sang bước ghép');
      const [to, from] = await cells(`c?.t==='item'&&c.id==='bake-2'`);
      // bàn tay xuất phát từ một trong hai món giống nhau
      await hand(cellBox(from)).catch(() => hand(cellBox(to)));
      assert((await count('.ftue-line path')) === 1, 'thiếu nét đứt');
      await shot(`${w}-ftue2-merge`);
      await tapCell(from);
      await tapCell(to);
      await sleep(900);
      assert((await stepName()) === 'serve', 'không sang bước giao');
      await hand(serveBox);
      await shot(`${w}-ftue3-serve`);
      await click('[data-order="0"] .serve');
      await sleep(1900);
      assert((await saved()).ftueDone && !(await stepName()), 'chưa tắt hướng dẫn');
      return await layout();
    });
  }
  await step('nút × tắt vĩnh viễn; người cũ và Tiệm 2 không thấy lại', async () => {
    await open(newbie);
    await play();
    await click('.ftue-x');
    await sleep(300);
    assert((await saved()).ftueDone && !(await stepName()), 'không tắt được');
    await open({ version: 3, hasSeenIntro: true, coins: 50, merge: { shop: 0, shops: {}, cleared: [0] } });
    await play();
    assert(!(await stepName()), 'người cũ bị dạy lại');
    await open({ ...newbie, merge: { shop: 1, shops: {}, cleared: [0] } });
    await play();
    assert(!(await stepName()), 'Tiệm 2 còn hướng dẫn');
  });
  await step('người mới: Title → Chơi ngay vào thẳng bàn, không qua slide', async () => {
    await open(null);
    assert((await count('.intro')) === 0 && (await count('.play-btn')) === 1, 'vẫn qua intro');
    await play();
    await waitFor(`document.querySelector('.ftue-hand')`);
  });
  await step('Cài đặt → Xem lại hướng dẫn chạy bàn tập, không đụng bản lưu', async () => {
    await open(at3(2));
    await play();
    const snap = async () => {
      const s = await saved();
      return JSON.stringify([s.coins, s.merge.shop, s.merge.cleared, s.merge.shops['2'].served, s.merge.shops['0'] ?? null, s.ftueDone]);
    };
    const before = await snap();
    await click('.open-settings');
    await click('.replay-ftue');
    await waitFor(`document.querySelector('.play.practice .ftue-hand')`);
    await sleep(600);
    await shot('390-ftue-replay');
    await click('.ftue-x');
    await sleep(800);
    assert((await count('.play.practice')) === 0 && (await snap()) === before, 'bản lưu bị đổi ' + (await snap()));
  });

  // ---------- khung Mobile / iPad ----------
  let titleSave;
  const checkTitle = (bad2) => async (tag) => {
      const out = await evaluate(`(()=>{const out=[];const lines=e=>{const r=document.createRange();r.selectNodeContents(e);return new Set([...r.getClientRects()].map(b=>Math.round(b.top))).size};
        const p=document.querySelector('.sign p');if(lines(p)>1||p.scrollWidth>p.parentElement.clientWidth)out.push('phụ đề');
        const s=document.querySelector('.play-label small');if(s&&lines(s)>1)out.push('nhãn phụ');
        const f=document.querySelector('.frame').getBoundingClientRect();
        for(const e of document.querySelectorAll('.title button,.title .sign')){const b=e.getBoundingClientRect();if(b.left<f.left-1||b.right>f.right+1||b.bottom>innerHeight+1)out.push('lọt '+e.className)}
        return out})()`);
      if (out.length) bad2.push(`${tag}: ${out.join('/')}`);
    };
  await step('màn tiêu đề: 1 dòng phụ đề, nút không rớt chữ, mọi cỡ máy và 12 ngôn ngữ', async () => {
    const bad2 = [];
    const check = checkTitle(bad2);
    // bản lưu đã vào ván: nút chính hiện "Chơi tiếp" + tên tiệm
    await open(fresh);
    await play();
    const save = (titleSave = await saved());
    for (const lang of ['vi', 'en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'th', 'id', 'es', 'fr', 'de', 'pt-BR']) {
      await open(save, 375, 667, `&lang=${lang}`);
      await check(lang);
    }
    await misses();
    assert(!bad2.length, bad2.join(' · '));
  });
  await step('màn tiêu đề: khung đúng cỡ từ 375 tới 1920', async () => {
    const bad2 = [];
    const check = checkTitle(bad2);
    const save = titleSave;
    for (const [w, h] of [[375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
      await open(save, w, h);
      await sleep(300);
      await shot(`title-${w}x${h}`);
      await check(`${w}x${h}`);
      const fw = await evaluate(`document.querySelector('.frame').getBoundingClientRect().width`);
      if (w <= 430 ? Math.abs(fw - w) > 1 : fw > 600 || fw < 480) bad2.push(`${w}x${h}: khung ${fw}px`);
    }
    await misses();
    assert(!bad2.length, bad2.join(' · '));
  });
  await step('bàn chơi: khung gọn trên desktop, phủ kín điện thoại', async () => {
    const sizes = [];
    for (const [w, h] of [[375, 667], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
      await open(at3(1), w, h);
      await play();
      const fw = Math.round(await evaluate(`document.querySelector('.frame').getBoundingClientRect().width`));
      assert(w <= 430 ? fw === w : fw <= 1024, `${w}x${h}: khung ${fw}px`);
      assert((await evaluate(`document.documentElement.scrollHeight<=innerHeight+1&&getComputedStyle(document.querySelector('canvas.board')).touchAction==='none'`)), 'cuộn trang hoặc canvas nhận cuộn');
      await shot(`play-${w}x${h}`);
      await layout();
      sizes.push(`${w}→${fw}`);
    }
    return sizes.join(' ');
  });

  await step('sprite thật thay hình Canvas khi khai trong manifest', async () => {
    const dir = 'dist/assets/sprites';
    const manifest = readFileSync(`${dir}/manifest.json`, 'utf8');
    try {
      // ảnh thử: một ô đỏ thuần do chính Chrome nén
      await open(at3(0));
      const data = await evaluate(`(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#ff0000';g.fillRect(0,0,256,256);return c.toDataURL('image/webp').split(',')[1]})()`);
      writeFileSync(`${dir}/bake-1.webp`, Buffer.from(data, 'base64'));
      writeFileSync(`${dir}/manifest.json`, JSON.stringify({ version: 1, items: { 'bake-1': 'bake-1.webp' }, rooms: {} }));
      await open(at3(0));
      await play();
      const [cell] = await put('bake-1');
      await sleep(600);
      const p = await spot(cell);
      const r = await send('Page.captureScreenshot', { format: 'png', clip: { x: p.x - 1, y: p.y - 1, width: 2, height: 2, scale: 1 } });
      const rgb = await evaluate(`new Promise(res=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);res([...g.getImageData(1,1,1,1).data].slice(0,3))};i.src='data:image/png;base64,${r.data}'})`);
      assert(rgb[0] > 220 && rgb[1] < 40 && rgb[2] < 40, 'không dùng ảnh: ' + rgb);
    } finally {
      writeFileSync(`${dir}/manifest.json`, manifest);
      rmSync(`${dir}/bake-1.webp`, { force: true });
    }
  });

  await step('favicon mới', async () => {
    await resize(390, 390);
    await send('Page.navigate', { url: `${base}icon.svg` });
    await sleep(500);
    await shot('favicon');
  });

  await step('không có request lỗi (404)', async () => assert(!bad.length, bad.slice(0, 3).join(' | ')));
});
