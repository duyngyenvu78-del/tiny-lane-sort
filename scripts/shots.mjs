// Soát màn Merge-2 bằng Chrome có sẵn (cần `npm run build` trước). Dùng: node scripts/shots.mjs [thư_mục_ảnh]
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
    await send('Page.navigate', { url: `${base}?lang=vi&debug=1${extra}` });
    await waitFor(`document.querySelector('.splash')`);
    await evaluate(`document.querySelector('.splash').click()`);
    await waitFor(`document.querySelector('.play-btn, .intro')`);
    await sleep(600);
  };
  const fresh = { version: 3, hasSeenIntro: true, coins: 120 };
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
      for(const el of document.querySelectorAll('.topbar>*,.order,.strip,.navrow button,.boardwrap')){const b=el.getBoundingClientRect();
        if(b.left<f.left-1||b.right>f.right+1||b.top<-1||b.bottom>innerHeight+1)out.push('lọt ngoài '+el.className);
        if(!el.matches('.boardwrap,.topbar>*')&&el.scrollWidth>el.clientWidth+2)out.push('tràn ngang '+el.className+' '+el.textContent)}
      const bar=[...document.querySelectorAll('.topbar>*')].map(e=>e.getBoundingClientRect());
      for(let i=1;i<bar.length;i++)if(bar[i-1].right>bar[i].left+0.5)out.push('thanh trên chồng nhau');
      for(const [a,b] of [['.topbar','.orders'],['.orders','.boardwrap'],['.boardwrap','.dock']]){const A=document.querySelector(a).getBoundingClientRect(),B=document.querySelector(b).getBoundingClientRect();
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
    assert(wraps === 21, `ô giấy ${wraps}`);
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
    assert(await evaluate(`/Bàn kín/.test(document.querySelector('.toast')?.textContent)`), 'không báo');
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
    assert(s.coins === coins + 80 && s.merge.cleared.includes(0) && s.merge.shop === 1, JSON.stringify([s.coins - coins, s.merge.cleared]));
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
  await step('không có request lỗi (404)', async () => assert(!bad.length, bad.slice(0, 3).join(' | ')));
});
