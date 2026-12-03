import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const WORK = process.env.SHARLEE_ROOT || "/home/avelsima/Secretária/Projetos/sharlee-replica";
const BASE = process.argv[2] || "http://127.0.0.1:4174";
const slugs = ["sharlee", "act-responsable", "cocolyze", "dua-lipa", "game-of-the-goose", "lequipe-explore", "les-indecis", "portraits", "silhouette"];
const routes = ["/", "/about", "/contact", "/links", "/work", ...slugs.map((s) => `/work/${s}`)];
const allRoutes = [...routes, ...routes.map((r) => (r === "/" ? "/fr" : `/fr${r}`))];

const port = 9200 + Math.floor(Math.random() * 300);
const prof = path.join(WORK, `.sync-${port}`);
const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
  "--window-size=1440,2600", "about:blank",
], { stdio: ["ignore", "ignore", "ignore"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page;
    } catch {}
    await sleep(200);
  }
  throw new Error("no CDP target");
}

const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
let bad = [];
let total = 0;
let loadWaiters = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === "Network.responseReceived") {
    total++;
    const { url, status } = msg.params.response;
    if (status >= 400) bad.push({ status, url });
  }
  if (msg.method === "Page.loadEventFired") {
    for (const resolve of loadWaiters) resolve();
    loadWaiters = [];
  }
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

await send("Network.enable");
await send("Page.enable");
await send("Runtime.enable");

const start = Number(process.argv[3] ?? 0);
const end = Number(process.argv[4] ?? allRoutes.length);
const selected = allRoutes.slice(start, end);

const results = [];
for (const route of selected) {
  bad = [];
  total = 0;
  const loaded = new Promise((resolve) => {
    loadWaiters.push(resolve);
    setTimeout(resolve, 3500);
  });
  await send("Page.navigate", { url: BASE + route });
  await loaded;
  await sleep(2000);
  for (let i = 0; i < 18; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 720, y: 1300, deltaX: 0, deltaY: 700 });
    await sleep(80);
  }
  await sleep(700);
  for (let i = 0; i < 18; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 720, y: 1300, deltaX: 0, deltaY: -700 });
    await sleep(40);
  }
  await sleep(1200);
  const state = await send("Runtime.evaluate", {
    expression: `({ title: document.title, scrollHeight: document.documentElement.scrollHeight, canvases: document.querySelectorAll('canvas').length, bodyStyle: document.body.getAttribute('style'), textLength: document.body.innerText.replace(/\\s+/g,' ').trim().length })`,
    returnByValue: true,
  });
  results.push({ route, total, bad, state: state.result?.result?.value });
  console.error(`${route} requests=${total} bad=${bad.length}`);
}

const reportPath = path.join(WORK, `sync-report.${start}.${end}.json`);
fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
const failing = results.filter((r) => r.bad.length > 0 || !r.state || r.state.textLength < 20);
console.log(JSON.stringify({ routes: results.length, failing: failing.length, reportPath }, null, 2));
for (const f of failing) console.log(JSON.stringify(f));

ws.close();
chrome.kill("SIGKILL");
fs.rmSync(prof, { recursive: true, force: true });
process.exit(failing.length ? 1 : 0);
