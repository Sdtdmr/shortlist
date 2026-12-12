/** Nötr OG görselini üretir: npx tsx scripts/make-og.ts  (Playwright gerekir) */
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import path from 'node:path';
import { MagicBox, Stork } from '../src/components/Art';

// Playwright projeye bağımlılık olarak eklenmedi; makinede kurulu olanı kullanır.
const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
const root = path.resolve(import.meta.dirname, '..');
const art =
  `<div class="box">${renderToStaticMarkup(createElement(MagicBox, { light: 2 }))}</div>` +
  `<div class="stork">${renderToStaticMarkup(createElement(Stork))}</div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('file://' + path.join(root, 'scripts/og-image.html'));
await page.evaluate((html) => (document.getElementById('art')!.innerHTML = html), art);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.locator('#og').screenshot({ path: path.join(root, 'public/og-image.png') });
await browser.close();
console.log('public/og-image.png yazıldı');
