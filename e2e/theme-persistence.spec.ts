import { expect, test } from "@playwright/test";

test("defaults to light and restores an explicit theme across page lifecycles", async ({
  context,
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/album");
  await expect(page.getByRole("radio", { name: "Light" })).toBeEnabled();

  await expect(page.locator("html")).toHaveAttribute("data-design-theme", "feline");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "default");
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();

  await page.getByRole("radio", { name: "Sugar" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "sugar");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByRole("radio", { name: "Sugar" })).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "sugar");
  await expect(page.getByRole("radio", { name: "Sugar" })).toBeChecked();

  await page.close();
  const reopenedPage = await context.newPage();
  await reopenedPage.goto("/album");
  await expect(reopenedPage.getByRole("radio", { name: "Sugar" })).toBeEnabled();
  await expect(reopenedPage.locator("html")).toHaveAttribute("data-theme-preset", "sugar");
  await expect(reopenedPage.getByRole("radio", { name: "Sugar" })).toBeChecked();
});

test("AC-4 switches every supported theme and disables visual transitions for reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/album");
  await expect(page.getByRole("radio", { name: "Light" })).toBeEnabled();

  for (const theme of ["Dark", "Sugar", "Warm", "Light"] as const) {
    await page.getByRole("radio", { name: theme }).click();
    await expect(page.getByRole("radio", { name: theme })).toBeChecked();
  }

  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "default");
  await expect(page.locator("html")).toHaveClass(/theme-transitioning/);
  const duration = await page
    .locator("body")
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(duration).toBe("0s");
});

test("repaints the page canvas when switching themes without a reload", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/album");
  const root = page.locator("html");

  for (const [theme, background] of [
    ["Dark", "rgb(33, 33, 33)"],
    ["Sugar", "rgb(240, 207, 208)"],
    ["Warm", "rgb(254, 223, 168)"],
    ["Light", "rgb(219, 219, 219)"],
  ]) {
    await page.getByRole("radio", { name: theme, exact: true }).click();
    await expect(root).toHaveCSS("background-color", background);
  }
});

test("restores the saved palette from the initial HTML without hydration", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("donmiss-theme", "warm"));
  await page.route(/\/_next\/.*\.js(?:\?|$)/, (route) => route.abort());
  await page.goto("/album");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-design-theme", "feline");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(root).toHaveAttribute("data-theme-preset", "warm");
  await expect(root).toHaveCSS("background-color", "rgb(254, 223, 168)");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(254, 223, 168)");
});

test("keeps theme and account controls visible in the narrow navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/album");
  const navigation = page.getByRole("navigation", { name: "主导航" });
  const account = navigation.getByRole("link", { name: "账号与安全" });
  const light = navigation.getByRole("radio", { name: "Light" });
  const dark = navigation.getByRole("radio", { name: "Dark" });
  await expect(account).toBeInViewport({ ratio: 1 });
  await expect(light).toBeInViewport({ ratio: 1 });
  await expect(navigation.getByRole("radio", { name: "Warm" })).toBeInViewport({ ratio: 1 });
  await expect(light).toBeEnabled();

  await light.focus();
  await page.keyboard.press("ArrowRight");
  await expect(dark).toBeChecked();
  await expect(dark).toBeFocused();
  await page.keyboard.press("Tab");
  const leftGroup = await navigation
    .getByRole("radiogroup", { name: "Theme" })
    .evaluate((group) => !group.contains(document.activeElement));
  expect(leftGroup).toBe(true);

  const trigger = navigation.getByRole("button", { name: "网站导航" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "网站导航" });
  await expect(menu.getByRole("menuitem", { name: "ALBUM" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  await expect(menu.getByRole("menuitem", { name: "BLOG" })).toHaveAttribute("href", "/blog");
  await expect(menu.getByRole("menuitem", { name: "TODO" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("uses readable text in status badges across the four palettes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [component, badge] of [
    ["neu-surface", "可演示"],
    ["timeline", "待接入"],
  ] as const) {
    await page.goto(`/album?component=${component}`);
    const label = page.getByText(badge, { exact: true }).first();
    for (const theme of ["Light", "Dark", "Sugar", "Warm"]) {
      await page.getByRole("radio", { name: theme, exact: true }).click();
      const contrast = await label.evaluate((element) => {
        const { color, backgroundColor } = getComputedStyle(element);
        const luminance = (value: string) => {
          const channels = value
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map((channel) => {
              const level = Number(channel) / 255;
              return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
            });
          return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
        };
        const [dark, light] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
        return (light + 0.05) / (dark + 0.05);
      });
      expect(contrast, `${theme} ${badge}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
