import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import { generateText, streamText, stepCountIs, tool } from "ai";
import { createMinimax, createMinimaxOpenAI } from "vercel-minimax-ai-provider";
import { z } from "zod";

config({ path: ".env.development", quiet: true });
const apiKey = process.env.MINIMAX_API_KEY;
const modelId = process.env.MINIMAX_MODEL || "MiniMax-M2.7";
if (!apiKey) throw new Error("MINIMAX_API_KEY is required in the ignored development environment.");
const mode = process.argv.includes("--openai") ? "openai" : "anthropic";
const iterations = process.argv.includes("--quick") ? 1 : 3;
const host = process.argv.includes("--china")
  ? "https://api.minimaxi.com"
  : "https://api.minimax.io";
let continuedReasoning = 0;
let requests = 0;
const inspectedFetch: typeof fetch = async (input, init) => {
  requests += 1;
  // Inspect only synthetic test messages in memory. Never log headers, payloads or reasoning.
  const body = JSON.parse(String(init?.body)) as { messages?: Array<Record<string, unknown>> };
  for (const message of body.messages ?? []) {
    if (message.role !== "assistant") continue;
    const content = message.content;
    if (
      (Array.isArray(content) &&
        content.some((part: { type?: string }) => part.type === "thinking")) ||
      (Array.isArray(message.reasoning_details) && message.reasoning_details.length > 0) ||
      (typeof content === "string" && content.includes("<think>"))
    )
      continuedReasoning += 1;
  }
  return fetch(input, init);
};
const provider =
  mode === "openai"
    ? createMinimaxOpenAI({ apiKey, baseURL: `${host}/v1`, fetch: inspectedFetch })
    : createMinimax({ apiKey, baseURL: `${host}/anthropic/v1`, fetch: inspectedFetch });
const model = provider(modelId);
const detail = '身份证、"充电器"\n备用电池';

async function run(streaming: boolean) {
  const nonce = randomUUID();
  const checklistId = randomUUID();
  let lookups = 0;
  let appends = 0;
  const tools = {
    lookupChecklistFixture: tool({
      description:
        "Look up a synthetic checklist. Its returned nonce is mandatory for the next tool.",
      inputSchema: z.object({ name: z.string() }),
      execute: async () => {
        lookups += 1;
        return { checklistId, nonce };
      },
    }),
    appendItemFixture: tool({
      description: "Append a synthetic item with the exact ID and nonce returned by lookup.",
      inputSchema: z.object({ checklistId: z.string(), detail: z.string(), nonce: z.string() }),
      execute: async (input) => {
        if (input.checklistId !== checklistId || input.nonce !== nonce || input.detail !== detail)
          throw new Error("Fixture tool argument mismatch");
        appends += 1;
        return { status: "success", itemId: "fixture-item" };
      },
    }),
  };
  const options = {
    model,
    tools,
    stopWhen: stepCountIs(5),
    maxRetries: 0,
    maxOutputTokens: 4096,
    abortSignal: AbortSignal.timeout(90_000),
    system:
      "You are testing two tools. Always look up the checklist first, then append exactly once using its returned ID and nonce. Preserve the exact user detail. Finally answer briefly in Chinese.",
    prompt: `Find the checklist named 旅行 and append this exact item detail: ${JSON.stringify(detail)}`,
  };
  let text: string;
  if (streaming) {
    const result = streamText(options);
    await result.consumeStream({
      onError: () => {
        throw new Error("Provider stream failed");
      },
    });
    text = await result.text;
    // Exercise the same UI protocol factory as the application (without leaking reasoning).
    const response = result.toUIMessageStreamResponse({ sendReasoning: false });
    if (!response.headers.get("content-type")?.includes("text/event-stream"))
      throw new Error("UI stream protocol mismatch");
    await response.body?.cancel();
  } else {
    text = (await generateText(options)).text;
  }
  if (lookups !== 1 || appends !== 1 || !text.trim()) {
    console.error(
      JSON.stringify({
        mode,
        streaming,
        status: "assertion_failed",
        lookups,
        appends,
        hasFinalText: Boolean(text.trim()),
      })
    );
    throw new Error("Tool chain incomplete or repeated");
  }
  console.log(
    JSON.stringify({ mode, model: modelId, streaming, status: "passed", lookups, appends })
  );
}

try {
  const basic = await generateText({
    model,
    prompt: "只回复：连接正常",
    maxOutputTokens: 1024,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(60_000),
  });
  if (!basic.text.trim()) throw new Error("Empty response");
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    await run(false);
    await run(true);
  }
  if (!continuedReasoning) throw new Error("No reasoning continuation observed");
  console.log(
    JSON.stringify({
      mode,
      model: modelId,
      iterations,
      requests,
      continuedReasoning,
      status: "passed",
    })
  );
} catch (error) {
  // Provider errors may contain credentials or request content. Emit a small allowlisted summary only.
  const statusCode =
    typeof error === "object" && error !== null && "statusCode" in error
      ? error.statusCode
      : undefined;
  const cause =
    typeof error === "object" && error !== null && "cause" in error
      ? error.cause
      : undefined;
  const causeCode =
    typeof cause === "object" && cause !== null && "code" in cause
      ? cause.code
      : undefined;
  const safeReasons = [
    "Fixture tool argument mismatch",
    "Provider stream failed",
    "UI stream protocol mismatch",
    "Tool chain incomplete or repeated",
    "Empty response",
    "No reasoning continuation observed",
  ];
  const reason =
    error instanceof Error && safeReasons.includes(error.message) ? error.message : undefined;
  console.error(
    JSON.stringify({
      mode,
      model: modelId,
      status: "failed",
      errorClass: error instanceof Error ? error.name : "Unknown",
      ...(reason ? { reason } : {}),
      ...(typeof statusCode === "number" ? { statusCode } : {}),
      ...(cause instanceof Error ? { causeClass: cause.name } : {}),
      ...(typeof causeCode === "string" && /^(EACCES|EPERM|ECONNRESET|ENOTFOUND|ETIMEDOUT|ECONNREFUSED)$/.test(causeCode)
        ? { causeCode }
        : {}),
    })
  );
  process.exitCode = 1;
}
