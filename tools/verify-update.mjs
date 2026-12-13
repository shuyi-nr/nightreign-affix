// Real-browser regression checks for pairing, sharing, mobile picking and stats.
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';

const candidate = process.argv.includes('--candidate');
const live = process.argv.includes('--live') || candidate;
const sitePath = '/nightreign-affix/';
const origin = (live ? 'https://shuyi-nr.github.io' : 'http://127.0.0.1:4176') + sitePath;
const server = live ? null : createServer((req, res) => {
  try {
    const path = new URL(req.url, origin).pathname;
    if (!path.startsWith(sitePath)) { res.writeHead(404); res.end(); return; }
    const file = join(process.cwd(), 'dist', path.slice(sitePath.length) || 'index.html');
    const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png' : file.endsWith('.jpg') ? 'image/jpeg' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'text/html';
    res.writeHead(200, { 'Content-Type': type }); res.end(readFileSync(file));
  } catch { res.writeHead(404); res.end(); }
});
if (server) await new Promise((resolve) => server.listen(4176, '127.0.0.1', resolve));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--remote-debugging-port=9237', `--user-data-dir=${join(tmpdir(), `nr-update-${Date.now()}`)}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
const pending = new Map();
const errors = [];
const failedAssets = new Set();
let statisticRequests = 0;
let sequence = 0;
const assert = (v, name) => { if (!v) throw new Error(name); console.log('PASS ' + name); };
try {
  let target;
  for (let i = 0; i < 40; i++) {
    try { target = (await (await fetch('http://127.0.0.1:9237/json/list')).json()).find((p) => p.type === 'page'); } catch {}
    if (target) break;
    await pause(200);
  }
  if (!target) throw new Error('Chrome did not start');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(m.error) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
    if (m.method === 'Network.responseReceived') {
      const { url, status } = m.params.response;
      if (url.startsWith(origin) && status >= 400) failedAssets.add(`${status} ${url}`);
    }
    if (m.method === 'Network.requestWillBeSent' && m.params.request.method === 'POST' && m.params.request.url.startsWith('https://busuanzi.meuicat.com/api')) statisticRequests++;
    if (m.method === 'Fetch.requestPaused') {
      if (candidate && m.params.request.url.startsWith(origin)) {
        const path = new URL(m.params.request.url).pathname.slice(sitePath.length) || 'index.html';
        try {
          const body = readFileSync(join('dist', path)).toString('base64');
          const mime = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : path.endsWith('.png') ? 'image/png' : 'text/html';
          ws.send(JSON.stringify({ id: ++sequence, method: 'Fetch.fulfillRequest', params: { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{name:'Content-Type',value:mime}], body } }));
        } catch { ws.send(JSON.stringify({id:++sequence,method:'Fetch.failRequest',params:{requestId:m.params.requestId,errorReason:'Failed'}})); }
      } else ws.send(JSON.stringify({ id: ++sequence, method: 'Fetch.failRequest', params: { requestId: m.params.requestId, errorReason: 'BlockedByClient' } }));
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluation failed');
    return r.result.value;
  };
  const waitFor = async (expression, name) => {
    for (let i = 0; i < 180; i++) { if (await evaluate(expression)) return; await pause(200); }
    throw new Error('Timed out: ' + name);
  };
  const go = async (hash) => {
    await send('Page.navigate', { url: origin + hash });
    await waitFor('!!document.querySelector(".verdict-status")', 'React mount');
    await waitFor('!document.querySelector("#boot-screen")', 'intro ends before interactions');
    await pause(200);
  };
  const click = (text) => evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)})?.click()`);
  const fill = (selector, value) => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const setMobileWidth = (width) => send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
  const verifyMobileRoutes = async (width) => {
    await setMobileWidth(width);
    for (const page of ['catalog', 'heroes', 'bosses', 'nightlord', 'world', 'hollow', 'rules', 'check']) {
      const pageSelector = `[data-page="${page}"]`;
      await evaluate(`document.querySelector(${JSON.stringify('.feature-nav button' + pageSelector)}).click()`);
      await waitFor(`Boolean(document.querySelector(${JSON.stringify('main' + pageSelector + ' h1')}))`, page + ' route');
      if (page === 'rules') {
        await evaluate('document.querySelectorAll("details.rule-section").forEach(section => { section.open = true; })');
      }
      if (page === 'catalog') {
        assert(await evaluate(`[...document.querySelectorAll('.catalog-entry-meta :is(.pool-badge,.tag)')].every(label => label.scrollWidth <= label.clientWidth)`), `catalog source labels fit at ${width}px`);
      }
      if (!await evaluate('document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth')) {
        throw new Error(`${page} exceeds the ${width}px viewport`);
      }
    }
    assert(true, `all eight routes fit at ${width}px`);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  if (candidate) await send('Fetch.enable', {patterns:[{urlPattern:origin+'*',requestStage:'Request'}]});
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  if (live) {
    await go('#/check');
    await waitFor('document.querySelector(".visit-counter strong")?.textContent.match(/^[\\d,]+$/)', 'real public counter');
    assert(await evaluate('document.querySelector(".visit-counter strong").textContent'), 'live counter has a real numeric value');
    assert(await evaluate('!!document.querySelector(".feedback-panel")'), 'live feedback entry');
    console.log('PUBLIC COUNT', await evaluate('document.querySelector(".visit-counter").innerText'));
    await evaluate('document.querySelector(".feature-nav button[data-page=catalog]").click()');
    await pause(200);
    await evaluate('document.querySelector(".feature-nav button[data-page=check]").click()');
    await pause(200);
    assert(statisticRequests === 1, 'navigation and StrictMode count only once');
    await send('Network.setBypassServiceWorker', { bypass: true });
    await send('Fetch.enable', { patterns: [...(candidate ? [{urlPattern:origin+'*',requestStage:'Request'}] : []), { urlPattern: '*busuanzi.meuicat.com/*', requestStage: 'Request' }] });
    await send('Page.reload');
    await waitFor('!!document.querySelector(".visit-counter [role=" + "status" + "]")', 'counter failure fallback');
    assert(await evaluate('!!document.querySelector(".mode-selector")'), 'blocked statistics do not break the checker');
    await verifyMobileRoutes(390);
  } else {
    await go('#/check?mode=CURRENT_NORMAL&ids=6630000,6630100,7000000');
    assert(await evaluate('!!document.querySelector(".maochi") && !document.querySelector(".maochi-launcher")'), 'desktop keeps the original four-character sticker');
    assert(await evaluate('document.querySelectorAll(".slot-invalid").length >= 2'), 'conflicting slots highlighted');
    assert(await evaluate('document.querySelector(".visit-counter").textContent.includes("本地预览不计数")'), 'preview excluded from count');
    const affixes = JSON.parse(readFileSync('src/data/affixes.json', 'utf8')).affixes;
    const pool = affixes.filter((a) => !a.isCurse && a.poolIds.some((p) => [2000000, 2100000, 2200000].includes(p)));
    const a = pool.find((a) => a.requiresCurse);
    const b = pool.find((b) => !b.requiresCurse && b.compatibilityId !== a.compatibilityId);
    const c = pool.find((c) => !c.requiresCurse && c.effectId !== b.effectId && ![a.compatibilityId, b.compatibilityId].includes(c.compatibilityId));
    const n = affixes.find((n) => n.isCurse && ![a.compatibilityId, b.compatibilityId, c.compatibilityId].includes(n.compatibilityId));
    const rows = [{ a, n: n.effectId }, { a: b, n: null }, { a: c, n: null }].sort((x, y) => y.a.sortId - x.a.sortId || y.a.effectId - x.a.effectId);
    const relic = JSON.parse(readFileSync('src/data/deep-relics.json', 'utf8')).relics[0].id;
    await go(`#/check?mode=DEEP_POSITIVE&full=1&relic=${relic}&ids=${rows.map((r) => r.a.effectId)}&curses=${rows.map((r) => r.n ?? '')}`);
    assert(await evaluate('document.querySelector(".verdict-status").textContent === "顺序错误"'), 'deep paired URL restores and detects wrong order');
    await click('一键调整顺序（保留配对）');
    await waitFor('document.querySelector(".verdict-status").textContent === "合法"', 'paired sort verdict');
    assert(await evaluate('document.querySelectorAll(".paired-row").length === 3 && document.querySelectorAll(".slot").length === 6'), 'three positive/negative rows rendered');
    await fill('.build-name input', '浏览器配对测试');
    await click('收藏此组合');
    assert(await evaluate('JSON.parse(localStorage.getItem("nightreign-affix.favorites.v1"))[0].deepFull === true'), 'favorite preserves complete pairing state');
    await send('Page.reload');
    await waitFor('document.querySelector(".verdict-status")?.textContent === "合法"', 'refresh restores pair');
    assert(true, 'refresh reproduces legal result');
    await evaluate('document.querySelector(".feature-nav button[data-page=catalog]").click()');
    await pause(200);
    await evaluate('document.querySelector(".feature-nav button[data-page=check]").click()');
    await waitFor('document.querySelector(".verdict-status")?.textContent === "合法"', 'navigation preserves pair');
    assert(true, 'tab switching preserves deep state');
    await setMobileWidth(390);
    await pause(300);
    assert(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile has no horizontal overflow');
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const tap = async (selector) => {
      const point = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    assert(await evaluate('document.querySelector(".maochi-launcher")?.getBoundingClientRect().height >= 44'), 'mobile cheese launcher visible with touch target');
    await tap('.maochi-launcher');
    await waitFor('!!document.querySelector(".maochi-tool.is-playing .maochi-panel")', 'touch plays real audio');
    assert(await evaluate('document.querySelectorAll(".maochi-tiles .mc").length === 4'), 'touch opens four-character sound menu');
    for (const width of [320, 768]) {
      await setMobileWidth(width);
      await pause(100);
      assert(await evaluate('(()=>{const r=document.querySelector(".maochi-panel").getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0})()'), `sound menu stays inside ${width}px viewport`);
    }
    await setMobileWidth(390);
    await pause(100);
    await tap('.maochi-tiles');
    await waitFor('!!document.querySelector(".maochi-tool.is-playing")', 'tap replays audio');
    mkdirSync('tools/shots', { recursive: true });
    const menuShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync('tools/shots/cheese-mobile.png', Buffer.from(menuShot.data, 'base64'));
    await tap('.maochi-close');
    await waitFor('!document.querySelector(".maochi-panel")', 'close cheese menu');
    assert(await evaluate('!document.querySelector(".maochi-tool.is-playing")'), 'close stops sound');
    const thirdSlot = '.paired-row:nth-child(3) .slot-box';
    await evaluate(`document.querySelector(${JSON.stringify(thirdSlot)}).scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await tap(thirdSlot);
    await waitFor('!!document.querySelector(".picker-pop[open]")', 'mobile picker');
    await pause(180);
    assert(await evaluate(`(() => {
      const picker = document.querySelector('.picker-pop');
      const r = picker.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        && picker.querySelector('.picker-list').clientHeight > 50;
    })()`), 'third slot opens a fully visible modal with a scrollable list');
    assert(await evaluate('getComputedStyle(document.body).overflow === "hidden"'), 'modal locks background scrolling');
    await fill('.picker-search input', '生命');
    await pause(100);
    await click('清空');
    assert(await evaluate('document.querySelector(".picker-search input").value === ""'), 'clear search works');
    await evaluate('document.querySelector(".picker-close").click()');
    assert(await evaluate(`document.activeElement === document.querySelector(${JSON.stringify(thirdSlot)})`), 'modal returns focus to the third slot');
    await evaluate('document.querySelector(".feedback-panel").open = true; window.open = (url) => {window.feedbackUrl = url};');
    await click('提交问题反馈');
    assert(await evaluate('new URL(window.feedbackUrl).searchParams.get("body").includes("curses")'), 'feedback includes paired reproduction link');
    mkdirSync('tools/shots', { recursive: true });
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync('tools/shots/update-mobile.png', Buffer.from(shot.data, 'base64'));
    // Verify the app still loads from the service-worker cache offline.
    await waitFor('Boolean(navigator.serviceWorker.controller)', 'production service worker controls the page');
    const cachedBanners = await evaluate(`(async () => {
      const keys = (await Promise.all((await caches.keys()).map(async name => (await caches.open(name)).keys()))).flat();
      return new Set(keys.map(key => key.url).filter(url => new URL(url).pathname.includes('/art/'))).size;
    })()`);
    assert(cachedBanners === 9, 'all eight header illustrations and the mobile panorama are precached');
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await send('Page.reload');
    await waitFor('document.querySelector(".verdict-status")?.textContent === "合法"', 'offline paired check');
    await waitFor('document.querySelector(".nightfall-art")?.naturalWidth > 0', 'header art also loads offline');
    assert(true, 'offline reload preserves working validation');
    await evaluate('document.querySelector(".feature-nav button[data-page=hollow]").click()');
    await waitFor('document.querySelector(".nightfall-art")?.currentSrc.endsWith("/art/crystal-hollow.jpg") && document.querySelector(".nightfall-art").naturalWidth > 0', 'another feature banner loads offline on first visit');
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    for (const width of [320, 390, 768]) await verifyMobileRoutes(width);
  }
  assert(failedAssets.size === 0, 'site assets returned no HTTP errors: ' + [...failedAssets].join(', '));
  assert(errors.length === 0, 'no JavaScript runtime exceptions');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  ws?.close();
  chrome.kill();
  server?.close();
}

