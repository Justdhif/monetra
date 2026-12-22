export type WhatsAppCommand =
  | { kind: "help" }
  | { kind: "accounts" }
  | { kind: "categories"; type: "income" | "expense" }
  | { kind: "link"; code: string }
  | { kind: "confirm"; code: string }
  | { kind: "cancel"; code: string }
  | {
      kind: "draft";
      type: "income" | "expense";
      amount: string;
      categoryName: string;
      accountName: string;
      description?: string;
    }
  | { kind: "unknown" };

export function parseWhatsAppCommand(message: string): WhatsAppCommand {
  const input = message.trim();
  const normalized = input.toLocaleLowerCase("id-ID");

  if (["bantuan", "menu", "help"].includes(normalized)) {
    return { kind: "help" };
  }

  if (normalized === "akun") {
    return { kind: "accounts" };
  }

  const categoriesMatch = normalized.match(/^kategori\s+(masuk|keluar)$/);
  if (categoriesMatch) {
    return {
      kind: "categories",
      type: categoriesMatch[1] === "masuk" ? "income" : "expense",
    };
  }

  const linkMatch = input.match(/^(?:hubungkan|link)\s+([a-f0-9]{16})$/i);
  if (linkMatch) {
    return { kind: "link", code: linkMatch[1].toUpperCase() };
  }

  const confirmMatch = input.match(
    /^(?:konfirmasi|confirm)\s+([a-f0-9]{16})$/i,
  );
  if (confirmMatch) {
    return { kind: "confirm", code: confirmMatch[1].toUpperCase() };
  }

  const cancelMatch = input.match(/^(?:batal|cancel)\s+([a-f0-9]{16})$/i);
  if (cancelMatch) {
    return { kind: "cancel", code: cancelMatch[1].toUpperCase() };
  }

  const [header, ...fields] = input.split("|");
  const draftHeader = header.trim().match(/^(keluar|masuk)\s+(\d{1,15}(?:\.\d{1,4})?)$/i);
  if (draftHeader && fields.length >= 2 && fields.length <= 3) {
    const categoryName = fields[0].trim();
    const accountName = fields[1].trim();
    const description = fields[2]?.trim();

    if (
      categoryName.length > 0 &&
      categoryName.length <= 60 &&
      accountName.length > 0 &&
      accountName.length <= 80 &&
      (description === undefined || description.length <= 200)
    ) {
      return {
        kind: "draft",
        type: draftHeader[1].toLocaleLowerCase("id-ID") === "masuk"
          ? "income"
          : "expense",
        amount: draftHeader[2],
        categoryName,
        accountName,
        description: description || undefined,
      };
    }
  }

  return { kind: "unknown" };
}
