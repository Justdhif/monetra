import {
  parseWhatsAppActionCommand,
  type WhatsAppCommand,
} from "../../lib/whatsapp-command.ts";

const actionKinds = new Set([
  "draft",
  "transaction-update",
  "transaction-delete",
  "budget-create",
  "budget-update",
  "budget-delete",
]);

export function parseGroqProposedAction(
  commandText: string,
): WhatsAppCommand | null {
  if (commandText.length > 500) {
    return null;
  }

  const command = parseWhatsAppActionCommand(commandText);
  if (!actionKinds.has(command.kind)) {
    return null;
  }

  return command;
}
