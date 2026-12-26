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
  for(const [a,b] of [['.hud-bar','.trays'],['.trays','.wait-row'],['.wait-row','.fever'],['.fever','.playfield'],['.wait-row','.playfield'],['.trays','.playfield'],['.playfield','.boosters'],['.fever','.boosters'],['.boosters','.ad-banner-slot'],['.playfield','.ad-banner-slot'],['.map-scroll','.ad-banner-slot'],['.next-up','.hud-title'],['.title-top','.sign'],['.sign','.pills'],['.pills','.title-bottom']]){
    const A=box(a),B=box(b); if(A&&B&&A.height&&B.height&&Math.min(A.right,B.right)-Math.max(A.left,B.left)>0.5&&Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top)>0.5) out.push('chồng lấn '+a+' / '+b);}
  for(const el of document.querySelectorAll('.play .booster,.play .btn-round')){const r=el.getBoundingClientRect();if(r.width<47.5||r.height<47.5)out.push('nút chơi < 48px: '+Math.round(r.width)+'x'+Math.round(r.height));}
  for(const el of document.querySelectorAll('.next-up small,.fever em,.clean span')){if(el.scrollWidth>el.clientWidth+1) out.push('chữ bị cắt: '+el.textContent);}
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

  /** chơi một nước bằng SmartBot, qua đúng thao tác chạm thật */
  const playOne = async () => {
    const m = await evaluate('__tls.smart()');
    if (!m) return;
    if (m.box) {
      const c = await evaluate(`__tls.scene.containerSpot('${m.box}')`);
      await tap(c.x, c.y);
      await sleep(420);
    } else {
      await tapUid(m.uid);
      await sleep(60);
    }
  };
  /** xem trọn quảng cáo mẫu rồi nhận thưởng */
  const claimAd = async () => {
    await waitFor(`document.querySelector('.ad-claim:not(:disabled)')`, 9000);
    await click('.ad-claim');
  };
  /** mở một màn bất kỳ với bản lưu đã qua các màn trước */
  const startLevel = async (index, w = 390, h = 844, lang = 'vi') => {
    await open(`${base}?debug=1&lang=${lang}`, w, h);
    const stars = Object.fromEntries(Array.from({ length: index }, (_, i) => [i, 3]));
    await evaluate(`localStorage.setItem('tls.save',JSON.stringify({version:2,stars:${JSON.stringify(stars)},tutorialDone:${index > 0},coins:500}))`);
    await open(`${base}?debug=1&lang=${lang}`, w, h, false);
    await click('.play-btn');
    await waitFor('window.__tls');
    assert((await evaluate('__tls.game.level.index')) === index, 'sai màn');
    await sleep(350);
  };
  const tapBox = async (id) => {
    const c = await evaluate(`__tls.scene.containerSpot('${id}')`);
    await tap(c.x, c.y);
  };
  /** món lộ thiên không khớp khay nào (cố tình làm đầy khay chờ) */
  const MISS = `(()=>{const {game,legal,trayFor}=__tls;const a=legal().find(a=>a.uid!==undefined&&trayFor(a.uid)<0&&!game.level.items[a.uid].keyFor&&game.level.items[a.uid].pairId===undefined&&!(game.level.items[a.uid].wrapped&&!game.unwrapped[a.uid]));
    if(a)return a;return legal().find(a=>a.uid!==undefined&&trayFor(a.uid)<0)??legal()[0]})()`;
  const tapMiss = async () => {
    const m = await evaluate(MISS);
    if (m.box) await tapBox(m.box);
    else await tapUid(m.uid);
    await sleep(70);
  };

  for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1024, 768]]) {
    const tag = `${w}x${h}`;
    await step(`${tag} title`, async () => {
      await open(`${base}?debug=1&lang=vi`, w, h);
      await shot(`${tag}-title`);
      const bad = await evaluate(layoutProblems);
      assert(!bad.length, bad.join('; '));
    });
    await step(`${tag} bố cục màn chơi + Next-Up + bàn tay dạy`, async () => {
      await click('.play-btn');
      await waitFor('window.__tls');
      await sleep(500);
      await shot(`${tag}-play`);
      const bad = await evaluate(layoutProblems);
      assert(!bad.length, bad.join('; '));
      assert(await evaluate(`__tls.scene.tutorialUid !== null`), 'không có bàn tay dạy');
      assert(await evaluate(`!!document.querySelector('.next-up img')`), 'không thấy Next-Up');
      const hit = await evaluate(`Math.min(...__tls.game.level.items.filter(i=>!i.hiddenInsideContainerId).map(i=>__tls.scene.spotOf(i.uid).size/1.14))+20`);
      assert(hit >= 48, `hitbox món ${hit}`);
      const field = await evaluate(`document.querySelector('.playfield').getBoundingClientRect().height/innerHeight*100`);
      if (w < 700) assert(field >= 50, `sân chơi chỉ ${field.toFixed(0)}%`); // đã trừ khe banner
      return `sân chơi cao ${field.toFixed(0)}% · vùng chạm món ≥ ${Math.round(hit)}px`;
    });
    await step(`${tag} chạm món bị che → rung, không nhặt`, async () => {
      const found = await evaluate(`(()=>{const {game,accessible,scene}=__tls;const open=new Set(accessible());const b=document.querySelector('.room').getBoundingClientRect();
        for(const it of game.level.items){if(game.status[it.uid]!=='field'||open.has(it.uid))continue;const s=scene.spotOf(it.uid);
          for(let dy=-.45;dy<.46;dy+=.05)for(let dx=-.45;dx<.46;dx+=.05){const x=s.x+dx*s.size/1.14,y=s.y+dy*s.size/1.14;const h=scene.hitTest(x-b.left,y-b.top);if(h&&h.uid===it.uid)return {uid:it.uid,x,y};}}return null})()`);
      if (!found) return 'mọi món bị che đều có món trên đỡ cú chạm';
      await tap(found.x, found.y);
      assert((await evaluate(`__tls.game.status[${found.uid}]==='field' && __tls.game.mistakes===1`)), 'món bị che vẫn nhặt được');
    });
    await step(`${tag} hoàn tất khay 6/6`, async () => {
      for (let i = 0; i < 30; i++) {
        await playOne();
        if (await evaluate(`__tls.game.completed.length>0`)) {
          await sleep(350);
          await shot(`${tag}-tray-done`);
          assert(await evaluate(`!!document.querySelector('.nice')`), 'không thấy popup Nice!');
          return;
        }
      }
      throw new Error('chưa khay nào đầy');
    });
    await step(`${tag} chơi hết màn → thắng + thống kê`, async () => {
      for (let i = 0; i < 60 && !(await evaluate('__tls.game.over')); i++) await playOne();
      assert((await evaluate('__tls.game.over')) === 'win', 'chưa thắng');
      await waitFor(`document.querySelector('.stars')`);
      await sleep(900);
      await shot(`${tag}-win`);
      assert(await evaluate(`JSON.parse(localStorage.getItem('tls.save')).stars['0']>0`), 'chưa lưu sao');
      const cut = await evaluate(`[...document.querySelectorAll('.modal button')].filter(b=>b.scrollWidth>b.clientWidth+1).length`);
      assert(!cut, 'chữ tràn nút kết quả');
      await click('.modal .stack .btn3d:last-child');
      await waitFor(`document.querySelectorAll('.floor').length===9`);
      await sleep(600);
      await shot(`${tag}-map-stars`);
    });
    await step(`${tag} cố tình lấp 7/7 → thua thật + 2 cách cứu`, async () => {
      await startLevel(1, w, h);
      for (let i = 0; i < 40 && !(await evaluate('__tls.game.over')); i++) {
        await tapMiss();
        const n = await evaluate('__tls.game.waiting.length');
        if (n === 5) {
          assert(await evaluate(`!!document.querySelector('.wait-warn')`), '5/7 không cảnh báo');
          await shot(`${tag}-warn5`);
        }
        if (n === 6) assert(await evaluate(`!!document.querySelector('.wait-danger')`), '6/7 không rung');
      }
      assert((await evaluate('__tls.game.over')) === 'full', 'không thua');
      await waitFor(`document.querySelector('[data-revive="push"]')`);
      await sleep(400);
      await shot(`${tag}-lose`);
      assert(/7\/7/.test(await evaluate(`document.querySelector('.modal h2').textContent`)), 'thiếu lý do 7/7');
      const cut = await evaluate(`[...document.querySelectorAll('.modal button, .modal button b, .modal button small')].filter(b=>b.scrollWidth>b.clientWidth+1).length`);
      assert(!cut, 'chữ tràn nút cứu thua');
      await click('[data-revive="push"]');
      await claimAd();
      await waitFor('__tls.game.over===null && __tls.game.waiting.length<=4', 6000);
    });
  }

  await step('cứu thua: mở ô thứ 8', async () => {
    await startLevel(1);
    for (let i = 0; i < 40 && !(await evaluate('__tls.game.over')); i++) await tapMiss();
    await click('[data-revive="slot"]');
    await claimAd();
    await waitFor('__tls.game.over===null && __tls.game.capacity===8', 6000);
    await sleep(300);
    await shot('slot8');
  });

  await step('tủ khóa: chạm khi khóa → báo; đủ 1 khay / có chìa → mở', async () => {
    await startLevel(2);
    const locked = await evaluate(`__tls.game.level.containers.filter(c=>c.lockCat||c.lockKey).map(c=>c.id)`);
    await tapBox(locked[0]);
    assert(await evaluate(`!__tls.game.opened['${locked[0]}'] && !!document.querySelector('.toast')`), 'tủ khóa mở được');
    await shot('locked');
    for (let i = 0; i < 70; i++) {
      if (await evaluate(`${JSON.stringify(locked)}.every(id=>__tls.game.opened[id])`)) break;
      await playOne();
    }
    assert(await evaluate(`${JSON.stringify(locked)}.every(id=>__tls.game.opened[id])`), 'không mở hết tủ');
    await shot('unlocked');
  });

  await step('gói giấy ?: chạm một lần để bóc', async () => {
    await startLevel(3);
    await shot('wrapped-before');
    const next = `__tls.legal().find(a=>a.uid!==undefined&&__tls.game.level.items[a.uid].wrapped&&!__tls.game.unwrapped[a.uid])`;
    for (let i = 0; i < 40 && !(await evaluate(next)); i++) await playOne();
    const target = await evaluate(next);
    assert(target, 'không gặp gói giấy lộ thiên');
    await tapUid(target.uid);
    assert(await evaluate(`__tls.game.unwrapped[${target.uid}]===true && __tls.game.status[${target.uid}]==='field'`), 'không bóc được');
    await sleep(400);
    await shot('wrapped-after');
  });

  await step('ruy-băng: kéo dây khi món kia còn bị đè', async () => {
    for (const level of [6, 7, 8]) {
      await startLevel(level);
      await shot(`ribbon-${level + 1}`);
      const tethered = `(()=>{const {game,accessible}=__tls;const open=new Set(accessible());for(const u of open){const it=game.level.items[u];if(it.pairId===undefined)continue;
        const o=game.level.items.find(o=>o.pairId===it.pairId&&o.uid!==u);if(o&&game.status[o.uid]==='field'&&!open.has(o.uid))return {uid:u,other:o.uid}}return null})()`;
      for (let i = 0; i < 30 && !(await evaluate(tethered)); i++) await playOne();
      const t = await evaluate(tethered);
      if (!t) continue;
      await tapUid(t.uid);
      await sleep(120);
      await shot('tether');
      assert(await evaluate(`__tls.game.status[${t.uid}]==='field' && !!document.querySelector('.toast')`), 'vẫn nhặt được');
      return `màn ${level + 1}`;
    }
    throw new Error('không tìm được cặp bị giữ');
  });

  await step('Hold-to-Peek: giữ 0,35s hiện kính lúp, nhả không nhặt', async () => {
    await startLevel(8);
    const before = await evaluate('__tls.game.status.join()');
    const uid = await evaluate(`__tls.accessible().find(u=>__tls.scene.spotOf(u).y>innerHeight*.6)`);
    const p = await evaluate(pointOf(uid));
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(550);
    assert(await evaluate('__tls.scene.peeking'), 'không hiện kính lúp');
    await shot('loupe');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x + 40, y: p.y - 30, button: 'left', buttons: 1 });
    await sleep(120);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x + 40, y: p.y - 30, button: 'left', clickCount: 1 });
    await sleep(150);
    assert(!(await evaluate('__tls.scene.peeking')), 'kính lúp không tắt');
    assert((await evaluate('__tls.game.status.join()')) === before, 'soi xong lại nhặt');
  });

  await step('booster: hoàn tác, túi +1, kính lúp, nam châm', async () => {
    await startLevel(8);
    await tapMiss();
    const n = await evaluate('__tls.game.waiting.length');
    assert(n >= 1, 'món không xuống khay chờ');
    await click('[data-booster="undo"]');
    assert((await evaluate('__tls.game.waiting.length')) === n - 1, 'hoàn tác sai');
    await click('[data-booster="bag"]');
    assert((await evaluate('__tls.game.capacity')) === 8, 'túi +1 không mở ô 8');
    await click('[data-booster="hint"]');
    await click('[data-booster="magnet"]');
    assert((await evaluate('__tls.game.doneCount')) >= 1, 'nam châm không hút');
    assert((await evaluate('__tls.game.boosterUses')) >= 3, 'không đếm booster');
  });

  await step('iPhone/iPad còn lại (cảm ứng): title + màn chơi', async () => {
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    const notes = [];
    for (const [w, h] of [[375, 667], [430, 932], [820, 1180], [1024, 1366], [1180, 820], [1366, 1024]]) {
      await open(`${base}?debug=1&lang=vi`, w, h);
      let bad = await evaluate(layoutProblems);
      await click('.play-btn');
      await waitFor('window.__tls');
      await sleep(450);
      await shot(`${w}x${h}-play`);
      bad = bad.concat(await evaluate(layoutProblems));
      assert(!bad.length, `${w}x${h}: ${bad.join('; ')}`);
      const info = await evaluate(`[document.documentElement.dataset.layout, Math.round(document.querySelector('.booster').getBoundingClientRect().height)].join(' ')`);
      notes.push(`${w}x${h} ${info}`);
    }
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    return notes.join(', ');
  });

  await step('điện thoại xoay ngang: nhắc xoay dọc, đóng được', async () => {
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await open(`${base}?debug=1&lang=vi`, 390, 844);
    await click('.play-btn');
    await waitFor('window.__tls');
    await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await waitFor(`document.querySelector('.rotate')`);
    await shot('rotate-hint');
    await click('.rotate button');
    await sleep(400);
    await shot('rotate-play');
    const bad = await evaluate(layoutProblems);
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    assert(!bad.length, bad.join('; '));
  });

  for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1024, 768]]) {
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
      if (w !== 360 && !['vi', 'en', 'ja', 'th'].includes(lang)) continue;
      await step(`${tag} ?intro=1&lang=${lang}`, async () => {
        await load(`${base}?intro=1&lang=${lang}`, w, h, false);
        await click('.splash');
        for (const n of [1, 2, 3]) {
          await onCard(n);
          if (w === 360 && n === 3) await shot(`intro-${lang}`);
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
    for (const [w, h] of [[390, 844], [1440, 900], [1024, 768]]) {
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
    for (let d = 40; d <= 145; d += 15) await touch('touchMove', [[c.x - d, c.y], [c.x + d, c.y]]);
    await touch('touchEnd', []);
    const z = await evaluate('__tls.scene.view');
    assert(z.zoom === 2.2, `zoom ${z.zoom}`);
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

  for (const [from, to] of [[1, 4], [5, 8]]) await step(`không khí tầng ${from + 1}–${to + 1}`, async () => {
    for (let level = from; level <= to; level++) {
      await startLevel(level);
      await shot(`floor-${level + 1}`);
    }
  });

  await step('không có lỗi console / exception', async () => assert(!errors.length, errors.slice(0, 3).join(' | ')));
}

let fatal = false;
try {
  await withTimeout(main(), 'toàn bộ smoke', 900000);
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
