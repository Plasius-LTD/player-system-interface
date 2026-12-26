import { chromium, webkit } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const entry = readFileSync(join(dirname(require.resolve('@plasius/player-system-interface/speech-bubbles')), 'speech-bubbles.js'));
const engine = process.env.BROWSER_ENGINE ?? 'chromium';
assert(['chromium', 'webkit'].includes(engine));
const requests = [];
const server = createServer((request, response) => {
  requests.push(request.url);
  response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  if (request.method !== 'GET') { response.writeHead(405).end();return; }
  if (request.url === '/') { response.setHeader('Content-Type', 'text/html');response.end('<!doctype html><title>Measured bubble fixture</title><canvas width="512" height="256"></canvas><script type="module" src="/fixture.mjs"></script>'); }
  else if (request.url === '/fixture.mjs') { response.setHeader('Content-Type', 'text/javascript');response.end("import * as api from '/speech-bubbles.js';globalThis.bubbleApi=api;"); }
  else if (request.url === '/speech-bubbles.js') { response.setHeader('Content-Type', 'text/javascript');response.end(entry); }
  else response.writeHead(404).end();
});
server.maxConnections = 4;server.requestTimeout = 5000;server.headersTimeout = 5000;
let browser;
try {
  await new Promise((resolve, reject) => { server.once('error', reject);server.listen(0, '127.0.0.1', resolve); });
  browser = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? { headless: true } : { executablePath: process.env.CHROMIUM ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 512, height: 256 } });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const external = [];page.on('request', request => { if (!request.url().startsWith(origin + '/')) external.push(request.url()); });
  await page.goto(origin);await page.waitForFunction(() => Boolean(globalThis.bubbleApi), {}, { timeout: 10000 });
  const result = await page.evaluate(async () => {
    const api = globalThis.bubbleApi, canvas = globalThis.document.querySelector('canvas'), context = canvas.getContext('2d');
    context.font = '16px sans-serif';
    const policy = { maxTextUnits: 256, maxLines: 8, maxMeasurements: 2048, maxContentWidth: 180, maxBodyWidth: 250, minContentWidth: 28, paddingX: 12, paddingY: 10, headerHeight: 20, lineHeight: 24, radius: 18, radiusInset: 2, tailLength: 12, topInset: 4 };
    const measure = text => context.measureText(text).width;
    const run = api.createSpeechBubbleLayout(policy), text = 'Rain will clear after lunch.', header = 'Weather';
    const layout = run(text, measure(header), measure);
    const linesFit = layout.lines.every(line => measure(line) <= policy.maxContentWidth);
    const tight = layout.width === Math.ceil(Math.max(policy.minContentWidth, measure(header), ...layout.lines.map(measure)) + 2 * policy.paddingX);
    const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' }), clusters = ['👩‍🚀', '🇬🇧', 'á'];
    const glyphWidth = Math.max(...clusters.map(measure));
    const unicode = api.createSpeechBubbleLayout({ ...policy, maxContentWidth: glyphWidth, minContentWidth: glyphWidth })(clusters.join(''), 0, measure);
    const preserved = unicode.lines.join('') === clusters.join('') && unicode.lines.every(line => [...segmenter.segment(line)].map(value => value.segment).every(value => clusters.includes(value)));
    const long = run('abcdefghijklmno'.repeat(4), 0, measure);
    const unbrokenFit = long.lines.every(line => measure(line) <= policy.maxContentWidth) && long.lines.join('') === 'abcdefghijklmno'.repeat(4);
    let unhandled = 0, rejectedAsInvalid = false;
    const onRejection = () => { unhandled++; };globalThis.addEventListener('unhandledrejection', onRejection);
    try {
      const fault = Promise.reject(Error('private async fixture'));
      try { run('hi', 0, () => fault); } catch (error) { rejectedAsInvalid = error instanceof api.SpeechBubbleMeasurementError; }
      await new Promise(resolve => setTimeout(resolve, 0));
    } finally { globalThis.removeEventListener('unhandledrejection', onRejection); }
    context.fillStyle = '#e9dfbf';context.strokeStyle = '#b58b3f';context.lineWidth = 2;
    context.beginPath();context.roundRect(20, policy.topInset, layout.width, layout.height, layout.radius);context.fill();context.stroke();
    context.beginPath();context.moveTo(44, policy.topInset + layout.height - 1);context.lineTo(50, layout.tailTipY);context.lineTo(60, policy.topInset + layout.height - 1);context.closePath();context.fill();context.stroke();
    context.fillStyle = '#352b20';context.fillText(header, 32, policy.topInset + policy.paddingY + 16);
    layout.lines.forEach((line, index) => context.fillText(line, 32, policy.topInset + policy.paddingY + policy.headerHeight + 16 + index * policy.lineHeight));
    return { linesFit, tight, preserved, unbrokenFit, asyncFaultContained: rejectedAsInvalid && unhandled === 0, frozen: Object.isFrozen(layout) && Object.isFrozen(layout.lines), positiveGlyphWidth: glyphWidth > 0, tailFits: layout.tailTipY < canvas.height, geometry: { width: layout.width, height: layout.height, tailTipY: layout.tailTipY } };
  });
  for (const key of ['linesFit', 'tight', 'preserved', 'unbrokenFit', 'asyncFaultContained', 'frozen', 'positiveGlyphWidth', 'tailFits']) assert.equal(result[key], true, key);
  assert.equal(external.length, 0);assert(requests.every(path => ['/', '/fixture.mjs', '/speech-bubbles.js', '/favicon.ico'].includes(path)));
  if (process.env.BUBBLE_SCREENSHOT) await page.screenshot({ path: process.env.BUBBLE_SCREENSHOT });
  console.log(JSON.stringify({ browser: engine, nativeCanvas: 'passed', graphemeWrapping: 'passed', asyncFaultContained: true, entryBytes: entry.length, externalRequests: 0, fixtureOnly: true, geometry: result.geometry }));
} finally { await browser?.close();server.closeAllConnections();await new Promise(resolve => server.close(resolve)); }
