// Fails if any page scrolls horizontally: tabs × widths × themes, with a detail card open, and at 200% text size.
// Needs the app running (BASE_URL, default http://localhost:4173) against a database (npm run mock:api in CI).
// SHOTS=dir also saves screenshots at 390 and 1440 px (prefix SHOT_PREFIX, default "after").
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const WIDTHS = (process.env.WIDTHS ?? "360,390,768,1024,1440").split(",").map(Number);
const TABS = (process.env.TABS ?? 'overview,campaigns,decide,tasks,data').split(',');
const SHOTS = process.env.SHOTS; const PREFIX = process.env.SHOT_PREFIX ?? 'after';
const THEMES = (process.env.THEMES ?? 'light,dark').split(',') as ('light' | 'dark')[];
const fails: string[] = [];
const overflow = (p: Page) => p.evaluate(() => { const s = document.scrollingElement!; return { sw: s.scrollWidth, cw: s.clientWidth }; });
async function settle(p: Page) { await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(400); }
async function check(p: Page, label: string) {
  const { sw, cw } = await overflow(p);
  if (sw > cw) { fails.push(`${label}: scrollWidth ${sw} > clientWidth ${cw}`); console.log(`FAIL ${label} (${sw} > ${cw})`); }
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
for (const theme of THEMES) {
  const ctx = await browser.newContext({ colorScheme: theme, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(BASE); await settle(p);
  const load = p.getByText('Load the original dataset');
  if (await load.count()) { await load.click(); await p.waitForSelector('nav[aria-label="Sections"]', { timeout: 240000 }); }
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const tab of TABS) {
      await p.goto(`${BASE}/#${tab}`); await p.waitForSelector(process.env.WAIT_SEL ?? 'main#main section, main#main details, main#main [role=alert]', { timeout: 60000 }); await settle(p);
      await p.waitForFunction(() => !document.querySelector('main [role=status] .animate-spin'), null, { timeout: 60000 }).catch(() => {});
      await check(p, `${theme} ${w}px ${tab}`);
      if (SHOTS && (w === 390 || w === 1440)) await p.screenshot({ path: `${SHOTS}/${PREFIX}-${tab}-${theme}-${w}.png`, fullPage: true });
      if (tab === 'campaigns' && !process.env.NO_CARD) {                       // open a detail card (pane ≥ 1024, sheet below)
        const item = p.locator('main [data-nav]:visible').first();
        if (await item.count()) {
          await item.click(); await p.waitForSelector('[aria-label="Details"] dl', { timeout: 90000 }); await settle(p);
          await check(p, `${theme} ${w}px campaigns + card`);
          if (SHOTS && (w === 390 || w === 1440)) await p.screenshot({ path: `${SHOTS}/${PREFIX}-card-${theme}-${w}.png`, fullPage: w === 1440 });
          await p.keyboard.press('Escape'); await p.waitForTimeout(200);
          if (await p.locator('[aria-label="Details"]').count()) fails.push(`${theme} ${w}px: Esc did not close the card`);
        }
      }
      if (w >= 1024 && !process.env.NO_ZOOM) {                                  // 200% text size
        await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await p.waitForTimeout(300);
        await check(p, `${theme} ${w}px ${tab} @200% text`);
        await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
      }
    }
  }
  await ctx.close();
}
await browser.close();
console.log(fails.length ? `\n${fails.length} overflow failures` : `\nNo horizontal overflow: ${THEMES.length} themes × ${WIDTHS.length} widths × ${TABS.length} tabs (+ cards, + 200% text)`);
process.exit(fails.length ? 1 : 0);
