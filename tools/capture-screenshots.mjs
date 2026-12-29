// Capture the four demo-state screenshots via Chrome DevTools Protocol.
// Usage:
//   1. Start Chrome with:  chrome --remote-debugging-port=9222 --window-size=1280,720 about:blank
//      (add --headless=new, or run under xvfb-run on a headless Linux box)
//   2. node tools/capture-screenshots.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find(t => t.type === 'page');
if (!page) { console.error('No page target on :9222'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails?.exception?.description || 'exception');
};
const send = (method, params = {}) => new Promise(res => {
  const i = ++id; pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
for (let n = 1; n <= 4; n++) {
  const url = 'file://' + path.join(root, 'game', 'index.html') + '?demo=' + n;
  await send('Page.navigate', { url });
  await new Promise(r => setTimeout(r, 2200));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const out = path.join(root, 'screenshots', '0' + n + '-curling.png');
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('wrote', out);
}
console.log('console errors:', JSON.stringify(errors));
ws.close();
