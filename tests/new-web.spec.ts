import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { makePdf } from "./fixtures/library";
const screens = "docs/new-web/screenshots";
async function addPaper(page: Page, title: string, pdf = true) {
  await page
    .getByRole("button", { name: "Add paper", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog
    .getByLabel("Authors, separated by commas")
    .fill("Local Test Author");
  await dialog.getByLabel("Year", { exact: true }).fill("2026");
  await dialog.getByLabel("VLA", { exact: true }).check();
  if (pdf)
    await dialog.getByLabel("PDF file", { exact: true }).setInputFiles({
      name: title + ".pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(makePdf(title, 6)),
    });
  await dialog.getByRole("button", { name: "Save paper", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
async function localState(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const req = indexedDB.open("robopaper-new-web");
        req.onsuccess = () => {
          const database = req.result;
          const get = database
            .transaction("workspaces")
            .objectStore("workspaces")
            .get("local");
          get.onsuccess = () => {
            resolve(get.result.value);
            database.close();
          };
          get.onerror = () => reject(get.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
}
test("workspace shell, public profiles, themes and responsive layout", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/new-web/");
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  await expect(page.locator(".nw-scholar")).toHaveCount(5);
  const materials = await page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>("*")];
    const sidebar = document.querySelector<HTMLElement>(".nw-sidebar")!;
    return {
      blur: [...new Set(all.map((el) => getComputedStyle(el).backdropFilter).filter((value) => value && value !== "none"))],
      images: [...new Set(all.map((el) => getComputedStyle(el).backgroundImage).filter((value) => value && value !== "none"))],
      sidebar: { height: Math.round(sidebar.getBoundingClientRect().height), width: Math.round(sidebar.getBoundingClientRect().width), radius: getComputedStyle(sidebar).borderRadius },
      scheme: getComputedStyle(document.documentElement).colorScheme,
    };
  });
  expect(materials.blur).toEqual([]);
  expect(materials.images).toEqual([]);
  expect(materials.sidebar).toEqual({ height: 1000, width: 224, radius: "0px" });
  expect(materials.scheme).toBe("dark");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-overview-dark.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.locator("meta[name='color-scheme']").getAttribute("content")).toBe("light");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
  await expect(page.locator(".nw-continue .primary")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-overview-light.png`,
    fullPage: true,
  });
  for (const width of [1920, 1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      animations: "disabled",
      path: `${screens}/${info.project.name}-${width}.png`,
    });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".nw-scholar").first().scrollIntoViewIfNeeded();
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-scholars.png`,
  });
  await page.locator(".nw-scholar").first().click();
  await expect(
    page.getByRole("button", { name: "Favorite researcher", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Favorite researcher", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Favorited", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Favorited", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-profile.png`,
  });
  expect(errors).toEqual([]);
});
test("local papers, PDF progress, navigation, unconfigured AI and isolated preferences", async ({
  page,
}, info) => {
  await page.goto("/new-web/");
  await page.evaluate(() =>
    localStorage.setItem("rp:test-original", "preserved"),
  );
  await addPaper(page, "Workspace PDF A");
  await addPaper(page, "Workspace PDF B");
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "cards", exact: true }).click();
  await expect(page.locator(".nw-paper-list")).toHaveClass(/cards/);
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-library.png`,
  });
  await page.getByRole("button", { name: "compact", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Workspace PDF A Local Test Author",
      exact: true,
    })
    .click();
  await expect(
    page.locator("embedpdf-viewer img[src]").first(),
  ).toBeVisible({ timeout: 45000 });
  await expect(page.locator(".nw-pdf-loading")).toHaveCount(0);
  await page.locator(".nw-reading-stage").hover();
  await page.mouse.wheel(0, 1200);
  await expect
    .poll(async () => {
      const w = await localState(page);
      return (w.papers as { title: string; progress: { page: number } }[]).find(
        (p) => p.title === "Workspace PDF A",
      )!.progress.page;
    })
    .toBeGreaterThan(1);
  await page
    .getByRole("button", { name: "Focus reading", exact: true })
    .click();
  await expect(page.locator(".nw-reader")).toHaveClass(/focused/);
  await expect(
    page.getByRole("button", { name: /Workspace PDF B/ }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Focus reading", exact: true })
    .click();
  await page.getByRole("button", { name: "assistant", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ask assistant", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "No AI provider configured. Your paper stays on this device.",
    ),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (await page.getByRole("button", { name: "Dismiss", exact: true }).count())
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-reader.png`,
  });
  await page
    .getByRole("button", { name: /Workspace PDF B/ })
    .first()
    .click();
  await expect(page.locator(".nw-reader-title")).toContainText(
    "Workspace PDF B",
  );
  await page
    .getByRole("button", { name: /Workspace PDF A/ })
    .first()
    .click();
  await expect
    .poll(async () => {
      const w = await localState(page);
      return (w.papers as { title: string; progress: { page: number } }[]).find(
        (p) => p.title === "Workspace PDF A",
      )!.progress.page;
    })
    .toBeGreaterThan(1);
  await page.reload();
  await expect(page.locator(".nw-reader-title")).toContainText(
    "Workspace PDF A",
  );
  await expect
    .poll(async () => {
      const w = await localState(page);
      return (w.papers as { title: string; progress: { page: number } }[]).find(
        (p) => p.title === "Workspace PDF A",
      )!.progress.page;
    })
    .toBeGreaterThan(1);
  expect(
    await page.evaluate(() => localStorage.getItem("rp:test-original")),
  ).toBe("preserved");
  await expect(
    page.getByRole("button", { name: /Save note|Bookmark|Highlight/ }),
  ).toHaveCount(0);
});
test("backup validation and encrypted restore", async ({ page }, info) => {
  await page.goto("/new-web/");
  await addPaper(page, "Backup metadata", false);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-settings.png`,
  });
  await page.getByLabel("Backup passphrase").fill("a secure test passphrase");
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export encrypted ZIP", exact: true })
    .click();
  const file = await event;
  const path = await file.path();
  expect(path).toBeTruthy();
  await page.getByLabel("Workspace backup file").setInputFiles(path!);
  await page
    .getByRole("button", { name: "Validate & preview restore" })
    .click();
  await expect(page.getByRole("dialog")).toContainText("1 papers");
  await page
    .getByRole("button", { name: "Replace workspace", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Workspace backup file").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schemaVersion":99}'),
  });
  await page
    .getByRole("button", { name: "Validate & preview restore" })
    .click();
  await expect(page.getByRole("alert")).toContainText("Unsupported");
  expect((await localState(page)).papers).toHaveLength(1);
});
test("verified graph, author mode and usable 3D or fallback", async ({
  page,
}, info) => {
  await page.goto("/new-web/#/graph");
  await expect(page.getByText(/verified citations/)).toBeVisible();
  await page.locator(".nw-graph-access button").first().click();
  await expect(page.locator(".nw-graph-detail")).toBeVisible();
  await page.getByRole("button", { name: "Focus node", exact: true }).click();
  await page.getByRole("button", { name: "Author Graph", exact: true }).click();
  await expect(page.getByText(/verified collaborations/)).toBeVisible();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect
    .poll(() => page.locator(".nw-webgl canvas,.nw-svg-graph").count())
    .toBe(1);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    animations: "disabled",
    path: `${screens}/${info.project.name}-graph.png`,
  });
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await page.getByLabel("Search graph", { exact: true }).fill("no-such-author");
  await expect(
    page.getByRole("heading", { name: "No verified connections yet" }),
  ).toBeVisible();
});

test("library batch actions, collection and tag filters", async ({ page }) => {
  await page.goto("/new-web/");
  await addPaper(page, "Batch A", false);
  await addPaper(page, "Batch B", false);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "table", exact: true }).click();
  await page.getByLabel("Select all visible papers").check();
  await page
    .getByLabel("Set selected reading status")
    .selectOption("completed");
  await page
    .getByLabel("Move selected to collection")
    .selectOption({ label: "Memory" });
  await page.getByLabel("Library collection").selectOption({ label: "Memory" });
  await expect(page.locator(".nw-paper-row")).toHaveCount(2);
  await expect(page.locator(".nw-paper-row .nw-status").first()).toHaveText(
    "completed",
  );
  await page
    .locator(".nw-paper-row")
    .first()
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Tags, separated by commas")
    .fill("Embodied");
  await page
    .getByRole("dialog")
    .getByLabel("Importance", { exact: true })
    .selectOption("5");
  await page.getByRole("button", { name: "Save paper", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Minimum importance").selectOption("5");
  await page.getByLabel("Filter tag").selectOption({ label: "Embodied" });
  await expect(page.locator(".nw-paper-row")).toHaveCount(1);
  await page.getByLabel("Minimum importance").selectOption("");
  await page.getByLabel("Filter tag").selectOption("");
  await page
    .getByRole("button", { name: "Delete selected", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete 2 papers", exact: true })
    .click();
  await expect(page.locator(".nw-paper-row")).toHaveCount(0);
  expect((await localState(page)).papers).toHaveLength(0);
});
test("deduplicated PDF cache cleanup preserves metadata", async ({ page }) => {
  await page.goto("/new-web/");
  await addPaper(page, "Same bytes");
  await addPaper(page, "Second metadata", false);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page
    .locator(".nw-paper-row")
    .filter({ hasText: "Second metadata" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("PDF file", { exact: true })
    .setInputFiles({
      name: "copy.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(makePdf("Same bytes", 6)),
    });
  await page.getByRole("button", { name: "Save paper", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const w = await localState(page);
  const papers = w.papers as { attachment: { hash: string } }[];
  expect(papers[0].attachment.hash).toBe(papers[1].attachment.hash);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator(".nw-storage-grid>span").first()).toContainText(
    "1 cached PDFs",
  );
  await page
    .getByRole("button", { name: "Clean unused PDFs", exact: true })
    .click();
  await expect(page.locator(".nw-storage-grid>span").first()).toContainText(
    "1 cached PDFs",
  );
  await page
    .getByRole("button", { name: "Clear PDF cache", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove cached PDFs", exact: true })
    .click();
  await expect(page.locator(".nw-storage-grid>span").first()).toContainText(
    "0 cached PDFs",
  );
  expect((await localState(page)).papers).toHaveLength(2);
});
