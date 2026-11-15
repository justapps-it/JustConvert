// Renders the PNG app icons from the SVGs (run once: node scripts/icons.mjs).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, out, size] of [
  ['public/icon.svg', 'public/icon-192.png', 192],
  ['public/icon.svg', 'public/icon-512.png', 512],
  ['public/icon-maskable.svg', 'public/icon-maskable-512.png', 512],
  ['public/icon.svg', 'public/apple-touch-icon.png', 180],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${readFileSync(src, 'utf8').replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
  await page.screenshot({ path: out, omitBackground: true });
}
await browser.close();
