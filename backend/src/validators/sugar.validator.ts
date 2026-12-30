// The whole chat comes from the browser with every message, and Claude is paid
// for all of it. A long chat with tool results stays well under this.
export const MAX_CHAT_CHARS = 400_000;
// Claude looks at every photo in the chat again with each new message
export const MAX_CHAT_PHOTOS = 10;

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

const tooManyPhotos = {
  status: 413,
  body: {
    message: `This chat has ${MAX_CHAT_PHOTOS} photos. Start a new chat to send more.`,
    tooLong: true,
  },
} as const;

const signInForPhotos = {
  status: 401,
  body: { message: "Sign in to send photos.", signIn: true },
} as const;

type Item = Record<string, unknown>;

const isFile = (item: Item) =>
  item["type"] === "file" || item["type"] === "reasoning-file";

// Every file in a message or chat. They can also sit inside other parts, so
// every level is checked.
function filesIn(value: unknown) {
  const files: Item[] = [];
  const waiting = [value];
  while (waiting.length > 0) {
    const item = waiting.pop();
    if (!item || typeof item !== "object") continue;
    if (isFile(item as Item)) files.push(item as Item);
    for (const inner of Object.values(item)) waiting.push(inner);
  }
  return files;
}

// Photos must be sent with the message: a link would make Claude fetch it, and
// other files (like PDFs) cost far more
function isPhoto({ url, mediaType, providerReference }: Item) {
  return (
    typeof url === "string" &&
    url.startsWith("data:image/") &&
    typeof mediaType === "string" &&
    mediaType.startsWith("image/") &&
    providerReference == null
  );
}

// The photos in the newest message, as data URLs. None when the chat is sent
// again to carry on with a reply, such as after a Confirm.
export function newestPhotos(messages: unknown[]) {
  const newest = messages.at(-1) as Item | undefined;
  return newest?.["role"] === "user"
    ? filesIn(newest).map(({ url }) => String(url))
    : [];
}

// Says what to answer when a chat can't be sent to Claude, or null if it can
export function checkSugarMessages(
  messages: unknown,
  { guest }: { guest: boolean },
) {
  if (!Array.isArray(messages) || messages.length === 0) return invalid;

  const files = filesIn(messages);
  if (!files.every(isPhoto)) return invalid;
  if (guest && files.length > 0) return signInForPhotos;
  if (files.length > MAX_CHAT_PHOTOS) return tooManyPhotos;

  // Only a photo that is a direct part of a user's message is left out of the
  // count. Anywhere else, Claude would read it as text.
  let photoChars = 0;
  for (const message of messages) {
    if (message?.role !== "user" || !Array.isArray(message.parts)) continue;
    for (const part of message.parts) {
      if (part?.type === "file") photoChars += part.url.length;
    }
  }

  return JSON.stringify(messages).length - photoChars > MAX_CHAT_CHARS
    ? tooLong
    : null;
}
