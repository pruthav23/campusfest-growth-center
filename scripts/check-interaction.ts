// Keyboard, bottom-sheet swipe, theme persistence and date-picker checks (Chrome). Needs the app at BASE_URL.
import { chromium } from 'playwright';
const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`${BASE}/#campaigns`); await p.waitForSelector('table [data-nav]', { timeout: 90000 });
await p.locator('table [data-nav]').first().focus(); await p.keyboard.press('ArrowDown');
ok(await p.evaluate(() => document.activeElement === document.querySelectorAll('table [data-nav]')[1]), 'ArrowDown moves focus to the next campaign row');
await p.keyboard.press('Enter'); await p.waitForSelector('aside[aria-label="Details"] dl', { timeout: 90000 });
ok(await p.locator('aside[aria-label="Details"]').count() === 1, 'Enter opens the card in the right pane at 1440px');
ok(await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Close details'), 'Focus moves into the card');
await p.keyboard.press('Escape'); ok(await p.locator('[aria-label="Details"]').count() === 0, 'Esc closes the pane');
// theme toggle persists
const before = await p.evaluate(() => document.documentElement.dataset.theme);
await p.locator('header button[aria-label^="Switch to"]').click(); await p.reload(); await p.waitForSelector('nav[aria-label="Sections"]');
const after = await p.evaluate(() => document.documentElement.dataset.theme);
ok(before !== after && (await p.evaluate(() => localStorage.getItem('cf-theme'))) === after, `Theme toggle saved (${before} → ${after}) and restored after reload`);
// date picker: type dd/mm/yyyy and keyboard calendar
const input = p.locator('input[aria-label="As-of date (dd/mm/yyyy)"]');
await input.fill('15/03/2025'); await input.press('Enter'); await p.waitForTimeout(500);
ok((await p.locator('p:has-text("as of 15/03/2025")').count()) > 0 || (await p.getByText('15/03/2025').count()) > 0, 'Typing 15/03/2025 sets the as-of date');
await p.locator('button[aria-label="Open calendar for As-of date"]').click(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
ok(await input.inputValue() === '16/03/2025', `Calendar: ArrowRight + Enter picks 16/03/2025 (got ${await input.inputValue()})`);
// mobile bottom sheet: swipe down closes
const m = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
await m.goto(`${BASE}/#campaigns`); await m.waitForSelector('ul[aria-label="Campaigns"] [data-nav]', { timeout: 90000 });
await m.locator('ul[aria-label="Campaigns"] [data-nav]').first().click(); await m.waitForSelector('[role=dialog][aria-label="Details"]');
const h = await m.locator('[role=dialog][aria-label="Details"] > div').first().boundingBox();
await m.mouse.move(h!.x + h!.width / 2, h!.y + 20); await m.mouse.down(); await m.mouse.move(h!.x + h!.width / 2, h!.y + 220, { steps: 8 }); await m.mouse.up(); await m.waitForTimeout(300);
ok(await m.locator('[aria-label="Details"]').count() === 0, 'Swipe down on the handle closes the bottom sheet at 390px');
await b.close();
console.log(fails.length ? `\n${fails.length} interaction failures` : '\nAll interaction checks pass');
process.exit(fails.length ? 1 : 0);
