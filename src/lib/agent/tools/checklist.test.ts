// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/db/checklistAction", () => ({ createChecklist: mocks.create }));
import {
  createChecklistAgentTools,
  createChecklistWithItemsSchema,
} from "@/lib/agent/tools/checklist";

const context = {
  userId: "verified-user",
  timeZone: "Asia/Shanghai",
  signal: new AbortController().signal,
};
const options = { toolCallId: "test-call", messages: [] };
const input = {
  title: "下周二出门",
  scheduledDate: "2099-01-06",
  items: ["钥匙", "手机", "电解质水"],
};

describe("createChecklistWithItems", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects model supplied authority fields and unparsed or invalid dates", () => {
    expect(createChecklistWithItemsSchema.safeParse({ ...input, userId: "forged" }).success).toBe(
      false
    );
    expect(
      createChecklistWithItemsSchema.safeParse({ ...input, workspaceId: "forged" }).success
    ).toBe(false);
    expect(
      createChecklistWithItemsSchema.safeParse({ ...input, scheduledDate: "下周二" }).success
    ).toBe(false);
    expect(
      createChecklistWithItemsSchema.safeParse({ ...input, scheduledDate: "2099-02-30" }).success
    ).toBe(false);
    expect(createChecklistWithItemsSchema.safeParse({ ...input, items: [] }).success).toBe(false);
  });

  it("creates all items with one existing Action call and server generated metadata", async () => {
    mocks.create.mockResolvedValue({
      status: "success",
      data: {
        id: "checklist-id",
        name: input.title,
        items: input.items.map((detail) => ({ detail })),
      },
    });
    const tools = createChecklistAgentTools(context);
    expect(await tools.createChecklistWithItems.execute!(input, options)).toEqual({
      status: "success",
      checklist: {
        id: "checklist-id",
        title: input.title,
        scheduledDate: input.scheduledDate,
        items: input.items,
      },
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    const data = mocks.create.mock.calls[0][0];
    expect(data).toMatchObject({
      name: input.title,
      localDateTime: "2099-01-06T23:59",
      timeZone: "Asia/Shanghai",
      themeColor: "#20c997",
      items: [{ detail: "钥匙" }, { detail: "手机" }, { detail: "电解质水" }],
    });
    expect(data.createRequestId).toMatch(/^[\da-f-]{36}$/);
    expect(data).not.toHaveProperty("userId");
    expect(data).not.toHaveProperty("workspaceId");
    expect(await tools.createChecklistWithItems.execute!(input, options)).toMatchObject({
      status: "invalid_input",
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("never writes for a missing date, expired date or cancelled request", async () => {
    expect(
      await createChecklistAgentTools(context).createChecklistWithItems.execute!(
        { ...input, scheduledDate: null },
        options
      )
    ).toMatchObject({ status: "invalid_input" });
    expect(
      await createChecklistAgentTools(context).createChecklistWithItems.execute!(
        { ...input, scheduledDate: "2000-01-01" },
        options
      )
    ).toMatchObject({ status: "invalid_input" });
    const controller = new AbortController();
    controller.abort();
    await expect(
      createChecklistAgentTools({ ...context, signal: controller.signal }).createChecklistWithItems
        .execute!(input, options)
    ).rejects.toThrow();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("uses a server-resolved next Tuesday hint when the model emits a null or wrong date", async () => {
    mocks.create.mockResolvedValue({
      status: "success",
      data: { id: "created", name: input.title, items: input.items.map((detail) => ({ detail })) },
    });
    const tools = createChecklistAgentTools({ ...context, requestedDateHint: "2099-01-06" });
    const result = await tools.createChecklistWithItems.execute!(
      { ...input, scheduledDate: null },
      options
    );
    expect(result).toMatchObject({ status: "success", checklist: { scheduledDate: "2099-01-06" } });
    expect(mocks.create.mock.calls[0][0].localDateTime).toBe("2099-01-06T23:59");
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
