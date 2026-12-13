// Product reviews with photos. New photos can't be uploaded here (tests can't
// reach storage), so these check the form, the limits and which photos are
// kept, using photos that are already saved on a review.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  addAddress,
  addProduct,
  db,
  request,
  signIn,
  startApi,
} from "./helpers.js";

startApi();

// A customer with a delivered order of a product, so they may review it
async function deliveredCustomer() {
  const cookie = await signIn("Ana Cruz");
  const product = await addProduct({ name: "Pandan Cake", price: "450.00", stock: 5 });
  const { status, body } = await request("/orders", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId: product.id, quantity: 1 }],
      addressId: await addAddress(cookie),
      paymentMethod: "cod",
    },
  });
  assert.equal(status, 201);
  await db.orm.public.CustomerOrder.where({ orderId: body.orderId }).update({
    status: "Done",
  });
  return { cookie, product };
}

function reviewForm(fields: Record<string, string | string[]>, photos = 0) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of [value].flat()) form.append(name, item);
  }
  for (let i = 0; i < photos; i++) {
    form.append("photos", new Blob([Buffer.from("not an image")]), `${i}.jpg`);
  }
  return form;
}

// Saves a review with photos already in storage
async function reviewWithPhotos(productId: number, photoKeys: string[]) {
  const customer = await db.orm.public.Customer.first();
  await db.orm.public.ProductReview.create({
    productId,
    customerId: customer!.id,
    rating: 4,
    comment: "Good",
    photoKeys: JSON.stringify(photoKeys),
  });
}

describe("review photos", () => {
  test("saves a review sent as a form without photos", async () => {
    const { cookie, product } = await deliveredCustomer();

    const saved = await request(`/products/${product.id}/reviews/mine`, {
      method: "PUT",
      cookie,
      body: reviewForm({ rating: "5", comment: "Soft and fragrant" }),
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.rating, 5);
    assert.deepEqual(saved.body.photos, []);

    const list = await request(`/products/${product.id}/reviews`);
    assert.equal(list.body.reviews[0].comment, "Soft and fragrant");
    assert.deepEqual(list.body.reviews[0].photos, []);
  });

  test("shows signed links to a review's photos", async () => {
    const { product } = await deliveredCustomer();
    await reviewWithPhotos(product.id, ["reviews/1/a.webp", "reviews/1/b.webp"]);

    const { body } = await request(`/products/${product.id}/reviews`);

    assert.equal(body.reviews[0].photos.length, 2);
    assert.match(body.reviews[0].photos[0], /reviews\/1\/a\.webp\?/);
  });

  test("keeps only the review's own photos that are asked for", async () => {
    const { cookie, product } = await deliveredCustomer();
    await reviewWithPhotos(product.id, ["reviews/1/a.webp"]);

    const { status, body } = await request(`/products/${product.id}/reviews/mine`, {
      method: "PUT",
      cookie,
      body: reviewForm({
        rating: "3",
        keepPhotos: ["reviews/1/a.webp", "products/someone-else.webp"],
      }),
    });

    assert.equal(status, 200);
    assert.deepEqual(
      body.photos.map((photo: { key: string }) => photo.key),
      ["reviews/1/a.webp"],
    );
  });

  test("refuses more than 3 photos in one form", async () => {
    const { cookie, product } = await deliveredCustomer();

    const { status } = await request(`/products/${product.id}/reviews/mine`, {
      method: "PUT",
      cookie,
      body: reviewForm({ rating: "4" }, 4),
    });

    assert.equal(status, 400);
    assert.equal(await db.orm.public.ProductReview.first(), null);
  });

  test("counts kept photos toward the limit of 3", async () => {
    const { cookie, product } = await deliveredCustomer();
    const keys = ["reviews/1/a.webp", "reviews/1/b.webp", "reviews/1/c.webp"];
    await reviewWithPhotos(product.id, keys);

    const { status, body } = await request(`/products/${product.id}/reviews/mine`, {
      method: "PUT",
      cookie,
      body: reviewForm({ rating: "4", keepPhotos: keys }, 1),
    });

    assert.equal(status, 422);
    assert.equal(body.message, "Add up to 3 photos.");
  });

  test("refuses a file that isn't a photo and saves nothing", async () => {
    const { cookie, product } = await deliveredCustomer();

    const { status, body } = await request(`/products/${product.id}/reviews/mine`, {
      method: "PUT",
      cookie,
      body: reviewForm({ rating: "4" }, 1),
    });

    assert.equal(status, 422);
    assert.match(body.message, /could not be read/);
    assert.equal(await db.orm.public.ProductReview.first(), null);
  });
});
