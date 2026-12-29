// The whole chat comes from the browser with every message, and Claude is paid
// for all of it. A long chat with tool results stays well under this.
export const MAX_CHAT_CHARS = 400_000;

const invalid = {
  status: 422,
  body: { message: "Sugar couldn't read this chat. Start a new chat." },
} as const;

const tooLong = {
  status: 413,
  body: {
    message: "This chat is too long for Sugar. Start a new chat to carry on.",
    tooLong: true,
  },
} as const;

// Says what to answer when a chat can't be sent to Claude, or null if it can.
// Photos aren't counted as text, but they must be sent with the message: a
// link would make Claude fetch it, and other files (like PDFs) cost far more.
export function checkSugarMessages(messages: unknown) {
  if (!Array.isArray(messages) || messages.length === 0) return invalid;

  let photoChars = 0;
  // Files can also sit inside other parts, so every level is checked
  const waiting: unknown[] = [...messages];
  while (waiting.length > 0) {
    const item = waiting.pop();
    if (!item || typeof item !== "object") continue;

    if ("type" in item && (item.type === "file" || item.type === "reasoning-file")) {
      const { url, mediaType, providerReference } = item as Record<
        string,
        unknown
      >;
      if (
        typeof url !== "string" ||
        !url.startsWith("data:image/") ||
        typeof mediaType !== "string" ||
        !mediaType.startsWith("image/") ||
        providerReference != null
      )
        return invalid;
      photoChars += url.length;
    }
    for (const value of Object.values(item)) waiting.push(value);
  }

  return JSON.stringify(messages).length - photoChars > MAX_CHAT_CHARS
    ? tooLong
    : null;
}
