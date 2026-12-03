import { spawn } from "node:child_process";
import fs from "node:fs";

const WORK = process.env.SHARLEE_ROOT || "/home/avelsima/Secretária/Projetos/sharlee-replica";
const url = process.argv[2];
const shot = process.argv[3] || `${WORK}/shots/drive.png`;
const port = 9900 + Math.floor(Math.random() * 80);
const prof = `${WORK}/.drive-${port}`;
const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
  "--window-size=1440,2600", url,
], { stdio: ["ignore", "ignore", "ignore"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const p = list.find((t) => t.type === "page");
      if (p) return p;
    } catch {}
    await sleep(200);
  }
  throw new Error("no target");
}
const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const bad = []; let total = 0;
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === "Network.responseReceived") {
    total++;
    const { url: u, status } = msg.params.response;
    if (status >= 400) bad.push({ status, url: u });
  }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Network.enable");
await send("Page.enable");
await sleep(5000);
for (let i = 0; i < 30; i++) {
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 720, y: 1300, deltaX: 0, deltaY: 700 });
  await sleep(200);
}
await sleep(2500);
for (let i = 0; i < 34; i++) {
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 720, y: 1300, deltaX: 0, deltaY: -700 });
  await sleep(150);
}
await sleep(3500);
const state = await send("Runtime.evaluate", { expression: `({ canvases: document.querySelectorAll('canvas').length, bodyStyle: document.body.getAttribute('style'), htmlClass: document.documentElement.className, scrollY: Math.round(scrollY), textHead: document.body.innerText.replace(/\\s+/g,' ').slice(0,60) })`, returnByValue: true });
const cap = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
fs.writeFileSync(shot, Buffer.from(cap.result.data, "base64"));
console.log(JSON.stringify({ total, bad, state: state.result?.result?.value }, null, 2));
ws.close(); chrome.kill("SIGKILL"); fs.rmSync(prof, { recursive: true, force: true });
process.exit(0);
