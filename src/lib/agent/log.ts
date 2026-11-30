import "server-only";

type Event = "agent_request" | "tool_selected" | "tool_input" | "tool_success" | "tool_error";

// Structured development logs contain only known fields. Never log HTTP headers or provider data.
export function agentLog(event: Event, fields: Record<string, unknown>) {
  if (process.env.NODE_ENV !== "development") return;
  console.info("[agent]", { event, ...fields });
}

export function safeToolText(value: string) {
  return /\b(api[_ -]?key|authorization|bearer|cookie|password|secret|token)\b\s*[:=]/i.test(value)
    ? "[redacted]"
    : value.slice(0, 200);
}
