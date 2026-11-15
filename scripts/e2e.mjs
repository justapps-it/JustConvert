// End-to-end test: drives the real UI in Chromium and checks the files it
// produces. Usage: npm run build && npm run e2e
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { zipSync } from 'fflate';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4179;
const URL = process.env.E2E_URL || `http://localhost:${PORT}/`;

const server = process.env.E2E_URL ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stop = () => { try { if (server) process.kill(-server.pid); } catch { /* already gone */ } };
process.on('exit', stop);
if (server) await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && resolve());
  server.on('exit', reject);
  setTimeout(() => reject(new Error('preview did not start')), 20000);
});

const enc = (s) => Buffer.from(s, 'utf8');

function wav() {
  const rate = 8000;
  const n = rate; // 1 second
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 440) * 12000), 44 + i * 2);
  return buf;
}

const cube = `v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nv 0 0 1\nv 1 0 1\nv 1 1 1\nv 0 1 1\nf 1 2 3 4\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n`;

const browser = await chromium.launch();
const page = await browser.newPage({ acceptDownloads: true, locale: 'en-US' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(URL);

// A real PNG made by the browser.
const png = Buffer.from(
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = '#6d5efc';
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#ffd400';
    g.beginPath();
    g.arc(32, 24, 14, 0, 7);
    g.fill();
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  }),
);

const md = '# JustConvert\n\nA **test** document.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
const cases = [
  { name: 'pic.png', data: png, to: 'jpg', magic: [0xff, 0xd8, 0xff] },
  { name: 'pic.png', data: png, to: 'tiff', magic: [0x49, 0x49] },
  { name: 'pic.png', data: png, to: 'svg', text: '<svg' },
  { name: 'pic.png', data: png, to: 'pdf', text: '%PDF' },
  { name: 'doc.md', data: enc(md), to: 'docx', magic: [0x50, 0x4b] },
  { name: 'doc.md', data: enc(md), to: 'pdf', text: '%PDF' },
  { name: 'doc.md', data: enc(md), to: 'png', magic: [0x89, 0x50] },
  { name: 'tone.wav', data: wav(), to: 'mp3', magic: null, minSize: 1000 },
  { name: 'tone.wav', data: wav(), to: 'png', magic: [0x89, 0x50] },
  { name: 'table.csv', data: enc('name,age\nAda,36\nLinus,54\n'), to: 'xlsx', magic: [0x50, 0x4b] },
  { name: 'table.csv', data: enc('name,age\nAda,36\nLinus,54\n'), to: 'yaml', text: 'name: Ada' },
  { name: 'subs.srt', data: enc('1\n00:00:01,000 --> 00:00:02,000\nCiao\n'), to: 'vtt', text: 'WEBVTT' },
  { name: 'box.zip', data: Buffer.from(zipSync({ 'a.txt': enc('hello'), 'dir/b.txt': enc('world') })), to: '7z', magic: [0x37, 0x7a] },
  { name: 'box.zip', data: Buffer.from(zipSync({ 'a.txt': enc('hello') })), to: 'tgz', magic: [0x1f, 0x8b] },
  { name: 'cube.obj', data: enc(cube), to: 'glb', text: 'glTF' },
  { name: 'cube.obj', data: enc(cube), to: 'stl', minSize: 84 },
  { name: 'pic.png', data: png, to: 'mp4', text: 'ftyp' },
  { name: 'box.zip', data: Buffer.from(zipSync({ 'a.txt': enc('hello') })), to: 'files', text: 'hello' },
  { name: 'mystery.bin', data: Buffer.from([0, 1, 2, 3, 4, 255]), to: 'b64', text: 'AAECAwT/' },
];

let failed = 0;
for (const c of cases) {
  const label = `${c.name} → ${c.to}`;
  const t0 = Date.now();
  try {
    await page.locator('input[type=file]').setInputFiles({ name: c.name, mimeType: '', buffer: c.data });
    const card = page.locator('.card').last();
    await card.locator('.picker-button').waitFor({ timeout: 10000 });
    await card.locator('.picker-button').click();
    await card.locator('.picker-search').fill(c.to);
    await card.locator('.picker-search').press('Enter');
    await card.getByRole('button', { name: 'Convert', exact: true }).click();
    await card.locator('.outputs, .card-row.error').first().waitFor({ timeout: 180000 });
    if (await card.locator('.card-row.error').count()) throw new Error(await card.locator('.card-row.error').innerText());
    const [download] = await Promise.all([page.waitForEvent('download'), card.locator('.outputs .link').first().click()]);
    const path = await download.path();
    const out = (await import('node:fs')).readFileSync(path);
    if (c.magic && !c.magic.every((b, i) => out[i] === b)) throw new Error(`bad magic ${out.subarray(0, 8).toString('hex')}`);
    if (c.text && !out.subarray(0, 4096).toString('latin1').includes(c.text)) throw new Error(`missing "${c.text}"`);
    if (out.length < (c.minSize ?? 1)) throw new Error(`too small (${out.length} B)`);
    console.log(`✓ ${label} (${download.suggestedFilename()}, ${out.length} B, ${Date.now() - t0} ms)`);
    await card.getByRole('button', { name: 'Remove' }).click();
  } catch (e) {
    failed++;
    console.log(`✗ ${label}: ${e.message.split('\n').slice(0, 4).join(' | ')}`);
    await page.locator('.card').last().getByRole('button', { name: 'Remove' }).click().catch(() => {});
  }
}

// Screenshots for a visual check.
if (process.env.SHOTS) {
  await page.locator('input[type=file]').setInputFiles([
    { name: 'holiday.heic', mimeType: '', buffer: png },
    { name: 'report.docx', mimeType: '', buffer: Buffer.from(zipSync({ 'word/document.xml': enc('<w/>') })) },
    { name: 'song.wav', mimeType: '', buffer: wav() },
  ]);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.env.SHOTS}/desktop.png`, fullPage: true });
  await page.locator('.card').first().locator('.picker-button').click();
  await page.screenshot({ path: `${process.env.SHOTS}/picker.png` });
  await page.keyboard.press('Escape');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.screenshot({ path: `${process.env.SHOTS}/mobile-dark.png`, fullPage: true });
}

// Mobile layout: no horizontal scroll.
await page.setViewportSize({ width: 375, height: 800 });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
if (overflow) {
  failed++;
  console.log('✗ horizontal overflow on mobile');
} else console.log('✓ mobile layout');

if (errors.length) console.log('page errors:', errors);
await browser.close();
stop();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
