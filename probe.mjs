import { spawn } from "node:child_process";
import fs from "node:fs";

const url = process.argv[2];
const port = 9400 + Math.floor(Math.random() * 400);
const prof = `/tmp/opencode/sharlee/cdp-${port}`;
const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
  "--window-size=1440,2600", url,
], { stdio: ["ignore", "ignore", "ignore"] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targets() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error("no target");
}

const expr = `(() => {
  const q = (s) => document.querySelector(s);
  const cs = (el, p) => el ? getComputedStyle(el)[p] : null;
  const desc = (el) => el ? { tag: el.tagName, cls: el.className, opacity: cs(el,'opacity'), visibility: cs(el,'visibility'), display: cs(el,'display'), transform: cs(el,'transform'), height: el.getBoundingClientRect().height } : null;
  const imgs = [...document.querySelectorAll('img')].slice(0,5).map(i => ({ cls: i.className, complete: i.complete, nw: i.naturalWidth, src: i.currentSrc.slice(-40) }));
  return {
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: innerHeight,
    bodyClass: document.body.className,
    bodyStyle: document.body.getAttribute('style'),
    htmlClass: document.documentElement.className,
    htmlStyle: document.documentElement.getAttribute('style'),
    main: desc(q('main')),
    firstSection: desc(document.body.children[0]),
    loader: desc(q('[class*=load]')),
    intro: desc(q('[class*=intro]')),
    heroWrapper: desc(q('.hero-image-wrapper')),
    heroImg: desc(q('.hero-image')),
    fonts: document.fonts.status,
    imgs,
    canvases: [...document.querySelectorAll('canvas')].map(c => ({ w: c.width, h: c.height })),
    text: document.body.innerText.replace(/\\s+/g,' ').slice(0, 120)
  };
})()`;

const t = await targets();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send("Page.enable");
await send("Runtime.enable");
await sleep(7000);
const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
console.log(JSON.stringify(res.result?.result?.value ?? res, null, 2));
ws.close();
chrome.kill("SIGKILL");
fs.rmSync(prof, { recursive: true, force: true });
process.exit(0);
