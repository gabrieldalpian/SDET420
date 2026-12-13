/** Drives headless Chrome over the DevTools protocol. No test framework needed. */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export async function browser({ port = 9333, width = 390, height = 844, scale = 2, dark = false } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'tripsmart-e2e-'));
  const p = spawn(
    process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${dir}`,
      '--no-first-run',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let list;
  for (let i = 0; i < 60; i++) {
    try {
      list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (list.some((t) => t.type === 'page')) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => {
    ws.onopen = r;
  });
  let id = 0;
  const wait = new Map();
  const logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const w = wait.get(d.id);
      wait.delete(d.id);
      d.error ? w[1](new Error(d.error.message)) : w[0](d.result);
      return;
    }
    if (d.method === 'Runtime.exceptionThrown')
      logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 400));
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type))
      logs.push(
        d.params.type +
          ' ' +
          d.params.args
            .map((a) => a.value ?? a.description)
            .join(' ')
            .slice(0, 1200),
      );
    if (d.method === 'Page.javascriptDialogOpening') {
      logs.push('DIALOG ' + d.params.message);
      send('Page.handleJavaScriptDialog', { accept: b.accept });
    }
  };
  const send = (method, params = {}) =>
    new Promise((a, r) => {
      wait.set(++id, [a, r]);
      ws.send(JSON.stringify({ id, method, params }));
    });
  for (const d of ['Page', 'Runtime', 'Network']) await send(`${d}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 600 });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = async (e) => {
    const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'js');
    return r.result.value;
  };
  const b = {
    accept: true,
    send,
    js,
    logs,
    sleep,
    theme: (d) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }] }),
    go: async (url, ms = 1500) => {
      await send('Page.navigate', { url });
      await sleep(ms);
    },
    text: () => js('document.body.innerText'),
    until: async (t, ms = 20000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if ((await js('document.body.innerText')).includes(t)) return true;
        await sleep(200);
      }
      throw new Error(`"${t}" not seen. Page: ${(await js('document.body.innerText')).slice(0, 400)}`);
    },
    // Last visible match wins: expo-router keeps earlier screens in the DOM.
    tap: async (label, nth = -1) => {
      const r = await js(
        `(()=>{const L=${JSON.stringify(label)};const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'};const all=[...document.querySelectorAll('a,button,input,textarea,select,[role],[tabindex]')].filter(vis).filter(e=>!e.closest('[aria-hidden=true]'));let m=all.filter(e=>(e.getAttribute('aria-label')||'').trim()===L);if(!m.length)m=all.filter(e=>(e.innerText||'').trim()===L);if(!m.length)m=all.filter(e=>((e.getAttribute('aria-label')||'')+' '+(e.innerText||'')).includes(L));if(!m.length)return null;const e=m.at(${nth});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
      );
      if (!r) throw new Error(`no control "${label}"`);
      await sleep(120);
      for (const type of ['mousePressed', 'mouseReleased'])
        await send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
      await sleep(250);
    },
    type: async (label, text) => {
      await b.tap(label);
      await js(`document.activeElement.select&&document.activeElement.select()`);
      await send('Input.insertText', { text });
      await sleep(120);
    },
    shot: async (file, full = false) => {
      mkdirSync(file.replace(/\/[^/]*$/, ''), { recursive: true });
      let h = height;
      if (full) {
        h = Math.min(
          4000,
          Math.ceil(
            await js(
              `Math.max(${height},...[...document.querySelectorAll('div')].filter(e=>{const s=getComputedStyle(e);return (s.overflowY==='auto'||s.overflowY==='scroll')&&e.getBoundingClientRect().width>200&&!e.closest('[aria-hidden=true]')}).map(e=>e.scrollHeight+${height}-e.clientHeight))`,
            ),
          ),
        );
        await send('Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: scale, mobile: width < 600 });
        await sleep(500);
      }
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
      if (full) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 600 });
        await sleep(200);
      }
    },
    close: async () => {
      try {
        await send('Browser.close');
      } catch {}
      p.kill();
    },
  };
  if (dark) await b.theme(true);
  else await b.theme(false);
  return b;
}
