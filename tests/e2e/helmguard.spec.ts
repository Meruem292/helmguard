import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "small-phone-320", width: 320, height: 640 },
  { name: "iphone-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
  { name: "wide-1920", width: 1920, height: 1080 },
];

test.describe("Helmguard Editorial Landing, Auth Guard & Responsive UI", () => {
  test("Landing page renders Three.js CAD & topographic field, pinned horizontal exhibit, no unnecessary animation buttons or mock accounts, and navigates to /login", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.getByTestId("landing-cad-stage")).toBeVisible();
    await expect(page.getByTestId("landing-horizontal-section")).toBeVisible();

    // Ensure unnecessary buttons & fake demo previews are absent
    await expect(page.getByRole("button", { name: /Pause Motion/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Explore Horizontal Flow/i })).toHaveCount(0);
    await expect(page.getByText(/Skyline Tower BGC/i)).toHaveCount(0);

    await page.getByTestId("landing-launch-btn").click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /Sign in to your site/i })).toBeVisible();
  });

  test("Unauthenticated users visiting protected console routes are redirected cleanly to /login", async ({
    page,
  }) => {
    for (const protectedRoute of ["/dashboard", "/workers", "/emergencies", "/devices"]) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("Light/Dark theme toggle updates <meta name='color-scheme'> and persists across reloads", async ({
    page,
  }) => {
    await page.goto("/login");

    const toggle = page.getByRole("button", { name: /Switch to (dark|light) theme/i });
    await toggle.click();
    const afterFirst = await page.locator('meta[name="color-scheme"]').getAttribute("content");
    expect(afterFirst === "dark" || afterFirst === "light").toBeTruthy();

    await page.reload();
    const persisted = await page.locator('meta[name="color-scheme"]').getAttribute("content");
    expect(persisted).toBe(afterFirst);
  });

  for (const vp of VIEWPORTS) {
    test(`Zero horizontal overflow on landing and login at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/", "/login"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(2);
      }
    });
  }
});
