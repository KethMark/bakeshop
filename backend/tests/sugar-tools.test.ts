// Sugar's tools, called the way the agent calls them, without the model.
// The confirm step is the AI SDK's job (toolApproval in sugar.service.ts), so
// these check what each tool does once confirmed, and that the names it was
// given must match what is saved.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ToolSet } from "ai";

import {
  addAddress,
  addProduct,
  db,
  findProduct,
  request,
  signIn,
  startApi,
} from "./helpers.js";

startApi();

// The tools sign image links like the API does, locally without calling
// storage (the same settings startApi gives the API)
Object.assign(process.env, {
  AWS_ENDPOINT_URL_S3: "http://127.0.0.1:9000",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "test",
  AWS_SECRET_ACCESS_KEY: "test",
  SEMAPHORE_API_KEY: "",
});

const { adminTools, customerTools, adminApprovals, customerApprovals } =
  await import("../src/services/sugar-tools.js");

// Runs one tool and returns its result
async function run(tools: ToolSet, name: string, input: unknown) {
  const execute = tools[name]?.execute;
  if (!execute) throw new Error(`No tool called ${name}`);
  return (await execute(input as never, {
    toolCallId: "test",
    messages: [],
  } as never)) as any;
}

// The user ID behind a signed-in cookie
async function userIdOf(cookie: string) {
  const token = decodeURIComponent(cookie.split("=")[1]!).split(".")[0]!;
  const session = await db.orm.public.Session.where({ token }).first();
  return session!.userId;
}

async function signedInCustomer() {
  const cookie = await signIn();
  return { cookie, userId: await userIdOf(cookie) };
}

async function placeOrder(cookie: string, productId: number, quantity = 1) {
  const { status, body } = await request("/orders", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId, quantity }],
      addressId: await addAddress(cookie),
      paymentMethod: "cod",
    },
  });
  if (status !== 201) throw new Error(`Could not place the order: ${status}`);
  return body.orderId as string;
}

async function addRider(name: string, verified = true) {
  const cookie = await signIn(name);
  const userId = await userIdOf(cookie);
  await db.orm.public.User.where({ id: userId }).update({ role: "RIDER" });
  await db.orm.public.RiderProfile.create({
    userId,
    fullName: name,
    birthday: new Date("1995-01-01"),
    mobile: "09171234567",
    street: "Purok 1",
    barangay: "Sawang",
    city: "Guindulman",
    province: "Bohol",
    plateNumber: "ABC 123",
    licenseNumber: "N01-23-456789",
    licenseExpiresAt: new Date("2035-01-01"),
    licenseFrontKey: "riders/front.webp",
    licenseBackKey: "riders/back.webp",
    emergencyName: "Ana",
    emergencyRelationship: "Sister",
    emergencyPhone: "09170000000",
    consentAt: new Date(),
    verifiedAt: verified ? new Date() : null,
  });
  return userId;
}

describe("Sugar confirms changes first", () => {
  test("every tool that changes something needs the user's confirm", () => {
    assert.deepEqual(Object.keys(customerApprovals).sort(), [
      "cancelMyOrder",
      "placeOrder",
      "sendCustomCakeRequest",
    ]);
    assert.deepEqual(Object.keys(adminApprovals).sort(), [
      "assignRider",
      "restockProduct",
      "setConcernStatus",
      "setParStock",
      "updateOrderStatus",
    ]);
  });

  test("customers never get admin tools", () => {
    const tools = Object.keys(customerTools(null));
    for (const name of Object.keys(adminApprovals)) {
      assert.ok(!tools.includes(name), `${name} is an admin tool`);
    }
    assert.ok(!tools.includes("findCustomers"));
  });
});

describe("customer: orders", () => {
  test("asks a signed-out customer to sign in", async () => {
    const result = await run(customerTools(null), "getMyOrders", {});
    assert.deepEqual(result, { signedIn: false });
  });

  test("lists the customer's orders with whether they can cancel", async () => {
    const { cookie, userId } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id, 2);

    const { orders } = await run(customerTools(userId), "getMyOrders", {});

    assert.equal(orders.length, 1);
    assert.equal(orders[0].orderCode, code);
    assert.equal(orders[0].status, "In process");
    assert.equal(orders[0].canCancel, true);
    assert.deepEqual(orders[0].items, [{ name: "Ube Cake", quantity: 2 }]);
    assert.equal(orders[0].total, 950);
  });

  test("cancels the customer's own order and returns the stock", async () => {
    const { cookie, userId } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id, 2);

    const result = await run(customerTools(userId), "cancelMyOrder", {
      orderCodes: [code],
    });

    assert.deepEqual(result, {
      signedIn: true,
      results: [{ orderCode: code, status: "Cancelled" }],
    });
    assert.equal((await findProduct(cake.id))!.stock, 5);
  });

  test("can't cancel someone else's order", async () => {
    const owner = await signedInCustomer();
    const other = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(owner.cookie, cake.id);

    const result = await run(customerTools(other.userId), "cancelMyOrder", {
      orderCodes: [code],
    });

    assert.deepEqual(result.results, [
      { orderCode: code, error: "Order not found." },
    ]);
  });

  test("cancels several orders and reports the ones it couldn't", async () => {
    const { cookie, userId } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const first = await placeOrder(cookie, cake.id);
    const second = await placeOrder(cookie, cake.id);
    const baking = await placeOrder(cookie, cake.id);
    await run(adminTools, "updateOrderStatus", {
      orderCodes: [baking],
      status: "Baking",
    });

    const { results } = await run(customerTools(userId), "cancelMyOrder", {
      orderCodes: [first, second, baking],
    });

    assert.deepEqual(results.slice(0, 2), [
      { orderCode: first, status: "Cancelled" },
      { orderCode: second, status: "Cancelled" },
    ]);
    assert.match(results[2].error, /can't be cancelled/);
    assert.equal((await findProduct(cake.id))!.stock, 4);
  });

  test("shows only active orders when asked", async () => {
    const { cookie, userId } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const kept = await placeOrder(cookie, cake.id);
    const cancelled = await placeOrder(cookie, cake.id);
    const tools = customerTools(userId);
    await run(tools, "cancelMyOrder", { orderCodes: [cancelled] });

    const result = await run(tools, "getMyOrders", { show: "active" });

    assert.equal(result.totalOrders, 2);
    assert.deepEqual(
      result.orders.map((order: { orderCode: string }) => order.orderCode),
      [kept],
    );
  });
});

describe("customer: checkout", () => {
  test("previews the ticked cart items with delivery fee and address", async () => {
    const { cookie, userId } = await signedInCustomer();
    await addAddress(cookie);
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const tools = customerTools(userId);
    await run(tools, "addToCart", { productId: cake.id, quantity: 2 });

    const preview = await run(tools, "previewCheckout", {});

    assert.deepEqual(preview.items, [
      { productId: cake.id, name: "Ube Cake", price: 450, quantity: 2, subtotal: 900 },
    ]);
    assert.equal(preview.subtotal, 900);
    assert.equal(preview.deliveryFee, 50);
    assert.equal(preview.total, 950);
    assert.equal(preview.address.city, "Guindulman");
  });

  test("asks for an address when the customer has none yet", async () => {
    const { userId } = await signedInCustomer();
    const cake = await addProduct({ name: "Mocha Cake", price: "450.00", stock: 5 });
    const tools = customerTools(userId);
    await run(tools, "addToCart", { productId: cake.id, quantity: 1 });

    const preview = await run(tools, "previewCheckout", {});

    assert.equal(preview.needsAddress, true);
    assert.match(preview.error, /No saved delivery address/);
  });

  test("says so before ordering more than 20 pieces", async () => {
    const { cookie, userId } = await signedInCustomer();
    await addAddress(cookie);
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 50 });
    const tart = await addProduct({ name: "Egg Tart", price: "40.00", stock: 50 });
    const preview = (cakes: number, tarts: number) =>
      run(customerTools(userId), "previewCheckout", {
        items: [
          { productId: cake.id, quantity: cakes },
          { productId: tart.id, quantity: tarts },
        ],
      });

    assert.equal((await preview(10, 10)).error, undefined);
    assert.match((await preview(12, 12)).error, /up to 20 pieces in total/);
    await placeOrder(cookie, cake.id, 15);
    assert.match((await preview(3, 3)).error, /so you can order up to 5 more/);
  });

  test("places the previewed order and takes the stock", async () => {
    const { cookie, userId } = await signedInCustomer();
    const addressId = await addAddress(cookie);
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });

    const result = await run(customerTools(userId), "placeOrder", {
      items: [{ productId: cake.id, name: "Ube Cake", quantity: 2 }],
      addressId,
      recipientName: "Maria Santos",
      city: "Guindulman",
      total: 950,
    });

    assert.match(result.orderCode, /^ORD-/);
    assert.equal(result.total, 950);
    assert.equal((await findProduct(cake.id))!.stock, 3);
  });

  test("refuses when the confirmed total is no longer right", async () => {
    const { cookie, userId } = await signedInCustomer();
    const addressId = await addAddress(cookie);
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });

    const result = await run(customerTools(userId), "placeOrder", {
      items: [{ productId: cake.id, name: "Ube Cake", quantity: 2 }],
      addressId,
      recipientName: "Maria Santos",
      city: "Guindulman",
      total: 800,
    });

    assert.match(result.error, /The total is now ₱950.00/);
    assert.equal((await findProduct(cake.id))!.stock, 5);
  });

  test("refuses when a name on the confirm card doesn't match", async () => {
    const { cookie, userId } = await signedInCustomer();
    const addressId = await addAddress(cookie);
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });

    const result = await run(customerTools(userId), "placeOrder", {
      items: [{ productId: cake.id, name: "Pandan Cake", quantity: 1 }],
      addressId,
      recipientName: "Maria Santos",
      city: "Guindulman",
      total: 500,
    });

    assert.match(result.error, /don't match/);
    assert.equal((await findProduct(cake.id))!.stock, 5);
  });
});

describe("menu lookups", () => {
  test("gives 10 products, the total and a summary per category", async () => {
    for (let i = 1; i <= 12; i++) {
      await addProduct({ name: `Cake ${i}`, price: `${400 + i}.00`, stock: 5 });
    }
    await db.orm.public.Product.create({
      name: "Egg Tart",
      category: "Tarts",
      price: "65.00",
      sold: 0,
      stock: 0,
      image: "products/test.webp",
      description: "Flaky crust, creamy custard",
    });

    const result = await run(customerTools(null), "getMenu", {});

    assert.equal(result.total, 13);
    assert.equal(result.products.length, 10);
    assert.equal(result.products[0].description, undefined);
    assert.deepEqual(result.categories, [
      { category: "Tarts", count: 1, fromPrice: 65 },
      { category: "Cakes", count: 12, fromPrice: 401 },
    ]);
  });

  test("finds products by words, category and price", async () => {
    await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addProduct({ name: "Ube Cupcake", price: "70.00", stock: 5 });
    await addProduct({ name: "Chocolate Cake", price: "500.00", stock: 5 });

    const ube = await run(customerTools(null), "getMenu", { search: "ube" });
    assert.equal(ube.total, 2);

    // Products with more of the words come first
    const ubeCakes = await run(customerTools(null), "getMenu", { search: "ube cakes" });
    assert.deepEqual(
      ubeCakes.products.map(({ name }: { name: string }) => name),
      ["Ube Cupcake", "Ube Cake", "Chocolate Cake"],
    );

    const cheap = await run(customerTools(null), "getMenu", { search: "ube", maxPrice: 100 });
    assert.deepEqual(
      cheap.products.map(({ name }: { name: string }) => name),
      ["Ube Cupcake"],
    );

    const two = await run(customerTools(null), "getMenu", { limit: 2, sort: "priceHigh" });
    assert.equal(two.total, 3);
    assert.deepEqual(
      two.products.map(({ name }: { name: string }) => name),
      ["Chocolate Cake", "Ube Cake"],
    );
  });

  test("gives descriptions only for the products asked about", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addProduct({ name: "Chocolate Cake", price: "500.00", stock: 5 });

    const result = await run(customerTools(null), "getMenu", { productIds: [cake.id] });

    assert.equal(result.total, 1);
    assert.equal(result.products[0].description, "Made for the API tests");
  });

  test("filters by the shop's diet and allergen tags, untagged products last", async () => {
    await addProduct({ name: "Ube Pandan Roll", price: "450.00", stock: 5 });
    await addProduct({
      name: "Ube Pandan Nut Cake",
      price: "700.00",
      stock: 5,
      allergens: '["Milk","Tree nuts"]',
      dietTags: '["Less sugar"]',
    });
    await addProduct({
      name: "Ube Pandan Classic",
      price: "600.00",
      stock: 5,
      allergens: '["Milk","Eggs"]',
    });
    await addProduct({
      name: "Ube Pandan Chiffon",
      price: "680.00",
      stock: 5,
      allergens: '["Milk","Eggs"]',
      dietTags: '["Less sugar"]',
    });

    const result = await run(customerTools(null), "getMenu", {
      search: "ube pandan",
      dietTags: ["Less sugar"],
      avoidAllergens: ["Tree nuts"],
    });

    assert.deepEqual(result.products, [
      {
        id: result.products[0].id,
        name: "Ube Pandan Chiffon",
        category: "Cakes",
        price: 680,
        inStock: true,
        rating: { average: 0, count: 0 },
        unitsSoldThisWeek: 0,
        allergens: ["Milk", "Eggs"],
        dietTags: ["Less sugar"],
      },
      {
        id: result.products[1].id,
        name: "Ube Pandan Roll",
        category: "Cakes",
        price: 450,
        inStock: true,
        rating: { average: 0, count: 0 },
        unitsSoldThisWeek: 0,
        allergens: null,
        dietTags: [],
      },
    ]);

    // Plain lookups stay small: no tags
    const plain = await run(customerTools(null), "getMenu", { search: "ube pandan" });
    assert.equal(plain.total, 4);
    assert.equal(plain.products[0].allergens, undefined);
  });

  test("product cards show the tags only when asked", async () => {
    const cake = await addProduct({
      name: "Ube Pandan Chiffon",
      price: "680.00",
      stock: 5,
      allergens: "[]",
      dietTags: '["Less sugar"]',
    });

    const [plain] = await run(customerTools(null), "showProducts", {
      productIds: [cake.id],
    });
    assert.equal(plain.allergens, undefined);

    const [tagged] = await run(customerTools(null), "showProducts", {
      productIds: [cake.id],
      showTags: true,
    });
    assert.deepEqual(tagged.allergens, []);
    assert.deepEqual(tagged.dietTags, ["Less sugar"]);
  });
});

describe("admin: inventory", () => {
  test("lists only low stock, emptiest first, with totals", async () => {
    await addProduct({ name: "Ube Cake", price: "450.00", stock: 15 });
    await addProduct({ name: "Egg Tart", price: "65.00", stock: 8 });
    await addProduct({ name: "Pandan Cake", price: "480.00", stock: 0 });

    const result = await run(adminTools, "getInventory", { lowStockOnly: true });

    assert.equal(result.total, 2);
    assert.equal(result.outOfStock, 1);
    assert.equal(result.lowOrCritical, 1);
    assert.deepEqual(
      result.products.map(({ name }: { name: string }) => name),
      ["Pandan Cake", "Egg Tart"],
    );
  });

  test("restocks a product", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 2 });

    const result = await run(adminTools, "restockProduct", {
      productId: cake.id,
      productName: "ube cake",
      quantity: 10,
    });

    assert.deepEqual(result, { name: "Ube Cake", added: 10, stock: 12 });
  });

  test("won't restock when the name doesn't match the ID", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 2 });

    const result = await run(adminTools, "restockProduct", {
      productId: cake.id,
      productName: "Egg Tart",
      quantity: 10,
    });

    assert.match(result.error, /is Ube Cake, not Egg Tart/);
    assert.equal((await findProduct(cake.id))!.stock, 2);
  });

  test("sets the par level", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 2 });

    const result = await run(adminTools, "setParStock", {
      productId: cake.id,
      productName: "Ube Cake",
      parStock: 40,
    });

    assert.deepEqual(result, { name: "Ube Cake", parStock: 40 });
  });
});

describe("admin: orders and riders", () => {
  test("finds a delivered order from more than 90 days ago", async () => {
    const { cookie } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id);
    await db.orm.public.CustomerOrder.where({ orderId: code }).update({
      status: "Done",
      createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000),
    });

    const orders = await run(adminTools, "findOrders", { search: code });

    assert.deepEqual(
      orders.map((order: { orderId: string }) => order.orderId),
      [code],
    );
  });

  test("moves several orders at once and reports each one", async () => {
    const { cookie } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const first = await placeOrder(cookie, cake.id);
    const second = await placeOrder(cookie, cake.id);

    const { results } = await run(adminTools, "updateOrderStatus", {
      orderCodes: [first, second, "ORD-NOPE"],
      status: "Baking",
    });

    assert.deepEqual(results, [
      { orderCode: first, status: "Baking" },
      { orderCode: second, status: "Baking" },
      { orderCode: "ORD-NOPE", error: "Order not found." },
    ]);
  });

  test("lists riders and gives orders to a verified one", async () => {
    const { cookie } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id);
    const riderId = await addRider("Ramon Cruz");

    const riders = await run(adminTools, "findRiders", {});
    assert.equal(riders[0].name, "Ramon Cruz");
    assert.equal(riders[0].status, "Verified");

    const result = await run(adminTools, "assignRider", {
      orderCodes: [code],
      riderId,
      riderName: "Ramon Cruz",
    });

    assert.deepEqual(result, { orderCodes: [code], riderName: "Ramon Cruz" });
  });

  test("won't give orders to a rider who isn't verified", async () => {
    const { cookie } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id);
    const riderId = await addRider("Ramon Cruz", false);

    const result = await run(adminTools, "assignRider", {
      orderCodes: [code],
      riderId,
      riderName: "Ramon Cruz",
    });

    assert.match(result.error, /isn't verified yet/);
  });

  test("won't assign when the rider's name doesn't match the ID", async () => {
    const { cookie } = await signedInCustomer();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const code = await placeOrder(cookie, cake.id);
    const riderId = await addRider("Ramon Cruz");

    const result = await run(adminTools, "assignRider", {
      orderCodes: [code],
      riderId,
      riderName: "Jun Reyes",
    });

    assert.match(result.error, /is Ramon Cruz, not Jun Reyes/);
  });
});
