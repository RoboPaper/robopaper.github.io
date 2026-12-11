import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { connectedPage } from "./mock-github";
const root = "docs/qa/premium-glass";
const phase = process.env.ROBOPAPER_PREMIUM_PHASE ?? "after";
test("renders all workspace pages in both appearances", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await connectedPage(page);
  mkdirSync(root, { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const theme of ["light", "dark"]) {
    await page.addInitScript(
      (t) => localStorage.setItem("rp:theme", JSON.stringify(t)),
      theme,
    );
    for (const [route, name] of [
      ["/", "overview"],
      ["/#/library", "library"],
      ["/#/reader/demo-1", "reader"],
      ["/#/settings", "settings"],
    ]) {
      await page.goto(route);
      await expect(
        page.getByText("Private library connected", { exact: true }),
      ).toBeVisible();
      if (name === "overview")
        await expect(
          page.getByRole("heading", { name: /A little clarity/ }),
        ).toBeVisible();
      if (name === "library")
        await expect(
          page.getByRole("heading", { name: "Library", exact: true }),
        ).toBeVisible();
      if (name === "reader") {
        await expect(
          page.locator("embedpdf-viewer img[src]").first(),
        ).toBeVisible({ timeout: 45000 });
        await expect(page.locator(".pdf-loading")).toHaveCount(0, {
          timeout: 15000,
        });
        await page.screenshot({
          path: `${root}/${phase}-${info.project.name}-${theme}-reading.png`,
          animations: "disabled",
        });
        await page
          .getByRole("button", { name: "Toggle paper inspector", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Details", exact: true })
          .click();
        await expect(page.locator(".pdf-loading")).toHaveCount(0, {
          timeout: 15000,
        });
      }
      if (name === "settings")
        await expect(
          page.getByRole("heading", { name: "Settings", exact: true }),
        ).toBeVisible();
      await page.screenshot({
        path: `${root}/${phase}-${info.project.name}-${theme}-${name}.png`,
        animations: "disabled",
      });
    }
  }
  expect(errors).toEqual([]);
  writeFileSync(
    `${root}/${phase}-${info.project.name}-errors.json`,
    JSON.stringify(errors),
  );
});

test("resizes the menu with bounds, keyboard, pointer capture and remembered collapse", async ({
  page,
}, info) => {
  test.skip(phase === "before");
  await connectedPage(page);
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    (window as unknown as { widthWrites: string[] }).widthWrites = [];
    Storage.prototype.setItem = function (key, value) {
      if (key === "rp:library-width")
        (window as unknown as { widthWrites: string[] }).widthWrites.push(
          value,
        );
      return original.call(this, key, value);
    };
  });
  await page.goto("/");
  await expect(
    page.getByText("Private library connected", { exact: true }),
  ).toBeVisible();
  const handle = page.getByRole("separator", {
      name: "Resize library sidebar",
    }),
    panel = page.locator(".navigation-panel"),
    main = page.locator("[data-slot=sidebar-inset]");
  await expect(handle).toHaveAttribute("aria-valuemin", "190");
  await expect(handle).toHaveAttribute("aria-valuemax", "360");
  await expect(handle).toHaveAttribute("aria-valuenow", "248");
  // Expanded state must not render the icon rail beside the menu.
  await expect(page.locator(".icon-rail")).toHaveCount(0);
  const panelWidth = (await panel.boundingBox())!.width,
    oldMain = (await main.boundingBox())!.x;
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 96, box.y + 200, { steps: 16 });
  await expect(handle).toHaveAttribute("aria-valuenow", "344");
  expect(
    await page.evaluate(
      () => (window as unknown as { widthWrites: string[] }).widthWrites.length,
    ),
  ).toBe(0);
  expect((await panel.boundingBox())!.width).toBeGreaterThan(panelWidth + 90);
  expect((await main.boundingBox())!.x).toBeCloseTo(oldMain + 96, 0);
  expect(
    await page.evaluate(() => getComputedStyle(document.body).userSelect),
  ).toBe("none");
  await page.mouse.up();
  expect(
    await page.evaluate(
      () => (window as unknown as { widthWrites: string[] }).widthWrites.length,
    ),
  ).toBe(1);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-sidebar-resizing",
    "true",
  );
  await page.reload();
  await expect(handle).toHaveAttribute("aria-valuenow", "344");
  await handle.focus();
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "190");
  await handle.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "190");
  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "206");
  await handle.press("Shift+ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "254");
  await handle.press("End");
  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "360");
  await handle.dblclick();
  await expect(handle).toHaveAttribute("aria-valuenow", "248");
  const fresh = (await handle.boundingBox())!;
  await page.mouse.move(fresh.x + 6, fresh.y + 180);
  await page.mouse.down();
  await page.mouse.move(fresh.x + 56, fresh.y + 180);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-sidebar-resizing",
    "true",
  );
  await page.mouse.up();
  const saved = await handle.getAttribute("aria-valuenow");
  await page
    .getByRole("button", { name: "Collapse navigation", exact: true })
    .click();
  await expect(handle).toBeHidden();
  await expect(page.locator(".icon-rail")).toBeVisible();
  await expect(page.locator(".navigation-panel")).toHaveCount(0);
  await expect
    .poll(async () => (await main.boundingBox())!.x)
    .toBeLessThan(oldMain);
  // The rail and the content panel meet exactly; no stray navigation column.
  const railBox = (await page.locator(".icon-rail").boundingBox())!;
  expect(railBox.x).toBe(0);
  expect(railBox.width).toBeGreaterThanOrEqual(55);
  expect((await main.boundingBox())!.x).toBeCloseTo(56, 0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Expand navigation", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Expand navigation", exact: true })
    .click();
  await expect(handle).toHaveAttribute("aria-valuenow", saved!);
  await page.screenshot({
    path: `${root}/after-${info.project.name}-resized.png`,
    animations: "disabled",
  });
});

test("keeps cards, table, folders, search, facets, sort and batch selection on one data model", async ({
  page,
}) => {
  test.skip(phase === "before");
  await connectedPage(page);
  await page.goto("/#/library");
  await expect(
    page.getByRole("tab", { name: "Cards", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".paper-card")).toHaveCount(8);
  await page
    .getByRole("combobox", { name: "Sort papers", exact: true })
    .click();
  await page.getByRole("option", { name: "Title A–Z", exact: true }).click();
  await expect(page.locator(".paper-card h3").first()).toHaveText(
    "Adapting Visuomotor Policies Across Robot Embodiments",
  );
  await page
    .getByRole("searchbox", { name: "Search library" })
    .fill("Fieldnotes");
  await expect(page.locator(".paper-card")).toHaveCount(1);
  await page.getByRole("tab", { name: "Table", exact: true }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  await page.getByRole("tab", { name: "Cards", exact: true }).click();
  await expect(page.locator(".paper-card")).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search library" }).fill("");
  await expect(page.locator(".paper-card")).toHaveCount(8);
  await page
    .getByRole("button", { name: "Status filter", exact: true })
    .click();
  await page.getByRole("option", { name: /Unread/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".paper-card")).toHaveCount(4);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator(".paper-card")).toHaveCount(8);
  await page.locator(".paper-card").first().getByRole("checkbox").check();
  await expect(page.getByText("1 selected", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Table", exact: true }).click();
  await expect(
    page.getByRole("table").locator("tbody tr").first().getByRole("checkbox"),
  ).toBeChecked();
  await page.getByRole("tab", { name: "Folders", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Expand all", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Cards", exact: true }).click();
  await expect(
    page.locator(".paper-card").first().getByRole("checkbox"),
  ).toBeChecked();
  await page.getByRole("button", { name: "Batch edit", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Clear selection", exact: true })
    .click();
  await expect(page.getByText("1 selected", { exact: true })).toHaveCount(0);
});

test("fits seven window widths and retains the mobile collection drawer", async ({
  page,
}, info) => {
  test.skip(phase === "before");
  test.setTimeout(120000);
  await connectedPage(page);
  const results = [];
  for (const width of [1920, 1600, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ["/#/library", "/", "/#/settings"]) {
      await page.goto(route);
      await expect(
        page.getByRole("link", { name: "GitHub connected", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (route.includes("library")) {
        await expect(page.locator(".paper-card")).toHaveCount(8);
        const expected = width === 1920 ? 3 : width >= 1024 ? 2 : 1;
        const columns = await page
          .locator(".paper-grid")
          .evaluate(
            (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
          );
        // Container-query layout settles one frame after the viewport change.
        await expect
          .poll(
            () =>
              page
                .locator(".paper-grid")
                .evaluate(
                  (e) =>
                    getComputedStyle(e).gridTemplateColumns.split(" ").length,
                ),
            { timeout: 5000 },
          )
          .toBe(expected);
        results.push({ width, expected, columns });
      }
      await page.screenshot({
        path: `${root}/after-${info.project.name}-${width}-${route.includes("library") ? "library" : route.includes("settings") ? "settings" : "overview"}.png`,
        animations: "disabled",
      });
    }
  }
  await page
    .getByRole("button", { name: "Toggle Sidebar", exact: true })
    .click();
  const drawer = page.getByRole("dialog", { name: "Sidebar", exact: true });
  await expect(
    drawer.getByRole("complementary", { name: "Library explorer" }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("separator", { name: "Resize library sidebar" }),
  ).toBeHidden();
  await expect(drawer.getByText("Collections", { exact: true })).toBeVisible();
  await expect(drawer.getByText("Tags", { exact: true })).toBeVisible();
  await page.screenshot({
    path: `${root}/after-${info.project.name}-mobile-drawer.png`,
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  writeFileSync(
    `${root}/after-${info.project.name}-responsive.json`,
    JSON.stringify(results, null, 2),
  );
});

test("keeps saved appearance, corrupt-width fallback, reduced effects, focus and readable no-script HTML", async ({
  page,
  browser,
}, info) => {
  test.skip(phase === "before");
  await connectedPage(page);
  await page.addInitScript(() =>
    localStorage.setItem("rp:library-width", JSON.stringify("invalid")),
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("separator", { name: "Resize library sidebar" }),
  ).toHaveAttribute("aria-valuenow", "248");
  await expect(
    page.locator(
      ".space-grid,.space-pointer,.space-particles,[data-glass-tilt]",
    ),
  ).toHaveCount(0);
  await expect(
    page.getByText("Private library connected", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Search papers" }).getByRole("combobox"),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Toggle theme", exact: true }).click();
  await page.getByRole("menuitem", { name: "Dark", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
  await page.reload();
  await expect(page.locator(".app-background")).toHaveAttribute(
    "data-motion",
    "reduced",
  );
  await expect(page.locator("[data-slot=sidebar-inner]")).toHaveCSS(
    "backdrop-filter",
    "none",
  );
  const bare = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: info.project.use.baseURL as string,
    viewport: { width: 390, height: 844 },
  });
  try {
    const p = await bare.newPage();
    await p.goto("/");
    await expect(
      p.getByRole("heading", { name: "RoboPaper", exact: true }),
    ).toBeVisible();
    await expect(
      p.getByRole("link", { name: /Source and documentation/ }),
    ).toBeVisible();
  } finally {
    await bare.close();
  }
});

test("keeps width controls usable when local preference storage is unavailable", async ({
  page,
}) => {
  test.skip(phase === "before");
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Blocked for this test", "SecurityError");
      },
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  const handle = page.getByRole("separator", {
    name: "Resize library sidebar",
  });
  await expect(handle).toHaveAttribute("aria-valuenow", "248");
  await handle.focus();
  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "264");
});
