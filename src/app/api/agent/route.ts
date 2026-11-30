import { stepCountIs, streamText } from "ai";
import { authenticateAgent, readAgentRequest, acquireAgentSlot } from "@/lib/agent/request";
import { agentModel } from "@/lib/agent/model";
import { agentSystemPrompt, nextTuesdayDateHint } from "@/lib/agent/system-prompt";
import { createChecklistAgentTools } from "@/lib/agent/tools/checklist";
import { agentLog } from "@/lib/agent/log";
import { actionResponse } from "@/lib/response/ApiResponse";
import logger from "@/lib/logger/Logger";
import { safeErrorContext } from "@/lib/server/error";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await authenticateAgent(request);
  if (auth.response) return auth.response;
  let input;
  try {
    input = await readAgentRequest(request);
  } catch {
    return actionResponse.error("消息或时区无效，或请求过长", 400);
  }
  const release = acquireAgentSlot(auth.userId);
  if (!release) return actionResponse.error("已有请求正在处理中，请稍后重试", 429);
  agentLog("agent_request", {
    userId: auth.userId,
    messageLength: input.message.length,
    historyCount: input.history?.length ?? 0,
    timeZone: input.timeZone,
  });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]);
  signal.addEventListener("abort", release, { once: true });
  try {
    const result = streamText({
      model: agentModel(auth.config),
      system: agentSystemPrompt(input.timeZone),
      messages: [...(input.history ?? []), { role: "user" as const, content: input.message }],
      tools: createChecklistAgentTools({
        userId: auth.userId,
        timeZone: input.timeZone,
        signal,
        requestedDateHint: nextTuesdayDateHint(input.message, input.timeZone),
      }),
      stopWhen: stepCountIs(3),
      maxOutputTokens: 2048,
      maxRetries: 0,
      abortSignal: signal,
      onFinish: release,
      onAbort: release,
      onError: ({ error }) => {
        release();
        logger.error(safeErrorContext("agentStream", error, { userId: auth.userId }));
      },
    });
    return result.toUIMessageStreamResponse({
      sendReasoning: false,
      headers: { "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
      onError: () => "助手暂时无法完成请求，请检查清单后重试。",
    });
  } catch (error) {
    release();
    logger.error(safeErrorContext("agentRequest", error, { userId: auth.userId }));
    return actionResponse.error("助手暂时无法完成请求", 503);
  }
}
