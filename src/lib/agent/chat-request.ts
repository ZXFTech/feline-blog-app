import type { UIMessage } from "ai";

function messageText(message: UIMessage) {
  return message.parts.filter((part) => part.type === "text").map((part) => part.text).join("");
}

export function buildAgentRequest(messages: UIMessage[], timeZone: string) {
  const userMessages = messages.filter((message) => message.role === "user");
  const latest = userMessages.at(-1);
  return {
    message: latest ? messageText(latest) : "",
    timeZone,
    history: userMessages.slice(0, -1).slice(-10).map((message) => ({
      role: "user" as const,
      content: messageText(message).slice(0, 4000),
    })),
  };
}
