import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { connectedPage } from "./mock-github";
import { fixtureLibrary } from "./fixtures/library";
import { bibtex } from "../src/services/model";
const root = "docs/qa/unified-liquid-glass";
const phase = process.env.ROBOPAPER_VISUAL_PHASE ?? "after";
test("captures real workspace pages and measures a deterministic interaction trace", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await connectedPage(page);
  await page.addInitScript(() => {
    localStorage.setItem("rp:theme", JSON.stringify("dark"));
    (window as unknown as { __layoutShifts: number[] }).__layoutShifts = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (
            !(e as PerformanceEntry & { hadRecentInput: boolean })
              .hadRecentInput
          )
            (
              window as unknown as { __layoutShifts: number[] }
            ).__layoutShifts.push(
              (e as PerformanceEntry & { value: number }).value,
            );
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      /* Engine support varies. */
    }
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  mkdirSync(root, { recursive: true });
  for (const [route, name] of [
    ["/", "overview"],
    ["/#/library", "library"],
    ["/#/reader/demo-1", "reader"],
    ["/#/settings", "settings"],
  ]) {
    await page.goto(route);
    if (name === "overview")
      await expect(
        page.getByRole("heading", { name: /A little clarity/ }),
      ).toBeVisible();
    if (name === "library")
      await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
    if (name === "reader") {
      await expect(
        page.locator("embedpdf-viewer img[src]").first(),
      ).toBeVisible({ timeout: 45000 });
      await expect(page.locator(".pdf-loading")).toHaveCount(0, {
        timeout: 15000,
      });
      if (
        (await page
          .getByRole("button", { name: "Toggle paper inspector", exact: true })
          .getAttribute("aria-pressed")) !== "true"
      )
        await page
          .getByRole("button", { name: "Toggle paper inspector", exact: true })
          .click();
      await page.getByRole("button", { name: "Details", exact: true }).click();
    }
    if (name === "settings")
      await expect(
        page.getByRole("heading", { name: "Settings", exact: true }),
      ).toBeVisible();
    await page.screenshot({
      path: `${root}/${phase}-${info.project.name}-${name}.png`,
      animations: "disabled",
      timeout: 20000,
    });
  }
  await page.goto("/#/library");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
  const durations: number[] = [];
  for (const value of ["robot", "tactile", ""]) {
    const start = performance.now();
    await page.getByRole("searchbox", { name: "Search library" }).fill(value);
    await expect(
      page.getByRole("searchbox", { name: "Search library" }),
    ).toHaveValue(value);
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    durations.push(performance.now() - start);
  }
  const frames = await page.evaluate(async () => {
    const values: number[] = [];
    let previous = performance.now();
    await new Promise<void>((done) => {
      const frame = (t: number) => {
        values.push(t - previous);
        previous = t;
        if (values.length < 120) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
    values.shift();
    values.sort((a, b) => a - b);
    return {
      medianMs: values[Math.floor(values.length * 0.5)],
      p95Ms: values[Math.floor(values.length * 0.95)],
      over32ms: values.filter((x) => x > 32).length,
    };
  });
  const metrics = await page.evaluate(() => ({
    layoutShift: (
      (window as unknown as { __layoutShifts: number[] }).__layoutShifts ?? []
    ).reduce((a, b) => a + b, 0),
    resources: performance.getEntriesByType("resource").map((e) => ({
      name: e.name,
      bytes: (e as PerformanceResourceTiming).transferSize,
    })),
    html: document.documentElement.scrollWidth <= innerWidth,
  }));
  expect(errors).toEqual([]);
  expect(metrics.html).toBe(true);
  writeFileSync(
    `${root}/${phase}-${info.project.name}-metrics.json`,
    JSON.stringify(
      {
        phase,
        browser: info.project.name,
        scenario:
          "Synthetic isolated GitHub fixture, 8 papers; local laboratory measurements, not field INP",
        interactionRoundTripsMs: durations,
        frames,
        ...metrics,
        errors,
      },
      null,
      2,
    ),
  );
});

test("keeps a single decorative scene and pauses it for reading and hidden documents", async ({
  page,
}) => {
  test.skip(phase === "before");
  await connectedPage(page);
  const writes: string[] = [];
  page.on("request", (r) => {
    if (
      r.url().includes("api.github.com") &&
      !["GET", "OPTIONS"].includes(r.method())
    )
      writes.push(r.method());
  });
  const assets: string[] = [];
  page.on("request", (r) => assets.push(r.url()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  const scene = page.locator(".app-background");
  await expect(scene).toHaveCount(1);
  expect(assets.some((x) => /three\.module|embedpdf.*\.wasm/.test(x))).toBe(
    false,
  );
  expect(assets.some((x) => /\/Library-.*\.js/.test(x))).toBe(false);
  await page.evaluate(() => {
    (window as unknown as { scene: Element | null }).scene =
      document.querySelector(".app-background");
  });
  const card = page.locator(".home-continue");
  if ((await scene.getAttribute("data-motion")) === "full") {
    await card.hover({ position: { x: 50, y: 40 } });
    await expect
      .poll(() =>
        card.evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue("--tilt-y"),
        ),
      )
      .not.toBe("");
    const tilt = await card.evaluate((el) =>
      parseFloat((el as HTMLElement).style.getPropertyValue("--tilt-y")),
    );
    expect(Math.abs(tilt)).toBeLessThanOrEqual(1.5);
  }
  expect(writes).toEqual([]);
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
  expect(assets.some((x) => /\/Library-.*\.js/.test(x))).toBe(true);
  await page.goto("/#/reader/demo-1");
  await expect(scene).toHaveAttribute("data-motion", "reading");
  await expect(scene.locator(".space-orb").first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { scene: Element | null }).scene ===
        document.querySelector(".app-background"),
    ),
  ).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene).toHaveAttribute("data-motion", "hidden");
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene).toHaveAttribute("data-motion", "reading");
});
test("degrades visual effects while retaining keyboard search, content and mobile layout", async ({
  page,
  browser,
}, info) => {
  test.skip(phase === "before");
  await connectedPage(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".app-background")).toHaveAttribute(
    "data-motion",
    "reduced",
  );
  await expect(page.locator(".space-pointer")).toBeHidden();
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Private library connected", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Search papers" }).getByRole("combobox"),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Toggle theme", exact: true }).click();
  await page.getByRole("menuitem", { name: "Light", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.screenshot({
    path: `${root}/after-${info.project.name}-light-reduced.png`,
  });
  for (const width of [1920, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("heading", { name: /A little clarity/ }),
    ).toBeVisible();
    await page.screenshot({
      path: `${root}/after-${info.project.name}-${width}.png`,
    });
  }
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: info.project.use.baseURL as string,
    viewport: { width: 390, height: 844 },
  });
  try {
    const bare = await context.newPage();
    await bare.goto("/");
    await expect(
      bare.getByRole("heading", { name: "RoboPaper", exact: true }),
    ).toBeVisible();
    await expect(
      bare.getByRole("link", { name: /Source and documentation/ }),
    ).toHaveAttribute(
      "href",
      "https://github.com/RoboPaper/robopaper.github.io",
    );
  } finally {
    await context.close();
  }
});

test("uses a lightweight tier for constrained devices without hiding paper content", async ({
  page,
}) => {
  test.skip(phase === "before");
  await connectedPage(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 2,
    }),
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute(
    "data-visual-quality",
    "lite",
  );
  await expect(page.locator(".app-background")).toHaveAttribute(
    "data-motion",
    "lite",
  );
  await expect(page.locator(".space-pointer")).toBeHidden();
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  await page.goto("/#/reader/demo-1");
  await expect(page.locator("embedpdf-viewer img[src]").first()).toBeVisible({
    timeout: 45000,
  });
  await expect(page.locator(".reader-global-tools")).toHaveAttribute(
    "data-refraction",
    "css",
  );
  await expect(page.locator(".reader-global-tools .glass-optics")).toHaveCSS(
    "backdrop-filter",
    "none",
  );
});

test("preserves history, full metadata, resource links, BibTeX and PDF download", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    phase === "before" || browserName !== "chromium",
    "Actual clipboard permissions are verified in Chromium",
  );
  const library = structuredClone(fixtureLibrary);
  library.papers[0].links.paper =
    "https://github.com/RoboPaper/robopaper.github.io";
  await connectedPage(page, library);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(
    page.getByText("Private library connected", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Library", exact: true }),
  ).toBeVisible();
  await page.goto("/#/reader/demo-1");
  await expect(page.locator("embedpdf-viewer img[src]").first()).toBeVisible({
    timeout: 45000,
  });
  await page
    .getByRole("button", { name: "Toggle paper inspector", exact: true })
    .click();
  await page.getByRole("button", { name: "Details", exact: true }).click();
  const details = page.getByRole("dialog", { name: "Paper details" });
  await expect(
    details.getByRole("heading", {
      name: library.papers[0].title,
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    details.getByText(library.papers[0].authors.join(", "), { exact: true }),
  ).toBeVisible();
  await expect(
    details.getByRole("link", { name: "Paper page", exact: true }),
  ).toHaveAttribute("href", library.papers[0].links.paper);
  await expect(
    details.getByRole("link", { name: "Paper page", exact: true }),
  ).toHaveAttribute("target", "_blank");
  await details.getByRole("button", { name: "Abstract", exact: true }).click();
  await expect(
    details.getByText(library.papers[0].abstract, { exact: true }),
  ).toBeVisible();
  await details
    .getByRole("button", { name: "Copy BibTeX", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(bibtex(library.papers[0]));
  const downloading = page.waitForEvent("download");
  await details
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  const pdf = await downloading;
  // Chromium normalizes the colon in a suggested file name.
  expect(pdf.suggestedFilename()).toBe(library.papers[0].title.replaceAll(":", "_") + ".pdf");
  expect(await pdf.failure()).toBeNull();
});
