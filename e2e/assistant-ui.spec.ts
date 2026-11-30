import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";

test("Assistant drawer fits desktop and mobile, using the safe Album demo", async ({ page }, testInfo) => {
  await page.goto("/album?component=assistant");
  await page.getByRole("button", { name: "打开助手演示" }).click();
  const dialog = page.getByRole("dialog", { name: "工作空间助手 · 演示" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("下周二出门", { exact: true })).toBeVisible();
  await expect(dialog.getByText("3 个清单项：")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "查看清单（演示）" })).toBeDisabled();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1);
  await page.screenshot({ path: testInfo.outputPath("assistant-drawer.png") });
  const lightBackground = await dialog.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const darkBackground = await dialog.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(darkBackground).toBe(lightBackground);
  await page.screenshot({ path: testInfo.outputPath("assistant-drawer-dark.png") });
  await dialog.getByRole("button", { name: "关闭助手演示" }).click();
  await expect(dialog).toBeHidden();
});

test("assistant renders a structured Checklist Tool stream", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "结构化流只需在桌面验证一次");
  const { config: loadEnv } = await import("dotenv");
  loadEnv({ path: [".env.e2e.local", ".env.development"], quiet: true });
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  test.skip(!email || !password, "需要本地安全测试账号");

  const login = await page.request.post("/api/auth/login", { data: { email, password } });
  expect(login.ok()).toBe(true);
  await page.route("**/api/agent", async (route) => {
    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        writer.write({ type: "start", messageId: "synthetic-message" });
        writer.write({ type: "tool-input-available", toolCallId: "synthetic-tool", toolName: "createChecklistWithItems", input: { title: "流式演示", scheduledDate: "2026-09-29", items: ["钥匙", "手机", "电解质水"] } });
        writer.write({ type: "tool-output-available", toolCallId: "synthetic-tool", output: { status: "success", checklist: { id: "synthetic-checklist", title: "流式演示", scheduledDate: "2026-09-29", items: ["钥匙", "手机", "电解质水"] } } });
        writer.write({ type: "finish" });
      },
    });
    const response = createUIMessageStreamResponse({ stream });
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  await page.goto("/checklists");
  await page.getByRole("button", { name: "打开工作空间助手" }).click();
  const dialog = page.getByRole("dialog", { name: "工作空间助手" });
  await dialog.getByRole("textbox", { name: "输入消息" }).fill("创建一个出门清单，需要钥匙、手机、电解质水。");
  const refreshedChecklistPage = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/checklists" && response.request().headers().rsc === "1"
  );
  await dialog.getByRole("button", { name: "发送消息" }).click();
  await expect(dialog.getByText("清单已创建")).toBeVisible();
  await expect(dialog.getByText("流式演示", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "查看清单" })).toHaveAttribute("href", "/checklists/synthetic-checklist");
  await expect(dialog.getByText("3 个清单项：")).toBeVisible();
  await expect(dialog.getByText("钥匙", { exact: true })).toBeVisible();
  await expect(dialog.getByText("手机", { exact: true })).toBeVisible();
  await expect(dialog.getByText("电解质水", { exact: true })).toBeVisible();
  expect((await refreshedChecklistPage).ok()).toBe(true);
});

test("assistant can stop a pending request and continue the conversation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "取消请求只需在桌面验证一次");
  const { config: loadEnv } = await import("dotenv");
  loadEnv({ path: [".env.e2e.local", ".env.development"], quiet: true });
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  test.skip(!email || !password, "需要本地安全测试账号");

  const login = await page.request.post("/api/auth/login", { data: { email, password } });
  expect(login.ok()).toBe(true);
  await page.route("**/api/agent", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    try {
      await route.fulfill({ status: 503, body: "Request cancelled" });
    } catch {
      // The browser can abort the intercepted request before the fixture responds.
    }
  });
  await page.goto("/checklists");
  await page.getByRole("button", { name: "打开工作空间助手" }).click();
  const dialog = page.getByRole("dialog", { name: "工作空间助手" });
  await dialog.getByRole("textbox", { name: "输入消息" }).fill("创建一个测试清单");
  await dialog.getByRole("button", { name: "发送消息" }).click();
  await dialog.getByRole("button", { name: /取消发送|停止生成/ }).click();
  await expect(dialog.getByText(/已停止生成/)).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "输入消息" })).toBeEnabled();
});

test("assistant shows a safe error and accepts the next message", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "错误恢复只需在桌面验证一次");
  const { config: loadEnv } = await import("dotenv");
  loadEnv({ path: [".env.e2e.local", ".env.development"], quiet: true });
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  test.skip(!email || !password, "需要本地安全测试账号");

  const login = await page.request.post("/api/auth/login", { data: { email, password } });
  expect(login.ok()).toBe(true);
  let attempts = 0;
  await page.route("**/api/agent", async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, body: "Internal stack trace must not appear" });
      return;
    }
    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        writer.write({ type: "start", messageId: "recovery-message" });
        writer.write({ type: "text-start", id: "recovery-text" });
        writer.write({ type: "text-delta", id: "recovery-text", delta: "对话可以继续。" });
        writer.write({ type: "text-end", id: "recovery-text" });
        writer.write({ type: "finish" });
      },
    });
    const response = createUIMessageStreamResponse({ stream });
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  await page.goto("/checklists");
  await page.getByRole("button", { name: "打开工作空间助手" }).click();
  const dialog = page.getByRole("dialog", { name: "工作空间助手" });
  await dialog.getByRole("textbox", { name: "输入消息" }).fill("第一条请求");
  await dialog.getByRole("button", { name: "发送消息" }).click();
  await expect(dialog.getByRole("alert")).toContainText("助手暂时无法完成请求");
  await expect(dialog.getByText("Internal stack trace must not appear")).toHaveCount(0);
  await dialog.getByRole("textbox", { name: "输入消息" }).fill("第二条请求");
  await dialog.getByRole("button", { name: "发送消息" }).click();
  await expect(dialog.getByText("对话可以继续。")).toBeVisible();
});

test("live assistant creates Checklist and refreshes the open list without page reload", async ({ page }, testInfo) => {
  test.skip(process.env.AGENT_LIVE_E2E !== "true" || testInfo.project.name !== "desktop", "真实 MiniMax 与本地测试账号场景只在桌面运行");
  test.setTimeout(120_000);
  const { config: loadEnv } = await import("dotenv");
  loadEnv({ path: [".env.e2e.local", ".env.development"], quiet: true });
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  test.skip(!email || !password, "需要本地安全测试账号");
  const url = new URL(process.env.POSTGRES_DATABASE_URL!);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/feline_blog_dev")
    throw new Error("Live UI test requires the local development database");
  const { default: db } = await import("../src/db/postgres/runtime");
  const user = await db.user.findUnique({ where: { email: email! }, select: { id: true } });
  expect(user).not.toBeNull();
  const name = `assistant-ui-${randomUUID()}`;
  try {
    const login = await page.request.post("/api/auth/login", { data: { email, password } });
    expect(login.ok()).toBe(true);
    await page.goto("/checklists");
    await page.getByRole("button", { name: "打开工作空间助手" }).click();
    const dialog = page.getByRole("dialog", { name: "工作空间助手" });
    await dialog.getByRole("textbox", { name: "输入消息" }).fill(`创建一个下周二出门的清单，标题必须是 ${name}，需要钥匙、手机、电解质水。`);
    await dialog.getByRole("button", { name: "发送消息" }).click();
    await expect(dialog.getByText("清单已创建")).toBeVisible({ timeout: 90_000 });
    await expect(dialog.getByText(name, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "查看清单" })).toHaveAttribute("href", /\/checklists\//);
    await dialog.getByRole("button", { name: "关闭助手" }).click();
    await expect(page.getByRole("main").getByText(name, { exact: true })).toBeVisible({ timeout: 20_000 });
    const created = await db.checklist.findFirstOrThrow({
      where: { userId: user!.id, name },
      include: { items: { orderBy: { createdOrder: "asc" } } },
    });
    expect(created.items.map((item) => item.detail)).toEqual(["钥匙", "手机", "电解质水"]);
  } finally {
    await db.checklist.deleteMany({ where: { userId: user!.id, name } });
    await db.$disconnect();
  }
});
