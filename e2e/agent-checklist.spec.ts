import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

function nextWeekTuesday(timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "long",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value])
  );
  const weekday = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ].indexOf(parts.weekday);
  const offset = 8 - weekday;
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + offset))
    .toISOString()
    .slice(0, 10);
}

test("agent directly creates an atomic Checklist from next Tuesday", async ({ page }) => {
  test.skip(process.env.AGENT_LIVE_E2E !== "true", "显式启用本地账号和真实 MiniMax 调用");
  test.setTimeout(120_000);
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  test.skip(!email || !password, "需要安全本地测试账号");
  const url = new URL(process.env.POSTGRES_DATABASE_URL!);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/feline_blog_dev")
    throw new Error("Agent live test requires the local development database");
  const { default: db } = await import("../src/db/postgres/runtime");
  const user = await db.user.findUnique({ where: { email: email! }, select: { id: true } });
  expect(user).not.toBeNull();
  const name = `agent-e2e-${randomUUID()}`;
  try {
    const login = await page.request.post("/api/auth/login", { data: { email, password } });
    expect(login.ok()).toBe(true);
    expect(await db.checklist.count({ where: { userId: user!.id, name } })).toBe(0);
    const response = await page.request.post("/api/agent", {
      data: {
        message: `创建一个下周二出门的清单，标题必须是 ${name}，需要钥匙、手机、电解质水。`,
        timeZone: "Asia/Shanghai",
      },
      headers: { origin: "http://localhost:3112" },
      timeout: 65_000,
    });
    expect(response.ok()).toBe(true);
    const stream = await response.text();
    expect(stream).toContain("createChecklistWithItems");
    const created = await db.checklist.findFirstOrThrow({
      where: { userId: user!.id, name },
      include: { items: { orderBy: { createdOrder: "asc" } } },
    });
    expect(created.items.map((item) => item.detail)).toEqual(["钥匙", "手机", "电解质水"]);
    expect(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(created.expiresAt)
    ).toBe(nextWeekTuesday("Asia/Shanghai"));
  } finally {
    await db.checklist.deleteMany({ where: { userId: user!.id, name } });
    await db.$disconnect();
  }
});
