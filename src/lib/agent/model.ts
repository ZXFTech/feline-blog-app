import "server-only";
import { createMinimax } from "vercel-minimax-ai-provider";

export function agentConfig() {
  const model = process.env.MINIMAX_MODEL || "MiniMax-M2.7";
  const apiKey = process.env.MINIMAX_API_KEY;
  const allowedUsers = (process.env.ASSISTANT_ALLOWED_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const baseURL = process.env.MINIMAX_BASE_URL || "https://api.minimax.io/anthropic/v1";
  if (
    process.env.ASSISTANT_ENABLED !== "true" ||
    !apiKey ||
    !allowedUsers.length ||
    process.env.ASSISTANT_COMPATIBILITY_VERIFIED !== model ||
    !["https://api.minimax.io/anthropic/v1", "https://api.minimaxi.com/anthropic/v1"].includes(
      baseURL
    )
  )
    throw new Error("Agent unavailable");
  return { model, apiKey, allowedUsers, baseURL };
}

export function agentModel(config: ReturnType<typeof agentConfig>) {
  return createMinimax({ apiKey: config.apiKey, baseURL: config.baseURL })(config.model);
}
