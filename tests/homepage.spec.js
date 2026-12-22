const { test, expect } = require("@playwright/test");

test.describe("homepage smoke test", () => {
  test("hero promise and both calls to action show", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("design & build");
    await expect(page.locator(".hero-ctas .btn")).toBeVisible();
    await expect(page.locator(".hero-ctas .ghost")).toBeVisible();
  });

  test("case study opens from its own link and closes with Escape", async ({ page }) => {
    await page.goto("/#case-fnb");
    await expect(page.locator("#drawer")).toHaveClass(/on/);
    await page.keyboard.press("Escape");
    await expect(page.locator("#drawer")).not.toHaveClass(/on/);
  });

  test("no horizontal scroll on phones", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("contact form posts to Formspree", async ({ page }) => {
    await page.goto("/");
    expect(await page.content()).toContain("formspree.io/f/mqewzllv");
  });
});

test.describe("project showcase", () => {
  test("scrolling moves from the hero into the projects and back", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.click(".hero-ctas .ghost");
    await expect(page.locator(".step.on h3")).toContainText("Selling a car");
    await page.click(".pill:nth-child(5)");
    await expect(page.locator(".step.on h3")).toContainText("Tax reporting", { timeout: 10000 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator("#show")).not.toHaveClass(/\bon\b/);
  });

  test("every link on the page goes somewhere", async ({ page }) => {
    await page.goto("/");
    const dead = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="#"]')]
        .map((a) => a.getAttribute("href"))
        .filter((h) => h.length > 1 && !h.startsWith("#case-") && !document.getElementById(h.slice(1))),
    );
    expect(dead).toEqual([]);
  });
});
