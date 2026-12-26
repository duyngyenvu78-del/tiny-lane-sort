// Smoke test bằng Chrome đã cài sẵn qua DevTools Protocol (không tải thêm gì).
// Mỗi bước timeout 25s; luôn đóng Chrome + preview và process.exit khi xong.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';

const CHROME = process.env.CHROME_BIN ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
if (!CHROME) {
  console.log('SKIP: máy không có sẵn Chrome/Chromium');
  process.exit(0);
}
const SHOTS = process.env.SHOTS_DIR ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const tmp = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-smoke-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, label, ms = 25000) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${label}`)), ms).unref())]);

let server, chrome, ws;
const results = [];
const errors = [];
let seq = 0;
const pending = new Map();

const send = (method, params = {}) =>
  withTimeout(
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    }),
    method,
  );

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expr, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await evaluate(`!!(${expr})`)) return;
    await sleep(80);
  }
  throw new Error(`không thấy: ${expr}`);
}
async function tap(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(70);
}
async function click(selector) {
  await waitFor(`document.querySelector(${JSON.stringify(selector)})`);
  await sleep(320); // chờ hiệu ứng trượt của modal
  const p = await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.scrollIntoView({block:'nearest'});const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
  await tap(p.x, p.y);
}
async function shot(name) {
  if (!SHOTS) return;
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
}
async function step(name, fn) {
  try {
    const info = await withTimeout(fn(), name, 30000);
    results.push(['PASS', name, info ?? '']);
  } catch (e) {
    results.push(['FAIL', name, e.message]);
  }
  console.log(results.at(-1).join('  '));
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

/** điểm client mà hit-test trả đúng món uid */
const pointOf = (uid) => `(()=>{const {scene}=window.__tls;const s=scene.spotOf(${uid});const b=document.querySelector('.room').getBoundingClientRect();
  for(const [dx,dy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25],[-.28,-.28],[.28,-.28],[-.28,.28],[.28,.28]]){
    const x=s.x+dx*s.size,y=s.y+dy*s.size;const h=scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===${uid})return {x,y};}return null})()`;
async function tapUid(uid) {
  const p = await evaluate(pointOf(uid));
  assert(p, `không có điểm chạm cho món ${uid}`);
  await tap(p.x, p.y);
}

async function open(url, w, h, fresh = true) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: w < 1000 });
  await send('Page.navigate', { url: 'about:blank' });
  if (fresh) await send('Storage.clearDataForOrigin', { origin: new URL(url).origin, storageTypes: 'local_storage' });
  await send('Page.navigate', { url });
  await waitFor(`document.querySelector('.splash, .play-btn, .intro')`);
  if (await evaluate(`!!document.querySelector('.splash')`)) {
    await evaluate(`document.querySelector('.splash').click()`);
    await waitFor(`document.querySelector('.play-btn, .intro')`);
  }
  if (await evaluate(`!!document.querySelector('.intro')`)) {
    await click('.skip-btn');
    await waitFor(`document.querySelector('.play-btn')`);
  }
  await sleep(350);
}

/** tải mới, KHÔNG tự bỏ qua intro */
async function load(url, w, h, fresh = true) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: w < 1000 });
  await send('Page.navigate', { url: 'about:blank' });
  if (fresh) await send('Storage.clearDataForOrigin', { origin: new URL(url).origin, storageTypes: 'local_storage' });
  await send('Page.navigate', { url });
}
const pageNow = () => evaluate(`[...document.querySelectorAll('.intro-card')].findIndex(c=>!c.inert)+1`);
async function onCard(n) {
  await waitFor(`document.querySelector('.intro-card[data-card="${n}"]:not([inert])')`, 3000);
  await sleep(380);
}
async function key(k) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: { ArrowLeft: 37, ArrowRight: 39, Enter: 13 }[k], text: k === 'Enter' ? '\r' : undefined });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k });
}
async function swipe(dir) {
  const b = await evaluate(`(()=>{const r=document.querySelector('.intro-view').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.35,w:r.width}})()`);
  const mouse = (type, x) => send('Input.dispatchMouseEvent', { type, x, y: b.y, button: 'left', buttons: 1, clickCount: 1 });
  const from = b.x + dir * b.w * 0.25;
  await mouse('mousePressed', from);
  for (let i = 1; i <= 6; i++) await mouse('mouseMoved', from - dir * b.w * 0.08 * i);
  await mouse('mouseReleased', from - dir * b.w * 0.48);
}
/** các thẻ intro không được tràn/chồng chữ */
const cardProblems = `(()=>{const out=[];const c=[...document.querySelectorAll('.intro-card')].find(c=>!c.inert);const f=document.querySelector('.frame').getBoundingClientRect();
  const parts=[...c.children].filter(e=>e.offsetHeight);for(let i=1;i<parts.length;i++){if(parts[i-1].getBoundingClientRect().bottom>parts[i].getBoundingClientRect().top+0.5)out.push('chồng lấn trong thẻ')}
  if(c.scrollHeight>c.clientHeight+1)out.push('thẻ tràn dọc '+(c.scrollHeight-c.clientHeight));
  if(c.querySelector('.intro-art').offsetHeight<90)out.push('minh hoạ quá thấp '+c.querySelector('.intro-art').offsetHeight);
  for(const el of document.querySelectorAll('.intro-top button,.intro-nav button:not(:disabled),.intro-card:not([inert]) button,.intro-dots button')){const b=el.getBoundingClientRect();
    if(b.height<43.5||b.width<43.5)out.push('hitbox nhỏ '+el.className);if(b.left<f.left-1||b.right>f.right+1||b.bottom>innerHeight+1)out.push('lọt ngoài '+el.className);
    if(el.scrollWidth>el.clientWidth+1)out.push('chữ tràn nút '+el.textContent)}
  return out})()`;

const layoutProblems = `(()=>{const out=[];const f=document.querySelector('.frame').getBoundingClientRect();
  if(document.documentElement.scrollWidth>innerWidth) out.push('tràn ngang trang');
  for(const el of document.querySelectorAll('button,.tray,.badge,.sign,.wait-row,.chip')){const b=el.getBoundingClientRect();if(!b.width||el.closest('.map-scroll,.modal-body'))continue;
    const name=el.className||el.tagName;
    if(b.left<f.left-1||b.right>f.right+1||b.top<-1||b.bottom>innerHeight+1) out.push('lọt ngoài khung: '+name);
    if(el.tagName==='BUTTON'&&!el.closest('.seg')&&(b.height<43.5||b.width<43.5)) out.push('hitbox nhỏ: '+name+' '+Math.round(b.width)+'x'+Math.round(b.height));}
  for(const el of document.querySelectorAll('.badge')){for(let p=el.parentElement;p&&!p.classList.contains('frame');p=p.parentElement){if(getComputedStyle(p).overflow==='hidden'){const b=el.getBoundingClientRect(),q=p.getBoundingClientRect();if(b.top<q.top||b.right>q.right)out.push('badge bị cắt');}}}
  for(const el of document.querySelectorAll('.tray-label,.booster-name,.hud-title span')){if(el.scrollWidth>el.clientWidth+1) out.push('chữ bị cắt: '+el.textContent);}
  const box=(s)=>{const el=document.querySelector(s);return el&&el.getBoundingClientRect()};
  for(const [a,b] of [['.hud-bar','.trays'],['.tray','.wait-row'],['.wait-row','.fever'],['.fever','.playfield'],['.playfield','.boosters'],['.title-top','.sign'],['.sign','.pills'],['.pills','.title-bottom']]){
    const A=box(a),B=box(b); if(A&&B&&A.height&&B.height&&A.bottom>B.top+0.5) out.push('chồng lấn '+a+' / '+b+' '+Math.round(A.bottom-B.top)+'px');}
  return out})()`;

async function main() {
  server = await withTimeout(preview({ preview: { port: 4317, strictPort: false, host: '127.0.0.1' }, logLevel: 'silent' }), 'preview');
  const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${tmp}`, `--disk-cache-dir=${tmp}/cache`, '--no-first-run', '--mute-audio', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(tmp, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(10000) })).json();
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await withTimeout(new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }), 'websocket');
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p?.reject(new Error(msg.error.message)) : p?.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
    else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  await send('Page.enable');
  await send('Runtime.enable');

  for (const [w, h] of [[375, 667], [390, 844], [768, 1024], [1280, 720]]) {
    const tag = `${w}x${h}`;
    await step(`${tag} title`, async () => {
      await open(`${base}?debug=1&lang=vi`, w, h);
      await shot(`${tag}-title`);
      const bad = await evaluate(layoutProblems);
      assert(!bad.length, bad.join('; '));
    });
    await step(`${tag} bố cục màn chơi`, async () => {
      await click('.play-btn');
      await waitFor('window.__tls');
      await sleep(500);
      await shot(`${tag}-play`);
      const bad = await evaluate(layoutProblems);
      assert(!bad.length, bad.join('; '));
      const hit = await evaluate(`Math.min(...__tls.game.level.items.filter(i=>!i.hiddenInsideContainerId).map(i=>__tls.scene.spotOf(i.uid).size/1.14))+20`);
      assert(hit >= 44, `hitbox món ${hit}`);
      const frac = await evaluate(`(()=>{const h=s=>Math.round(document.querySelector(s).getBoundingClientRect().height/innerHeight*100);return [h('.hud-top'),h('.hud-wait'),h('.playfield'),h('.bottom-bar')].join('/')})()`);
      return `${frac}% · hitbox ${Math.round(hit)}px`;
    });
    await step(`${tag} mở ngăn kéo`, async () => {
      const spot = await evaluate(`__tls.scene.containerSpot('c0')`);
      await tap(spot.x, spot.y);
      assert(await evaluate(`__tls.game.opened.c0===true`), 'c0 chưa mở');
      await sleep(600);
      await shot(`${tag}-drawer`);
    });
    await step(`${tag} nhặt đồ 2 tầng`, async () => {
      // tìm món bị che và món đang đè lên nó
      const pair = await evaluate(`(()=>{const {game,accessible}=__tls;const open=new Set(accessible());
        for(const it of game.level.items){if(game.status[it.uid]!=='field'||open.has(it.uid))continue;
          const top=game.level.items.filter(o=>o.layer>it.layer&&game.status[o.uid]==='field'&&Math.abs(o.x-it.x)<30&&Math.abs(o.y-it.y)<30);
          if(top.length===1&&open.has(top[0].uid))return [it.uid,top[0].uid];}return null})()`);
      assert(pair, 'không có cặp 2 tầng');
      const [low, top] = pair;
      const p = await evaluate(`(()=>{const s=__tls.scene.spotOf(${low}),b=document.querySelector('.room').getBoundingClientRect();
        for(let dy=.45;dy>-.46;dy-=.05)for(let dx=-.45;dx<.46;dx+=.05){const x=s.x+dx*s.size/1.14,y=s.y+dy*s.size/1.14;const h=__tls.scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===${low})return {x,y};}return null})()`);
      if (p) {
        await tap(p.x, p.y);
        assert((await evaluate(`__tls.game.status[${low}]`)) === 'field', 'món bị che vẫn nhặt được');
      }
      await tapUid(top);
      assert((await evaluate(`__tls.game.status[${top}]`)) !== 'field', 'món tầng trên không nhặt được');
      await sleep(550);
      assert(await evaluate(`__tls.accessible().includes(${low})`), 'món tầng dưới chưa mở khoá');
      await tapUid(low);
      assert((await evaluate(`__tls.game.status[${low}]`)) !== 'field', 'món tầng dưới không nhặt được');
      return p ? 'chạm món bị che → rung, không nhặt' : 'món dưới bị che kín điểm chạm';
    });
    const nextMatch = `(()=>{const {game,accessible,trayFor}=__tls;for(const c of game.level.containers)if(!game.opened[c.id]&&!accessible().some(u=>trayFor(u)>=0))return {box:c.id};
      const u=accessible().find(u=>trayFor(u)>=0)??accessible()[0];return {uid:u}})()`;
    const playOne = async () => {
      const m = await evaluate(nextMatch);
      if (m.box) {
        const s = await evaluate(`__tls.scene.containerSpot('${m.box}')`);
        await tap(s.x, s.y);
        await sleep(450);
      } else {
        await sleep(20);
        await tapUid(m.uid);
        await sleep(90);
      }
    };
    await step(`${tag} hoàn tất khay 6/6`, async () => {
      const before = await evaluate(`__tls.game.queue.length + __tls.game.trays.filter(t=>t.cat).length`);
      for (let i = 0; i < 20; i++) {
        await playOne();
        if ((await evaluate(`__tls.game.queue.length + __tls.game.trays.filter(t=>t.cat).length`)) < before) {
          await sleep(350);
          await shot(`${tag}-tray-done`);
          assert(await evaluate(`!!document.querySelector('.nice')`), 'không thấy popup Nice!');
          return;
        }
      }
      throw new Error('chưa khay nào đầy');
    });
    {
      await step(`${tag} chơi hết màn → thắng`, async () => {
        for (let i = 0; i < 40 && !(await evaluate('__tls.game.over')); i++) await playOne();
        assert((await evaluate('__tls.game.over')) === 'win', 'chưa thắng');
        await waitFor(`document.querySelector('.stars')`);
        await sleep(900);
        await shot(`${tag}-win`);
        assert(await evaluate(`JSON.parse(localStorage.getItem('tls.save')).stars['0']>0`), 'chưa lưu sao');
        const cut = await evaluate(`(()=>{const m=document.querySelector('.modal-body');return [...m.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1).length})()`);
        assert(!cut, 'chữ tràn nút kết quả');
        await click('.modal .stack .btn3d:last-child');
        await waitFor(`document.querySelectorAll('.floor').length===9`);
        await sleep(600);
        await shot(`${tag}-map-stars`);
      });
    }
  }

  for (const [w, h] of [[375, 667], [390, 844], [768, 1024], [1280, 720]]) {
    const tag = `${w}x${h}`;
    const check = async (label) => {
      const bad = await evaluate(cardProblems);
      assert(!bad.length, `${label}: ${bad.join('; ')}`);
    };
    await step(`${tag} splash → intro: vuốt, chấm, Tiếp/Quay lại, phím`, async () => {
      await load(`${base}`, w, h);
      await waitFor(`document.querySelector('.splash')`);
      const t0 = Date.now();
      await sleep(500);
      await shot(`${tag}-splash`);
      await waitFor(`document.querySelector('.intro')`, 5000);
      const splashMs = Date.now() - t0;
      await onCard(1);
      await sleep(400);
      await shot(`${tag}-intro1`);
      await check('thẻ 1');
      await swipe(1);
      await onCard(2);
      await sleep(2400);
      await shot(`${tag}-intro2`);
      await check('thẻ 2');
      await click('.next-btn');
      await onCard(3);
      await sleep(2300);
      await shot(`${tag}-intro3`);
      await check('thẻ 3');
      await click('.back-btn');
      await onCard(2);
      await swipe(-1);
      await onCard(1);
      await click('.intro-dots button:nth-child(3)');
      await onCard(3);
      await key('ArrowLeft');
      await onCard(2);
      await key('ArrowRight');
      await onCard(3);
      await key('ArrowLeft');
      await onCard(2);
      await evaluate('document.activeElement.blur()');
      await key('Enter');
      await onCard(3);
      assert((await pageNow()) === 3, 'sai trang');
      return `splash ~${(splashMs / 1000).toFixed(1)}s`;
    });
    await step(`${tag} Skip → Title → ? mở lại → Vào Khu Phố → nhớ đã xem`, async () => {
      await load(`${base}`, w, h);
      await click('.splash'); // chạm bỏ qua splash
      await click('.skip-btn');
      await waitFor(`document.querySelector('.play-btn')`);
      await sleep(400);
      await shot(`${tag}-title`);
      const bad = await evaluate(layoutProblems);
      assert(!bad.length, bad.join('; '));
      await click('.intro-btn');
      await onCard(1);
      await click('.intro-dots button:nth-child(3)');
      await onCard(3);
      await click('.intro-card:not([inert]) .modes .btn3d:nth-child(2)');
      await click('.next-btn');
      await waitFor(`document.querySelector('.play-btn')`);
      const save = await evaluate(`JSON.parse(localStorage.getItem('tls.save'))`);
      assert(save.hasSeenIntro === true && save.mode === 'rush', JSON.stringify(save));
      await load(`${base}`, w, h, false);
      await waitFor(`document.querySelector('.play-btn')`, 5000);
      assert(!(await evaluate(`!!document.querySelector('.intro')`)), 'intro hiện lại');
    });
    for (const lang of ['vi', 'en', 'ja', 'th', 'de', 'fr']) {
      if (w !== 375 && !['vi', 'en', 'ja', 'th'].includes(lang)) continue;
      await step(`${tag} ?intro=1&lang=${lang}`, async () => {
        await load(`${base}?intro=1&lang=${lang}`, w, h, false);
        await click('.splash');
        for (const n of [1, 2, 3]) {
          await onCard(n);
          if (w === 375 && n === 3) await shot(`intro-${lang}`);
          await check(`thẻ ${n}`);
          if (n < 3) await click('.next-btn');
        }
        assert((await evaluate('document.documentElement.lang')) === lang, 'sai ngôn ngữ');
      });
    }
  }

  await step('save cũ (thiếu hasSeenIntro) + xem lại từ Cài đặt + Chơi tiếp', async () => {
    await open(`${base}?lang=vi`, 390, 844);
    await evaluate(`localStorage.setItem('tls.save',JSON.stringify({version:2,coins:300,stars:{0:3,1:2}}))`);
    await load(`${base}?lang=vi`, 390, 844, false);
    await click('.splash');
    await click('.skip-btn');
    await waitFor(`document.querySelector('.play-btn')`);
    await sleep(350);
    assert((await evaluate(`document.querySelector('.play-btn').textContent.trim()`)) === 'Chơi tiếp — Tầng 3', 'nhãn chơi tiếp sai');
    assert((await evaluate(`JSON.parse(localStorage.getItem('tls.save')).coins`)) === 300, 'mất dữ liệu cũ');
    await shot('title-continue');
    await click('[aria-label="Cài đặt"]');
    await click('.replay-intro');
    await onCard(1);
    await click('.lang-btn');
    await click('.lang-grid [lang="ja"]');
    assert((await evaluate(`document.querySelector('.skip-btn').textContent`)) === 'スキップ', 'đổi ngôn ngữ trong intro');
  });

  await step('điện thoại xoay ngang 844x390: title + intro', async () => {
    await open(`${base}?lang=de`, 844, 390);
    await shot('landscape-title');
    let bad = await evaluate(layoutProblems);
    await click('.intro-btn');
    await onCard(1);
    bad = bad.concat(await evaluate(cardProblems));
    await click('.intro-dots button:nth-child(3)');
    await onCard(3);
    await shot('landscape-intro3');
    bad = bad.concat(await evaluate(cardProblems));
    assert(!bad.length, bad.join('; '));
  });

  await step('hoàn tác + khay chờ + đầy 7/7 → cứu thua', async () => {
    await open(`${base}?debug=1&lang=vi`, 390, 844);
    await evaluate(`localStorage.setItem('tls.save',JSON.stringify({version:2,stars:{0:3,1:3,2:3,3:3,4:3,5:3,6:3,7:3},tutorialDone:true,coins:500}))`);
    await open(`${base}?debug=1&lang=vi`, 390, 844, false);
    await click('.play-btn');
    await waitFor('window.__tls');
    await sleep(400);
    await shot('level9-start');
    const miss = `__tls.accessible().find(u=>__tls.trayFor(u)<0)`;
    const boxes = await evaluate(`__tls.game.level.containers.map(c=>c.id)`);
    for (const id of boxes) {
      const s = await evaluate(`__tls.scene.containerSpot('${id}')`);
      await tap(s.x, s.y);
    }
    await sleep(600);
    await shot('level9-opened');
    let uid = await evaluate(miss);
    assert(uid !== undefined, 'không có món lệch khay');
    await tapUid(uid);
    assert((await evaluate('__tls.game.waiting.length')) === 1, 'món không xuống khay chờ');
    await click('[data-booster="undo"]');
    assert((await evaluate(`__tls.game.waiting.length===0 && __tls.game.status[${uid}]==='field'`)), 'hoàn tác sai');
    await click('[data-booster="bag"]');
    assert((await evaluate('__tls.game.capacity')) === 8, 'túi +1 không mở ô 8');
    await click('[data-booster="hint"]');
    await click('[data-booster="magnet"]');
    assert((await evaluate('__tls.game.doneCount')) >= 2, 'nam châm không hút');
    for (let i = 0; i < 20 && !(await evaluate('__tls.game.over')); i++) {
      uid = await evaluate(`${miss} ?? __tls.accessible()[0]`);
      await tapUid(uid);
      if (i === 4) await shot('level9-waiting');
    }
    const over = await evaluate('__tls.game.over');
    assert(over === 'full', `kết quả ${over}`);
    await waitFor(`document.querySelector('.modal .btn-primary')`);
    await sleep(350);
    await shot('lose');
    await click('.modal .btn-primary');
    await waitFor('__tls.game.over===null && __tls.game.waiting.length===0', 6000);
  });

  await step('Rush: đồng hồ chạy, tạm dừng đứng yên', async () => {
    await open(`${base}?debug=1&lang=en`, 390, 844);
    await click('.modes .btn3d:nth-child(2)');
    await click('.play-btn');
    await waitFor('window.__tls');
    const a = await evaluate('__tls.game.timeLeft');
    await sleep(1200);
    const b = await evaluate('__tls.game.timeLeft');
    assert(b < a - 0.6, 'đồng hồ không chạy');
    await click('[aria-label="Pause"]');
    await sleep(300);
    const c = await evaluate('__tls.game.timeLeft');
    await sleep(900);
    assert((await evaluate('__tls.game.timeLeft')) === c, 'tạm dừng mà đồng hồ vẫn chạy');
    await sleep(350);
    await shot('pause');
  });

  const names = { vi: 'Khu Phố Tí Hon', en: 'Tiny Lane Sort', ja: 'ちいさな路地の片づけ', ko: '꼬마 골목 정리', 'zh-CN': '小小街区整理', 'zh-TW': '小小街區整理', th: 'ตรอกจิ๋วจัดระเบียบ', id: 'Gang Mungil Rapi', es: 'El Barrio Diminuto', fr: 'La Petite Ruelle', de: 'Die kleine Gasse', 'pt-BR': 'Ruazinha Arrumada' };
  for (const [lang, name] of Object.entries(names)) {
    await step(`?lang=${lang}`, async () => {
      await open(`${base}?debug=1&lang=${lang}`, 375, 667);
      assert((await evaluate(`document.querySelector('h1').getAttribute('aria-label')`)) === name, 'sai tiêu đề');
      let bad = await evaluate(layoutProblems);
      if (['vi', 'ja', 'th', 'de'].includes(lang)) await shot(`lang-${lang}-title`);
      await click('.play-btn');
      await waitFor('window.__tls');
      await sleep(350);
      bad = bad.concat(await evaluate(layoutProblems));
      if (['ja', 'th', 'de', 'id'].includes(lang)) await shot(`lang-${lang}-play`);
      assert(!bad.length, bad.join('; '));
    });
  }

  await step('chọn ngôn ngữ, nhớ lựa chọn, tự động theo vị trí', async () => {
    await open(`${base}`, 390, 844);
    await click('.lang-btn');
    await sleep(350);
    await shot('lang-modal');
    await click('.lang-grid [lang="ko"]');
    await open(`${base}?lang=en`, 390, 844, false);
    assert((await evaluate('document.documentElement.lang')) === 'ko', 'localStorage phải thắng ?lang');
    await click('.lang-btn');
    await click('.modal-body > .btn3d');
    assert((await evaluate(`localStorage.getItem('tls.lang')`)) === null, 'chưa xoá lựa chọn');
  });

  await step('bản đồ 3 tòa × 3 tầng + desktop 1440x900 + iPad 1024x1366', async () => {
    for (const [w, h] of [[390, 844], [1440, 900], [1024, 1366]]) {
      await open(`${base}?lang=vi`, w, h);
      await shot(`${w}x${h}-title-extra`);
      await click('.title-bottom > .btn3d.wide');
      await waitFor(`document.querySelectorAll('.floor').length===9`);
      await shot(`${w}x${h}-map`);
    }
  });

  await step('pinch-zoom 1–2x, kéo pan, double-tap reset', async () => {
    await open(`${base}?debug=1&lang=vi`, 390, 844);
    await click('.play-btn');
    await waitFor('window.__tls');
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    const c = await evaluate(`(()=>{const b=document.querySelector('.room').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
    const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const before = await evaluate('__tls.game.status.join()');
    await touch('touchStart', [[c.x - 30, c.y], [c.x + 30, c.y]]);
    for (let d = 40; d <= 130; d += 15) await touch('touchMove', [[c.x - d, c.y], [c.x + d, c.y]]);
    await touch('touchEnd', []);
    const z = await evaluate('__tls.scene.view');
    assert(z.zoom === 2, `zoom ${z.zoom}`);
    await touch('touchStart', [[c.x, c.y]]);
    for (let d = 10; d <= 60; d += 10) await touch('touchMove', [[c.x + d, c.y]]);
    await touch('touchEnd', []);
    const p = await evaluate('__tls.scene.view');
    assert(p.panX > z.panX + 30, 'không pan được');
    assert((await evaluate('__tls.game.status.join()')) === before, 'kéo/pinch lại nhặt nhầm đồ');
    await shot('zoom');
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    // double-tap vào chỗ trống
    const empty = await evaluate(`(()=>{const b=document.querySelector('.room').getBoundingClientRect();for(let y=b.bottom-20;y>b.top;y-=12)for(let x=b.left+10;x<b.right;x+=12){if(!__tls.scene.hitTest(x-b.left,y-b.top))return {x,y}}})()`);
    await tap(empty.x, empty.y);
    await tap(empty.x, empty.y);
    assert((await evaluate('__tls.scene.view.zoom')) === 1, 'double-tap không reset');
  });

  for (const [from, to] of [[1, 4], [5, 7]]) await step(`không khí tầng ${from + 1}–${to + 1}`, async () => {
    for (let level = from; level <= to; level++) {
      await open(`${base}?debug=1&lang=vi`, 390, 844);
      const stars = Object.fromEntries(Array.from({ length: level }, (_, i) => [i, 3]));
      await evaluate(`localStorage.setItem('tls.save',JSON.stringify({version:2,stars:${JSON.stringify(stars)},tutorialDone:true}))`);
      await open(`${base}?debug=1&lang=vi`, 390, 844, false);
      await click('.play-btn');
      await waitFor('window.__tls');
      assert((await evaluate('__tls.game.level.index')) === level, 'sai màn');
      await sleep(350);
      await shot(`floor-${level + 1}`);
    }
  });

  await step('không có lỗi console / exception', async () => assert(!errors.length, errors.slice(0, 3).join(' | ')));
}

let fatal = false;
try {
  await withTimeout(main(), 'toàn bộ smoke', 560000);
} catch (e) {
  fatal = true;
  console.log('FATAL', e.message);
} finally {
  try { ws?.close(); } catch {}
  if (chrome) {
    const gone = new Promise((r) => chrome.once('exit', r));
    chrome.kill('SIGTERM');
    await Promise.race([gone, sleep(4000).then(() => chrome.kill('SIGKILL'))]);
  }
  try { server?.httpServer.close(); } catch {}
  await sleep(300);
  try { rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } catch {}
}
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
process.exit(failed || fatal ? 1 : 0);
