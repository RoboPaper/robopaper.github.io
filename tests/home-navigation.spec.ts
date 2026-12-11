import { test, expect } from "@playwright/test";
import { connectedPage, mockGitHub } from "./mock-github";
import { fixtureLibrary } from "./fixtures/library";
const shots = "docs/qa/premium-glass/navigation";
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("rp:overview-view",JSON.stringify("table")));});
test("captures previous original home baseline", async ({ page }) => {
  test.skip(!process.env.ROBOPAPER_HOME_BASELINE);
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Papers", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: `${shots}/before.png`, fullPage: true });
});

test("opens a real overview with six collections, useful links and arXiv add", async ({
  page,
}, info) => {
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /A little clarity/ }),
  ).toBeVisible();
  await expect(page.locator(".home-collection")).toHaveCount(6);
  await expect(
    page.getByRole("heading", { name: "Rising Scholars" }),
  ).toHaveCount(0);
  for (const [name, url] of [
    ["ChatGPT", "https://chatgpt.com/"],
    ["GitHub", "https://github.com/"],
    ["北航邮箱", "https://mail.buaa.edu.cn/"],
    ["AIHOT", "https://aihot.news/"],
  ])
    await expect(
      page
        .getByRole("link", { name: new RegExp(name) })
        .filter({ has: page.locator("h3") }),
    ).toHaveAttribute("href", url);
  await expect(page.locator(".app-background")).toHaveCSS(
    "background-image",
    /linear-atmosphere-light/,
  );
  await expect(page.locator(".app-background")).toHaveCSS(
    "background-size",
    "cover",
  );
  await page.screenshot({
    path: `${shots}/${info.project.name}-overview-dark.png`,
    fullPage: true,
  });
  await page
    .getByRole("heading", { name: "常用链接", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `${shots}/${info.project.name}-quick-links.png`,
  });
  await page.getByRole("button", { name: "Add paper", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Import arXiv", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Library", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
});
test("naturally sorts folders, nests papers and remembers disclosure state", async ({
  page,
}, info) => {
  await connectedPage(page);
  const source = structuredClone(fixtureLibrary);
  source.categories = [
    ...source.categories,
    { id: "n10", name: "10 Robotics", parent_id: null, order: 0 },
    { id: "n2", name: "2 Robotics", parent_id: null, order: 99 },
    { id: "a", name: "Alpha", parent_id: null, order: 80 },
  ];
  await mockGitHub(page, source);
  await page.goto("/");
  const tree = page.getByRole("tree", { name: "Paper collections" });
  await expect(
    tree.getByRole("treeitem", { name: "2 Robotics", exact: true }),
  ).toBeVisible();
  const roots = await tree
    .locator(":scope > li > [role=treeitem]")
    .allTextContents();
  expect(roots[0]).toContain("2 Robotics");
  expect(roots[1]).toContain("10 Robotics");
  expect(roots[2]).toContain("Alpha");
  const folder = tree.getByRole("treeitem", {
    name: "Vision-Language-Action",
    exact: true,
  });
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await folder
    .getByRole("button", { name: "Collapse Vision-Language-Action" })
    .click();
  await expect(folder).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(folder).toHaveAttribute("aria-expanded", "false");
  await folder
    .getByRole("button", { name: "Expand Vision-Language-Action" })
    .click();
  await expect(
    tree.getByRole("button", { name: /^Fieldnotes:/ }).first(),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: /^Fieldnotes:/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(
    page
      .getByRole("complementary", { name: "Library explorer" })
      .getByText("Papers", { exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: `${shots}/${info.project.name}-nested-reader.png`,
  });
});
test("keeps Inbox and tag facets alongside folders without duplicating loose papers", async ({
  page,
}, info) => {
  await connectedPage(page);
  const source = structuredClone(fixtureLibrary);
  source.papers[0].category_ids = [];
  await mockGitHub(page, source, { writable: true });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Organize Inbox", exact: true })
    .click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  await expect(page.getByRole("table")).toContainText(source.papers[0].title);
  await expect(
    page
      .getByRole("tree", { name: "Paper collections" })
      .locator('[data-paper-id="demo-1"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^All papers\b/ }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(8);
  const sidebar = page.getByRole("complementary", { name: "Library explorer" });
  await sidebar.getByRole("button", { name: /^Tactile\b/ }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(3);
  await page.screenshot({
    path: `${shots}/${info.project.name}-library-tags.png`,
    fullPage: true,
  });
  await sidebar.getByRole("button", { name: /^Inbox\b/ }).click();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  await page
    .getByRole("checkbox", { name: "Select page", exact: true })
    .check();
  await page.getByRole("button", { name: "Batch edit", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Batch edit", exact: true });
  await dialog
    .getByRole("combobox", { name: "Add collection", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Vision-Language-Action", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("table")).toContainText("No matching papers.");
  await expect(
    page
      .getByRole("tree", { name: "Paper collections" })
      .locator('[data-paper-id="demo-1"]'),
  ).toBeVisible();
  await expect(sidebar.getByRole("button", { name: /^Inbox\b/ })).toContainText(
    "0",
  );
});
test("keeps overview and sidebar usable in light, small and reduced-motion layouts", async ({
  page,
}, info) => {
  await connectedPage(page);
  await page.addInitScript(() =>
    localStorage.setItem("rp:theme", JSON.stringify("light")),
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.screenshot({
    path: `${shots}/${info.project.name}-overview-light.png`,
    fullPage: true,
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
      path: `${shots}/${info.project.name}-${width}.png`,
      fullPage: true,
    });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".app-background")
      .evaluate((el) => getComputedStyle(el, "::after").animationName),
  ).toBe("none");
});
