import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { connectedPage } from './mock-github';

const pages = [
  { name: 'overview', route: '/#/' },
  { name: 'library', route: '/#/library' },
  { name: 'reader', route: '/#/reader/demo-1' },
  { name: 'settings', route: '/#/settings' },
] as const;
const sizes = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '390', width: 390, height: 844 },
] as const;

async function shot(page: Page, name: string) {
  const session = await page.context().newCDPSession(page);
  const { data } = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  await mkdir('docs/qa/v2', { recursive: true });
  await writeFile(`docs/qa/v2/${name}.png`, Buffer.from(data, 'base64'));
  await session.detach();
}

async function prepare(page: Page, theme: 'dark' | 'light', route: string, width = 1440, height = 900) {
  await connectedPage(page);
  await page.addInitScript(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
  await page.setViewportSize({ width, height });
  await page.goto(route);
  await page.waitForTimeout(600);
}

async function readerReady(page: Page, context = true) {
  if (context) await expect(page.locator('.v1-context-panel')).toBeVisible();
  await expect(page.locator('.v1-pdf-panel')).toBeVisible();
  await expect.poll(() => page.locator('embedpdf-viewer').evaluate(element => element.shadowRoot?.querySelectorAll('img').length ?? 0)).toBeGreaterThan(0);
}

async function contrast(page: Page, foreground: string, background: string) {
  return page.evaluate(([fg, bg]) => {
    const parse = (value: string) => {
      let hex = value.trim().replace('#', '');
      if (/^[\da-f]{3}$/i.test(hex)) hex = hex.split('').map(char => char + char).join('');
      if (/^[\da-f]{6}$/i.test(hex)) return [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16));
      return (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    };
    const luminance = (value: string) => {
      const [r, g, b] = parse(value).map(channel => {
        const c = channel / 255;
        return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const a = luminance(fg), b = luminance(bg);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }, [foreground, background] as const);
}

for (const theme of ['dark', 'light'] as const) {
  for (const item of pages) {
    test(`v2 ${theme} ${item.name} 1440`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      await prepare(page, theme, item.route);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      if (item.name === 'reader') await readerReady(page);

      const surfaces = await page.evaluate((name) => {
        const read = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const style = getComputedStyle(element);
          return { background: style.backgroundColor, filter: style.backdropFilter, color: style.color };
        };
        return {
          panel: read(name === 'reader' ? '.v1-context-panel' : name === 'library' ? '.v1-library-panel' : name === 'settings' ? '[data-page="settings"]' : '.v1-card'),
          pdf: read('.v1-pdf-panel'),
          sidebar: read('.v1-sidebar'),
          body: read('body'),
        };
      }, item.name);
      expect(surfaces.panel?.filter).toBe('none');
      if (item.name === 'reader') expect(surfaces.pdf?.filter).toBe('none');
      expect(surfaces.sidebar?.filter).toContain('blur');
      expect(surfaces.body?.background).toBe(theme === 'dark' ? 'rgb(13, 21, 32)' : 'rgb(243, 246, 249)');

      const colors = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        return {
          foreground: root.getPropertyValue('--foreground').trim(),
          secondary: root.getPropertyValue('--foreground-secondary').trim(),
          muted: root.getPropertyValue('--foreground-muted').trim(),
          surface: root.getPropertyValue('--surface').trim(),
          accent: root.getPropertyValue('--accent').trim(),
          accentForeground: root.getPropertyValue('--primary-foreground').trim(),
          success: root.getPropertyValue('--success').trim(),
          warning: root.getPropertyValue('--warning').trim(),
          danger: root.getPropertyValue('--danger').trim(),
        };
      });
      expect(await contrast(page, colors.foreground, colors.surface)).toBeGreaterThanOrEqual(7);
      expect(await contrast(page, colors.secondary, colors.surface)).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(page, colors.muted, colors.surface)).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(page, colors.accentForeground, colors.accent)).toBeGreaterThanOrEqual(4.5);
      for (const status of [colors.success, colors.warning, colors.danger]) {
        expect(await contrast(page, status, colors.surface)).toBeGreaterThanOrEqual(4.5);
      }

      if (item.name === 'reader') {
        const filter = await page.locator('embedpdf-viewer div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]').first().evaluate(element => getComputedStyle(element).filter);
        expect(filter).toBe('none');
        await expect(page.locator('.reader-tab-active')).toBeVisible();
      }
      if (item.name === 'settings') await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
      if (item.name === 'library') await expect(page.getByRole('columnheader', { name: 'Paper' })).toBeVisible();

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
      await shot(page, `after-${theme}-${item.name}-1440`);
      expect(errors, errors.join('\n')).toEqual([]);
    });
  }

  test(`v2 ${theme} paper details 1440`, async ({ page }) => {
    test.setTimeout(90_000);
    await prepare(page, theme, '/#/reader/demo-1');
    await readerReady(page);
    await page.getByRole('button', { name: 'Open full paper details' }).click();
    const details = page.getByRole('dialog', { name: 'Paper details' });
    await expect(details).toBeVisible();
    await expect(details).toHaveCSS('backdrop-filter', 'none');
    await page.waitForTimeout(250);
    await shot(page, `after-${theme}-details-1440`);
  });

  test(`v2 ${theme} add paper dialog 1440`, async ({ page }) => {
    test.setTimeout(90_000);
    await prepare(page, theme, '/#/');
    await page.getByRole('button', { name: 'Add paper', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add paper' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('backdrop-filter', /blur/);
    await page.waitForTimeout(250);
    await shot(page, `after-${theme}-dialog-1440`);
  });

  test(`v2 ${theme} theme dropdown 1440`, async ({ page }) => {
    test.setTimeout(90_000);
    await prepare(page, theme, '/#/');
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS('backdrop-filter', /blur/);
    await page.waitForTimeout(250);
    await shot(page, `after-${theme}-dropdown-1440`);
  });

  for (const size of sizes) {
    for (const item of pages) {
      test(`v2 ${theme} ${item.name} ${size.name}`, async ({ page }) => {
        test.setTimeout(90_000);
        await prepare(page, theme, item.route, size.width, size.height);
        if (item.name === 'reader') await readerReady(page, size.width > 760);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${item.name} horizontal overflow`).toBe(size.width);
        if (item.name === 'overview' && size.width >= 1440) {
          expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(size.height);
        }
        if (size.width === 390) {
          await expect(page.locator('.v1-mobile-bar')).toBeVisible();
          await expect(page.locator('.v1-sidebar')).toBeHidden();
        }
        await shot(page, `after-${theme}-${item.name}-${size.name}`);
      });
    }
  }
}

test('v2 theme persists and does not reset manual PDF page colours', async ({ page }) => {
  await connectedPage(page);
  await page.addInitScript(() => localStorage.setItem('rp:pdf-theme', JSON.stringify('night')));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/reader/demo-1');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.waitForTimeout(200);
  await page.getByRole('menuitem', { name: themeName('light') }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pdf-shell')).toHaveClass(/pdf-night/);
  await expect.poll(() => page.locator('embedpdf-viewer div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]').first().evaluate(element => getComputedStyle(element).filter)).toContain('invert');
});


async function overviewCards(page: Page) {
  return page.locator('.v1-overview-grid .v1-card').evaluateAll(nodes => nodes.map(card => {
    const box = card.getBoundingClientRect();
    const style = getComputedStyle(card);
    return { label: card.getAttribute('aria-label'), x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height), bottom: Math.round(box.bottom), background: style.backgroundColor, color: style.color, filter: style.backdropFilter };
  }));
}

test('v3 light mode survives initial load, stale classes, toggle, reload and route changes', async ({ page }) => {
  await connectedPage(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('v3-light-seeded')) return;
    sessionStorage.setItem('v3-light-seeded', 'true');
    localStorage.setItem('rp:theme', JSON.stringify('light'));
    document.documentElement.classList.add('dark');
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveClass(/(^|\s)light(\s|$)/);
  await expect(page.locator('html')).not.toHaveClass(/(^|\s)dark(\s|$)/);

  const lightCards = await overviewCards(page);
  expect(lightCards).toHaveLength(5);
  for (const card of lightCards) {
    expect(card.background, `${card.label} should be a solid light surface`).toBe('rgb(255, 255, 255)');
    expect(card.color, `${card.label} should keep dark ink`).toBe('rgb(38, 53, 71)');
    expect(card.filter).toBe('none');
  }

  // A stale .dark class must never override an explicit data-theme="light".
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.v1-continue')!).backgroundColor)).toBe('rgb(255, 255, 255)');
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const card of await overviewCards(page)) {
    expect(card.background).toBe('rgb(21, 31, 44)');
    expect(card.color).toBe('rgb(232, 238, 245)');
  }

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.waitForTimeout(200);
  await page.getByRole('menuitem', { name: 'Light', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(async () => (await overviewCards(page))[0].background).toBe('rgb(255, 255, 255)');
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  for (const card of await overviewCards(page)) expect(card.background).toBe('rgb(255, 255, 255)');
});

test('v3 overview is a 7:5 bento on desktop and follows the requested phone order', async ({ page }) => {
  await prepare(page, 'light', '/#/', 1440, 900);
  const desktop = await overviewCards(page);
  expect(desktop).toHaveLength(5);
  const byLabel = (label: string) => desktop.find(card => card.label === label)!;
  expect(byLabel('Now reading').width / byLabel('Reading rhythm').width).toBeGreaterThan(1.35);
  expect(byLabel('Now reading').width).toBe(byLabel('Recently added').width);
  expect(Math.abs(byLabel('Now reading').y - byLabel('Reading rhythm').y)).toBeLessThanOrEqual(1);
  expect(Math.abs(byLabel('Recently added').bottom - byLabel('Inbox and research links').bottom)).toBeLessThanOrEqual(2);
  expect(byLabel('Recently added').height).toBeGreaterThan(byLabel('Research collections').height + byLabel('Inbox and research links').height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await page.waitForTimeout(500);
  const phone = (await overviewCards(page)).sort((a, b) => a.y - b.y);
  expect(phone.map(card => card.label)).toEqual(['Now reading', 'Recently added', 'Reading rhythm', 'Research collections', 'Inbox and research links']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (let index = 1; index < phone.length; index++) expect(phone[index].y).toBeGreaterThan(phone[index - 1].y);
  for (const card of phone) expect(card.background).toBe('rgb(255, 255, 255)');
  const overflow = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.v1-overview-grid .v1-card *')].filter(element => element.scrollHeight > element.clientHeight + 2 || element.scrollWidth > element.clientWidth + 2).map(element => ({ tag: element.tagName, cls: String(element.className).slice(0, 40), text: element.textContent?.trim().slice(0, 30), sh: element.scrollHeight, ch: element.clientHeight, sw: element.scrollWidth, cw: element.clientWidth })));
  expect(overflow).toEqual([]);
});


test('v3 overview keeps resume, recent, collections, inbox and link actions', async ({ page }) => {
  await prepare(page, 'light', '/#/', 1440, 900);
  await page.getByRole('button', { name: /Resume reading/ }).click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await page.goto('/#/');
  await page.locator('.v1-recent-row').first().click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await page.goto('/#/');
  await page.getByRole('link', { name: /View all/ }).click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
  await page.goto('/#/');
  await page.locator('.v1-collections-card').getByRole('button', { name: /Dexterous Manipulation/ }).click();
  await expect(page).toHaveURL(/#\/library$/);
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Organize Inbox', exact: true }).click();
  await expect(page).toHaveURL(/#\/library$/);
  await page.goto('/#/');
  await expect(page.locator('.v1-footer-strip').getByRole('link', { name: 'ChatGPT' })).toHaveAttribute('href', 'https://chatgpt.com/');
  await expect(page.locator('.v1-footer-strip').getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/');
  await expect(page.locator('.v1-footer-strip').getByRole('link', { name: '北航邮箱' })).toHaveAttribute('href', 'https://mail.buaa.edu.cn/');
  await expect(page.locator('.v1-footer-strip').getByRole('link', { name: 'AIHOT' })).toHaveAttribute('href', 'https://aihot.news/');
});

test('v3 every overview card follows light and dark at wide and phone sizes', async ({ page }) => {
  await connectedPage(page);
  await page.goto('/#/');
  for (const theme of ['light', 'dark'] as const) {
    for (const [width, height] of [[1920, 1080], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
      await page.goto('/#/');
      await page.reload();
      await page.waitForTimeout(350);
      const cards = await overviewCards(page);
      expect(cards, `${theme} ${width}`).toHaveLength(5);
      for (const card of cards) {
        expect(card.background).toBe(theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 31, 44)');
        expect(card.color).toBe(theme === 'light' ? 'rgb(38, 53, 71)' : 'rgb(232, 238, 245)');
        expect(card.filter).toBe('none');
      }
      const nestedFilters = await page.evaluate(() => [...document.querySelectorAll('.v1-overview-grid .v1-card *')].map(element => getComputedStyle(element).backdropFilter).filter(value => value !== 'none'));
      expect(nestedFilters, `${theme} ${width} nested blur`).toEqual([]);
    }
  }
});

function themeName(name: 'light' | 'dark') {
  return name === 'light' ? 'Light' : 'Dark';
}
