import { db } from "../prisma/db.js";

// Saves a shopper's rating from the feedback pop-up. userId is null for a
// guest.
export async function createFeedback(
  userId: string | null,
  input: { rating: number; comment: string },
) {
  const feedback = await db.orm.public.Feedback.create({
    userId,
    rating: input.rating,
    comment: input.comment,
  });
  return { id: feedback.id };
}

// Every piece of feedback for the admin Feedback page, newest first
export async function listFeedback() {
  const feedback = await db.orm.public.Feedback.include("user")
    .orderBy((item) => item.id.desc())
    .all();

  return feedback.map((item) => ({
    id: item.id,
    rating: item.rating,
    comment: item.comment,
    createdAt: item.createdAt,
    // null for a guest
    customer: item.user
      ? { id: item.user.id, name: item.user.name, email: item.user.email }
      : null,
  }));
}
