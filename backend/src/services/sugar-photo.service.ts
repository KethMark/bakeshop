import { createHash } from "node:crypto";

import { countMessage, DAY, readCount } from "./sugar-rate-limit.service.js";

// Photos one customer can send Sugar in the chat per day, because each costs
// Claude credits. Admins have no daily limit, and guests can't send any. The
// Custom cake page has its own limit.
export const CHAT_PHOTOS_PER_DAY = 10;

const dayKey = (userId: string) => `chat-photo:user:${userId}:${DAY.name}`;

export async function chatPhotosLeft(userId: string) {
  const usage = await readCount(dayKey(userId), DAY.seconds);
  return Math.max(0, CHAT_PHOTOS_PER_DAY - (usage?.count ?? 0));
}

// Counts a message's photos (data URLs) for the day. Returns null if they may
// be sent, or how many are left today if they're too many. A photo that was
// counted before is free, so Try again doesn't count it twice.
export async function countChatPhotos(userId: string, photos: string[]) {
  const keys = [...new Set(photos)].map(
    (url) =>
      `chat-photo:user:${userId}:${createHash("sha256").update(url).digest("hex")}`,
  );
  const counted = await Promise.all(
    keys.map((key) => readCount(key, DAY.seconds)),
  );
  const fresh = keys.filter((_, index) => !counted[index]);
  if (fresh.length === 0) return null;

  // Too many together: none of them is counted, so fewer can still be sent
  const left = await chatPhotosLeft(userId);
  if (fresh.length > left) return left;

  for (const key of fresh) {
    // Checked again, in case several messages are sent at the same moment
    const { count } = await countMessage(dayKey(userId), DAY.seconds);
    if (count > CHAT_PHOTOS_PER_DAY) return 0;
    await countMessage(key, DAY.seconds);
  }
  return null;
}
