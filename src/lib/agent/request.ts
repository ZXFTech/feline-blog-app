import "server-only";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/userAuth";
import { actionResponse } from "@/lib/response/ApiResponse";
import { agentConfig } from "@/lib/agent/model";

const timeZone = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });

export const agentRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(8000),
    timeZone,
    history: z
      .array(z.object({ role: z.literal("user"), content: z.string().max(4000) }).strict())
      .max(10)
      .optional(),
  })
  .strict();

export async function readAgentRequest(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64 * 1024) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      chunks.push(value);
    }
    return agentRequestSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } finally {
    reader.releaseLock();
  }
}

export async function authenticateAgent(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    origin !== new URL(request.url).origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return { response: actionResponse.error("请求来源无效", 403) } as const;
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return { response: actionResponse.error("请使用 JSON 请求", 415) } as const;
  const auth = await requireAuth();
  if (auth.status !== "success") return { response: actionResponse.fromFailure(auth) } as const;
  try {
    const config = agentConfig();
    if (!config.allowedUsers.includes(auth.data.id))
      return { response: actionResponse.error("助手尚未为此账号开放", 403) } as const;
    return { userId: auth.data.id, config } as const;
  } catch {
    return { response: actionResponse.error("助手暂未启用", 503) } as const;
  }
}

const active = new Set<string>();
export function acquireAgentSlot(userId: string) {
  if (active.has(userId) || active.size >= 100) return null;
  active.add(userId);
  return () => {
    active.delete(userId);
  };
}
