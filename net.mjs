import { spawn } from "node:child_process";
import fs from "node:fs";

const url = process.argv[2];
const port = 9500 + Math.floor(Math.random() * 300);
const prof = `/tmp/opencode/sharlee/net-${port}`;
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
let id = 0;
const pending = new Map();
const bad = [];
const ok = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === "Network.responseReceived") {
    const { url: u, status } = msg.params.response;
    ok.set(u, status);
    if (status >= 400) bad.push({ status, url: u });
  }
  if (msg.method === "Network.loadingFailed") {
    bad.push({ status: "failed", url: msg.params.requestId, error: msg.params.errorText });
  }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send("Network.enable");
await send("Page.reload", { ignoreCache: true });
await sleep(8000);
const reqs = [...ok.entries()].map(([u, s]) => ({ status: s, url: u }));
console.log(JSON.stringify({ total: reqs.length, bad, requests: reqs }, null, 2));
ws.close();
chrome.kill("SIGKILL");
fs.rmSync(prof, { recursive: true, force: true });
process.exit(0);
