import "server-only";
import { randomUUID } from "node:crypto";
import { tool } from "ai";
import { z } from "zod";
import { createChecklist } from "@/db/checklistAction";
import { THEME_COLOR_OPTIONS } from "@/lib/checklists/constants";
import { resolveLocalDateTime } from "@/lib/checklists/validation";
import { agentLog, safeToolText } from "@/lib/agent/log";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "日期必须是有效的 YYYY-MM-DD");

export const createChecklistWithItemsSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    scheduledDate: date.nullable(),
    items: z.array(z.string().trim().min(1).max(2000)).min(1).max(200),
  })
  .strict();

export type CreateChecklistWithItemsInput = z.infer<typeof createChecklistWithItemsSchema>;

export function createChecklistAgentTools(context: {
  userId: string;
  timeZone: string;
  signal: AbortSignal;
  requestedDateHint?: string | null;
}) {
  let selected = false;
  return {
    createChecklistWithItems: tool({
      description:
        "原子创建清单及全部项目。明确创建意图和日期时直接调用。scheduledDate 必须是解析后的 YYYY-MM-DD，日期不明确时先问用户。",
      inputSchema: createChecklistWithItemsSchema,
      execute: async (input) => {
        agentLog("tool_selected", { userId: context.userId, tool: "createChecklistWithItems" });
        agentLog("tool_input", {
          userId: context.userId,
          title: safeToolText(input.title),
          scheduledDate: input.scheduledDate,
          items: input.items.map(safeToolText),
        });
        if (selected) {
          agentLog("tool_error", { userId: context.userId, status: "duplicate_tool_call" });
          return { status: "invalid_input" as const, message: "一次请求只能创建一份清单" };
        }
        context.signal.throwIfAborted();
        const scheduledDate = context.requestedDateHint ?? input.scheduledDate;
        if (!scheduledDate) {
          agentLog("tool_error", { userId: context.userId, status: "missing_date" });
          return { status: "invalid_input" as const, message: "请先询问用户具体日期" };
        }
        const localDateTime = `${scheduledDate}T23:59`;
        const resolved = resolveLocalDateTime(localDateTime, context.timeZone);
        if (!resolved || resolved <= new Date()) {
          agentLog("tool_error", { userId: context.userId, status: "invalid_date" });
          return { status: "invalid_input" as const, message: "日期无效或已过期，请询问未来日期" };
        }
        selected = true;
        try {
          // The existing Action reauthenticates, binds userId and creates parent plus children
          // inside one Prisma transaction. The model supplies none of those authority fields.
          const result = await createChecklist({
            name: input.title,
            localDateTime,
            timeZone: context.timeZone,
            themeColor: THEME_COLOR_OPTIONS[0].value,
            items: input.items.map((detail) => ({ detail })),
            createRequestId: randomUUID(),
          });
          if (result.status !== "success") {
            agentLog("tool_error", { userId: context.userId, status: result.status });
            return { status: result.status, message: result.message };
          }
          agentLog("tool_success", { userId: context.userId, checklistId: result.data.id });
          return {
            status: "success" as const,
            checklist: {
              id: result.data.id,
              title: result.data.name,
              scheduledDate,
              items: result.data.items.map((item) => item.detail),
            },
          };
        } catch (error) {
          agentLog("tool_error", {
            userId: context.userId,
            status: "unexpected",
            errorClass: error instanceof Error ? error.constructor.name : typeof error,
          });
          return { status: "temporary_failure" as const, message: "暂时无法创建清单" };
        }
      },
    }),
  };
}
