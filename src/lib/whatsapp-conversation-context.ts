export type WhatsAppConversationTurn = {
  userMessage: string;
  assistantMessage: string;
};

export type WhatsAppConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

export function buildWhatsAppConversationMessages(
  turns: WhatsAppConversationTurn[],
  currentMessage: string,
): WhatsAppConversationMessage[] {
  return [
    ...turns.flatMap((turn) => [
      { role: "user" as const, content: turn.userMessage },
      { role: "assistant" as const, content: turn.assistantMessage },
    ]),
    { role: "user", content: currentMessage },
  ];
}
