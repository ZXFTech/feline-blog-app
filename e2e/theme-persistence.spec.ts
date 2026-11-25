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
  await expect(page.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("radio", { name: "Sugar" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "sugar");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByRole("radio", { name: "Sugar" })).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-theme-preset", "sugar");
  await expect(page.getByRole("radio", { name: "Sugar" })).toHaveAttribute("aria-checked", "true");

  await page.close();
  const reopenedPage = await context.newPage();
  await reopenedPage.goto("/album");
  await expect(reopenedPage.getByRole("radio", { name: "Sugar" })).toBeEnabled();
  await expect(reopenedPage.locator("html")).toHaveAttribute("data-theme-preset", "sugar");
  await expect(reopenedPage.getByRole("radio", { name: "Sugar" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
});

test("AC-4 switches every supported theme and disables visual transitions for reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/album");
  await expect(page.getByRole("radio", { name: "Light" })).toBeEnabled();

  for (const theme of ["Dark", "Sugar", "Warm", "Light"] as const) {
    await page.getByRole("radio", { name: theme }).click();
    await expect(page.getByRole("radio", { name: theme })).toHaveAttribute("aria-checked", "true");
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
