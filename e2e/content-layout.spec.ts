import { expect, test, type Page } from "@playwright/test";

async function mountContentFixture(page: Page, markup: string) {
  await page.goto("/album");
  await page.evaluate((html) => {
    const fixture = document.createElement("div");
    fixture.setAttribute("data-content-fixture", "");
    fixture.style.cssText = "position: fixed; inset: 0";
    fixture.innerHTML = html;
    document.body.append(fixture);
  }, markup);
  return page.locator("[data-content-fixture]");
}

test("AC-14 caps the shared main track at 96rem and centers the complete rail group", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 900 });
  const fixture = await mountContentFixture(
    page,
    `
    <div class="content-container">
      <div class="content-grid" data-has-left="true" data-has-right="true">
        <main class="content"></main>
        <aside class="right-side-bar"></aside>
        <aside class="left-side-bar"></aside>
      </div>
    </div>
  `
  );

  const group = await fixture.locator(".content-grid").evaluate((element) => {
    const main = element.querySelector(".content")!.getBoundingClientRect();
    const left = element.querySelector(".left-side-bar")!.getBoundingClientRect();
    const right = element.querySelector(".right-side-bar")!.getBoundingClientRect();
    const containerToken = getComputedStyle(element).getPropertyValue("--container-content").trim();
    return {
      left: left.left,
      width: right.right - left.left,
      mainWidth: main.width,
      containerToken,
    };
  });

  expect(group.width).toBe(2236);
  expect(group.left).toBe(162);
  expect(group.mainWidth).toBe(1536);
  expect(group.containerToken).toBe("96rem");
});

test("AC-3 keeps double-layout history bounded and independently scrollable", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  const fixture = await mountContentFixture(
    page,
    `
    <style>
      :where([data-content-fixture]) :is(.left-side-bar, .right-side-bar) { padding: 88px 8px 56px; }
      [data-content-fixture] .history-panel { display: flex; height: 100%; min-height: 0; flex-direction: column; }
      [data-content-fixture] .history-header { flex: none; height: 120px; }
      [data-content-fixture] .history-scroll { min-height: 0; flex: 1; overflow-y: auto; }
      [data-content-fixture] .history-item { height: 100px; }
    </style>
    <div class="content-container">
      <div class="content-grid" data-has-left="true" data-has-right="true">
        <main class="content"></main>
        <aside class="right-side-bar"><div style="height: 300px"></div></aside>
        <aside class="left-side-bar">
          <section class="history-panel">
            <div class="history-header"></div>
            <div class="history-scroll">
              ${Array.from({ length: 12 }, () => '<div class="history-item"></div>').join("")}
            </div>
          </section>
        </aside>
      </div>
    </div>
  `
  );

  const dimensions = await fixture.locator(".history-scroll").evaluate((element) => {
    element.scrollTop = 50;
    return {
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      scrollTop: element.scrollTop,
    };
  });
  const leftHeight = await fixture
    .locator(".left-side-bar")
    .evaluate((element) => element.getBoundingClientRect().height);

  expect(leftHeight).toBeLessThanOrEqual(900);
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  expect(dimensions.scrollTop).toBe(50);
});

test("AC-2 hides native scrollbars without disabling scrolling", async ({ page }, testInfo) => {
  await page.goto("/album");
  await page.evaluate(() => {
    const region = document.createElement("div");
    region.setAttribute("data-scroll-test", "true");
    region.tabIndex = 0;
    Object.assign(region.style, {
      height: "100px",
      overflowY: "auto",
      width: "200px",
    });
    const content = document.createElement("div");
    content.style.height = "1000px";
    region.append(content);
    document.body.append(region);
  });

  const region = page.locator("[data-scroll-test]");
  await expect(region).toBeVisible();
  const scrollbarDisplay = await region.evaluate(
    (element) => getComputedStyle(element, "::-webkit-scrollbar").display
  );
  expect(scrollbarDisplay).toBe("none");

  if (testInfo.project.name === "mobile") {
    await region.evaluate((element) => element.scrollTo({ top: 500 }));
  } else {
    await region.hover();
    await page.mouse.wheel(0, 500);
  }
  await expect.poll(() => region.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});
