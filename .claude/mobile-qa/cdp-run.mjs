// Fallback runner for the mobile-qa agent: opens a page in a headless
// Chrome/Edge with real phone emulation (viewport, DPR, touch, mobile UA,
// so `(hover: none)` and `(pointer: coarse)` match like on a phone) and runs
// the audit scripts of this folder in it. It uses a throwaway profile with
// no sign-in, so it only reaches public pages (auth screens): signed-in
// screens are checked through Claude in Chrome instead.
//
//   node .claude/mobile-qa/cdp-run.mjs --path pt-BR/auth/sign-up \
//     --size 390x844,390x470 [--base http://localhost:3000] [--browser <exe>] \
//     [--dark] audit.js focus.js
//
// Every size runs every script, in order; output is printed per size.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const [value] = args.splice(i, 2).slice(1);
  return value;
};
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return false;
  args.splice(i, 1);
  return true;
};
const base = option('base', 'http://localhost:3000');
const rawPath = option('path', 'pt-BR/auth/sign-up');
if (/^[A-Za-z]:[\\/]/.test(rawPath)) {
  throw new Error('O Git Bash converteu a rota em caminho do Windows: passe a rota sem a barra inicial (pt-BR/auth/sign-in) ou rode com MSYS_NO_PATHCONV=1.');
}
const path = `/${rawPath.replace(/^\/+/, '')}`;
const sizes = option('size', '390x844').split(',').map((s) => s.split('x').map(Number));
const browser = option('browser', [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => existsSync(p)));
const dark = flag('dark');
const scripts = args.length ? args : ['audit.js'];
if (!browser) throw new Error('Nenhum Chrome/Edge encontrado: passe --browser <executável>.');

const port = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), 'mobile-qa-'));
const proc = spawn(browser, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
try {
  let targets = [];
  for (let i = 0; i < 60 && !targets.some((t) => t.type === 'page'); i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { /* still starting */ }
    await sleep(250);
  }
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  });
  const send = (method, params = {}) => new Promise((r) => {
    const n = ++id;
    pending.set(n, r);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, replMode: true });
    if (res.result?.exceptionDetails) return `ERRO: ${res.result.exceptionDetails.exception?.description ?? 'exceção'}`;
    return res.result?.result?.value;
  };
  const emulate = async (width, height) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 3, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
    await send('Emulation.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }],
    });
  };

  await send('Page.enable');
  const [firstWidth, firstHeight] = sizes[0];
  await emulate(firstWidth, firstHeight);
  await send('Page.navigate', { url: new URL(path, base).href });
  for (let i = 0; i < 80; i++) {
    if ((await evaluate('document.readyState')) === 'complete') break;
    await sleep(250);
  }
  await sleep(1500);
  const landed = await evaluate('location.pathname');
  if (landed !== path) console.log(`Atenção: pedi ${path}, mas a página terminou em ${landed} (provável redirecionamento para login).`);

  for (const [width, height] of sizes) {
    await emulate(width, height);
    await sleep(600);
    const media = await evaluate(`JSON.stringify({ innerWidth, innerHeight, hoverNone: matchMedia('(hover: none)').matches, pointerCoarse: matchMedia('(pointer: coarse)').matches })`);
    console.log(`\n=== ${width}x${height} ${dark ? '(escuro)' : '(claro)'} ${media}`);
    for (const script of scripts) {
      console.log(`--- ${script}`);
      console.log(await evaluate(readFileSync(join(here, script), 'utf8')));
    }
  }
} finally {
  ws?.close();
  proc.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold a file */ }
}
