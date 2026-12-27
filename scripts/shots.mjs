// Chụp ảnh soát giao diện bằng Chrome có sẵn (cần `npm run build` trước). Dùng: node scripts/shots.mjs [thư_mục]
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, run, sleep } from './cdp.mjs';

const OUT = process.argv[2] ?? '/dev/shm/tls-shots';

await run(OUT, async ({ base, send, evaluate, waitFor, click, shot, step, resize }) => {
  const notFound = [];
  await send('Network.enable');
  // theo dõi 404 qua Performance API (responseStatus có từ Chrome 109)
  const misses = async () =>
    notFound.push(...(await evaluate(`performance.getEntriesByType('resource').filter(e=>e.responseStatus>=400).map(e=>e.name)`)));

  const open = async (query, save, w = 390, h = 844) => {
    await resize(w, h);
    await send('Page.navigate', { url: `${base}?lang=vi` });
    await waitFor(`document.readyState === 'complete'`);
    await evaluate(`localStorage.setItem('tls.save', ${JSON.stringify(JSON.stringify(save))})`);
    await send('Page.navigate', { url: `${base}${query}` });
    await waitFor(`document.querySelector('.splash, .play-btn, .intro')`);
    if (await evaluate(`!!document.querySelector('.splash')`)) {
      await evaluate(`document.querySelector('.splash').click()`);
      await waitFor(`document.querySelector('.play-btn, .intro')`);
    }
    await sleep(700);
  };
  const saveAt = (index) => ({
    version: 2,
    hasSeenIntro: true,
    tutorialDone: index > 0,
    coins: 500,
    stars: Object.fromEntries(Array.from({ length: index }, (_, i) => [i, 3])),
  });
  const level = async (index, w, h) => {
    await open('?debug=1&lang=vi', saveAt(index), w, h);
    await click('.play-btn');
    await waitFor('window.__tls');
    assert((await evaluate('__tls.game.level.index')) === index, 'sai màn');
    await sleep(1900);
  };

  await step('title + bản đồ', async () => {
    await open('?lang=vi', saveAt(0));
    await shot('title');
    await click('.title-map');
    await sleep(600);
    await shot('map');
    await misses();
  });
  await step('intro thẻ 2', async () => {
    await open('?lang=vi&intro=1', saveAt(0));
    await click('.next-btn');
    await sleep(2600);
    await shot('intro2');
    await misses();
  });
  for (let i = 0; i < 9; i++) {
    await step(`màn ${i + 1}`, async () => {
      await level(i);
      await shot(`level-${i + 1}`);
      await misses();
    });
  }
  await step('màn 3 · 768x1024', async () => {
    await level(2, 768, 1024);
    await shot('level-3-ipad');
  });
  await step('ngăn kéo đang mở (màn 1)', async () => {
    await level(0);
    const c = await evaluate(`__tls.scene.containerSpot(__tls.game.level.containers[0].id)`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await sleep(900);
    await shot('drawer-open');
  });
  await step('ảnh ghép 9 quầy', async () => {
    const urls = Array.from({ length: 9 }, (_, i) => `data:image/png;base64,${readFileSync(join(OUT, `level-${i + 1}.png`)).toString('base64')}`);
    const data = await evaluate(`(async()=>{const imgs=await Promise.all(${JSON.stringify(urls)}.map(u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=u})));
      const w=390,h=844,c=document.createElement('canvas');c.width=w*3+24;c.height=h*3+24;const g=c.getContext('2d');g.fillStyle='#2b2420';g.fillRect(0,0,c.width,c.height);
      imgs.forEach((im,i)=>g.drawImage(im,6+(i%3)*(w+6),6+((i/3)|0)*(h+6),w,h));return c.toDataURL('image/png').split(',')[1]})()`);
    writeFileSync(join(OUT, 'grid-9.png'), Buffer.from(data, 'base64'));
  });
  await step('không có request lỗi (404)', async () => assert(!notFound.length, notFound.slice(0, 3).join(' | ')));
});
