import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "small-phone-320", width: 320, height: 640 },
  { name: "iphone-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
  { name: "wide-1920", width: 1920, height: 1080 },
];

test.describe("Helmguard Site Isolation, Safety Workflows & Responsive UI", () => {
  test("Landing page renders interactive 3D scroll character, updates chapters on scroll, supports Pause/Play motion, and has no overflow", async ({
    page,
  }) => {
    for (const size of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/");
      await expect(page.getByTestId("landing-3d-stage")).toBeVisible();
      await expect(page.getByText("Smart Helmet Ready")).toBeVisible();

      // Verify Pause / Play motion accessibility control
      const motionBtn = page.getByTestId("toggle-3d-motion");
      await expect(motionBtn).toHaveText("Pause Motion");
      await motionBtn.click();
      await expect(motionBtn).toHaveText("Play Motion");
      await motionBtn.click();
      await expect(motionBtn).toHaveText("Pause Motion");

      // Scroll down to trigger chapter progression on the 3D scroll character
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.72));
      await expect(page.getByText(/MPU6050 Fall Alert|Site-Scoped Access/)).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Landing overflow at ${size.width}px`).toBeLessThanOrEqual(2);
    }

    await page.getByTestId("landing-launch-btn").click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("Admin Site Alpha sees only Skyline Tower BGC and active fall emergency banner; Site Beta Admin sees only Harbor Bridge Cebu", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByTestId("demo-login-uid-admin-alpha").click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Verify site-alpha scope
    await expect(page.getByText("Skyline Tower BGC").first()).toBeVisible();
    await expect(page.getByTestId("emergency-alert-banner")).toBeVisible();

    // Check workers list contains Juan Dela Cruz (site-alpha) and NOT Marco Villanueva (site-beta)
    await page.goto("/workers");
    await expect(page.getByRole("link", { name: "Juan Dela Cruz" })).toBeVisible();
    await expect(page.getByText("Marco Villanueva")).toHaveCount(0);

    // Switch to Admin Site Beta via Profile -> Sign Out -> Login
    await page.goto("/profile");
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByTestId("demo-login-uid-admin-beta").click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Harbor Bridge Cebu").first()).toBeVisible();

    // Site Beta has NO active emergencies from Site Alpha
    await expect(page.getByTestId("emergency-alert-banner")).toHaveCount(0);
    await page.goto("/workers");
    await expect(page.getByText("Marco Villanueva")).toBeVisible();
    await expect(page.getByText("Juan Dela Cruz")).toHaveCount(0);
  });

  test("Worker sees only their own records and is blocked from Admin-only modules", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByTestId("demo-login-uid-worker-alpha-01").click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Juan Dela Cruz").first()).toBeVisible();

    // Worker accessing Admin-only /workers gets Role Restricted guard
    await page.goto("/workers");
    await expect(page.getByText("Site Role Restricted")).toBeVisible();

    // Worker personal helmet view works
    await page.goto("/device");
    await expect(page.getByText("HG-BGC-001")).toBeVisible();
  });

  test("Light/Dark theme toggle updates <meta name='color-scheme'> and persists cleanly", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByTestId("demo-login-uid-admin-alpha").click();
    await page.goto("/settings");

    await page.getByRole("radio", { name: "Dark", exact: true }).click();
    const darkMeta = await page.locator('meta[name="color-scheme"]').getAttribute("content");
    expect(darkMeta).toBe("dark");

    await page.reload();
    const persistedMeta = await page.locator('meta[name="color-scheme"]').getAttribute("content");
    expect(persistedMeta).toBe("dark");

    await page.getByRole("radio", { name: "Light", exact: true }).click();
    const lightMeta = await page.locator('meta[name="color-scheme"]').getAttribute("content");
    expect(lightMeta).toBe("light");
  });

  test("Modal popups open centered in the middle of the viewport on desktop and mobile", async ({
    page,
  }) => {
    for (const size of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/login");
      await page.getByTestId("demo-login-uid-admin-alpha").click();
      await page.goto("/workers");
      await page.getByRole("button", { name: /Add Worker/i }).click();

      const dialog = page.locator("dialog.hg-dialog[open]");
      await expect(dialog).toBeVisible();
      const box = await dialog.boundingBox();
      expect(box).not.toBeNull();
      const centerX = box!.x + box!.width / 2;
      const centerY = box!.y + box!.height / 2;
      expect(Math.abs(centerX - size.width / 2)).toBeLessThanOrEqual(8);
      expect(Math.abs(centerY - size.height / 2)).toBeLessThanOrEqual(24);
    }
  });

  for (const vp of VIEWPORTS) {
    test(`No horizontal overflow and visible emergency alert banner at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/login");
      await page.getByTestId("demo-login-uid-admin-alpha").click();
      await expect(page).toHaveURL(/\/dashboard/);

      for (const route of ["/dashboard", "/attendance", "/emergencies", "/sms"]) {
        await page.goto(route);
        await expect(page.getByTestId("emergency-alert-banner")).toBeVisible();
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect(overflow, `Overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(2);
      }
    });
  }
});
