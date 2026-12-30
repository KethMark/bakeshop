// The tools Sugar can use. Customer tools act only for the signed-in
// customer (their ID comes from the session, never from the model). Tools
// that change something are confirmed by the user before they run (see
// toolApproval in sugar.service.ts) and call the same service code as the
// app's pages, so the same checks apply.
//
// Confirm cards are built from the tool's input, so tools that change
// something also take the names the card shows (a product's or rider's name,
// the order total) and refuse to run if they don't match what is saved.
// What the user confirms is then always what happens.
import { tool, type ModelMessage, type ToolSet } from "ai";
import { z } from "zod";

import { db } from "../prisma/db.js";
import {
  AdminCustomerError,
  getCustomer,
  listCustomers,
} from "./admin-customer.service.js";
import {
  AdminOrderError,
  assignRider as assignRiderToOrders,
  listOrders,
  updateOrderStatus as moveOrder,
} from "./admin-order.service.js";
import { getOverview } from "./admin-overview.service.js";
import { listAddresses } from "./address.service.js";
import * as cartService from "./cart.service.js";
import {
  CONCERN_STATUSES,
  CONCERN_TOPICS,
  ConcernError,
  concernIdFromCode,
  FOLLOW_UP_DAYS,
  listConcerns,
  listMyConcerns,
  setConcernStatus,
} from "./concern.service.js";
import * as customCakeService from "./custom-cake.service.js";
import { isDeliveryLocation } from "./delivery-locations.js";
import { restockProduct, setParStock } from "./inventory.service.js";
import { canCustomerCancel, ORDER_STATUSES } from "./order-status.js";
import * as orderService from "./order.service.js";
import { cachedProductList, type MenuProduct } from "./product-cache.service.js";
import { todaysPrices } from "./promo.service.js";
import { matchProducts } from "./product-search.service.js";
import { listReviews, ReviewError } from "./review.service.js";
import { listRiders } from "./rider.service.js";
import { getWeeklyReport } from "./weekly-report.service.js";
import { cakeDetailsSchema } from "../validators/custom-cake.validator.js";
import { ALLERGENS, DIET_TAGS } from "../validators/product.validator.js";

const MAX_ROWS = 20;

const orderCode = z.string().trim().min(1).describe('Like "ORD-2026-6DDA546EBA"');
const orderCodes = z.array(orderCode).min(1).max(MAX_ROWS);

// Names are compared loosely, so "ube cake" matches "Ube Cake"
function sameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function pesos(cents: number) {
  return cents / 100;
}

function toCents(amount: unknown) {
  return Math.round(Number(amount) * 100);
}

const productId = z.int32().positive();

// ---------------------------------------------------------------------------
// Shared by both agents

// Best sellers first by default; the menu itself comes newest first
const menuOrder = {
  bestSellers: (a: MenuProduct, b: MenuProduct) => b.soldThisWeek - a.soldThisWeek,
  rating: (a: MenuProduct, b: MenuProduct) => b.rating.average - a.rating.average,
  priceLow: (a: MenuProduct, b: MenuProduct) => a.price - b.price,
  priceHigh: (a: MenuProduct, b: MenuProduct) => b.price - a.price,
  newest: () => 0,
};

const getMenu = tool({
  description:
    "Looks up products. Returns total (how many match), categories (the whole menu's count and lowest price per category) and up to limit matching products with ID, category, price, stock, rating and units sold (not orders) in the last 7 days. While a promo lowers a price, sale has the regular price and percent off. Descriptions (ingredients, size, servings) come only with productIds. Allergens and diet tags come with productIds, avoidAllergens or dietTags: allergens null means the shop hasn't filled them in, [] means none of the listed allergens. Products the shop hasn't tagged are listed after the ones that match.",
  inputSchema: z.object({
    category: z.enum(["Cakes", "Cupcakes", "Tarts", "Seasonal"]).nullish(),
    search: z
      .string()
      .trim()
      .max(100)
      .nullish()
      .describe('Words to find in names and descriptions, like "ube" or "chocolate birthday"'),
    maxPrice: z.number().positive().nullish().describe("In pesos"),
    sort: z
      .enum(["bestSellers", "rating", "priceLow", "priceHigh", "newest"])
      .nullish()
      .describe("Default: best match when searching, otherwise bestSellers"),
    limit: z.int().min(1).max(MAX_ROWS).nullish().describe("Default 10"),
    productIds: z
      .array(productId)
      .min(1)
      .max(5)
      .nullish()
      .describe("Only these products, with their descriptions"),
    avoidAllergens: z
      .array(z.enum(ALLERGENS))
      .min(1)
      .nullish()
      .describe("Leave out products the shop says contain any of these"),
    dietTags: z
      .array(z.enum(DIET_TAGS))
      .min(1)
      .nullish()
      .describe("Only products the shop tagged with all of these"),
  }),
  execute: async ({
    category,
    search,
    maxPrice,
    sort,
    limit,
    productIds,
    avoidAllergens,
    dietTags,
  }) => {
    const menu = await cachedProductList();
    const found = productIds
      ? menu.filter((product) => productIds.includes(product.id))
      : search
        ? matchProducts(menu, search)
        : menu;
    // Products the shop hasn't checked stay in, after the ones that match,
    // so Sugar can say their info isn't available instead of leaving them out
    const allergensMatch = (product: MenuProduct) =>
      !avoidAllergens ||
      (product.allergens !== null &&
        !avoidAllergens.some((name) => product.allergens?.includes(name)));
    const dietMatch = (product: MenuProduct) =>
      !dietTags || dietTags.every((tag) => product.dietTags.includes(tag));
    const tagsMatch = (product: MenuProduct) =>
      allergensMatch(product) && dietMatch(product);
    const withTags = Boolean(productIds || avoidAllergens || dietTags);
    const matches = found
      .filter(
        (product) =>
          (!category || product.category === category) &&
          (!maxPrice || product.price <= maxPrice) &&
          (allergensMatch(product) || product.allergens === null) &&
          (dietMatch(product) ||
            (product.allergens === null && product.dietTags.length === 0)),
      )
      .sort(sort || !search ? menuOrder[sort ?? "bestSellers"] : () => 0)
      .sort((a, b) => Number(tagsMatch(b)) - Number(tagsMatch(a)));

    return {
      total: matches.length,
      categories: [...new Set(menu.map((product) => product.category))].map(
        (name) => {
          const inCategory = menu.filter((product) => product.category === name);
          return {
            category: name,
            count: inCategory.length,
            fromPrice: Math.min(...inCategory.map((product) => product.price)),
          };
        },
      ),
      products: matches.slice(0, limit ?? 10).map((product) => ({
        id: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        ...(product.sale && { sale: product.sale }),
        inStock: product.stock > 0,
        rating: product.rating,
        unitsSoldThisWeek: product.soldThisWeek,
        ...(productIds && { description: product.description }),
        ...(withTags && {
          allergens: product.allergens,
          dietTags: product.dietTags,
        }),
      })),
    };
  },
});

const getProductReviews = tool({
  description:
    "A product's average rating and its 10 newest reviews: reviewer (first name and last initial), rating 1-5, comment and date. Use the product ID from getMenu.",
  inputSchema: z.object({ productId }),
  execute: async ({ productId }) => {
    try {
      const { average, count, reviews } = await listReviews(productId);
      return {
        average,
        count,
        reviews: reviews.map(({ name, rating, comment, createdAt }) => ({
          name,
          rating,
          comment,
          createdAt,
        })),
      };
    } catch (error) {
      if (error instanceof ReviewError) return { error: error.message };
      throw error;
    }
  },
});

const getDeliveryFee = tool({
  description:
    "Delivery fee in pesos for an order subtotal (the items only, before delivery).",
  inputSchema: z.object({ subtotal: z.number().nonnegative() }),
  execute: async ({ subtotal }) => ({
    deliveryFee: Number(
      orderService.calculateShippingFee(Math.round(subtotal * 100)),
    ),
  }),
});

const showProducts = tool({
  description:
    "Show product cards with photos to the customer. Use it whenever you suggest products or the customer asks to see a product or its photo, with IDs from getMenu.",
  inputSchema: z.object({
    productIds: z.array(productId).min(1).max(4),
    showTags: z
      .boolean()
      .nullish()
      .describe("True when the customer mentioned allergies, health or diet: the cards show the shop's allergen and diet tags"),
  }),
  execute: async ({ productIds, showTags }) => {
    const products = await cachedProductList();

    return productIds
      .map((id) => products.find((product) => product.id === id))
      .filter((product) => product !== undefined)
      .map((product) => ({
        id: product.id,
        name: product.name,
        price: product.price,
        sale: product.sale,
        inStock: product.stock > 0,
        rating: product.rating,
        image: product.image,
        ...(showTags && {
          allergens: product.allergens,
          dietTags: product.dietTags,
        }),
      }));
  },
});

// ---------------------------------------------------------------------------
// Customer tools, for one signed-in customer (or none)

const signedOut = { signedIn: false as const };

// The newest photo the customer sent in this chat. Only photos sent with a
// message (data URLs) are read, never links.
function latestPhoto(messages: ModelMessage[]) {
  for (const message of messages.toReversed()) {
    if (message.role !== "user" || typeof message.content === "string") continue;
    for (const part of message.content.toReversed()) {
      if (part.type !== "file" || !part.mediaType.startsWith("image")) continue;
      const data = part.data;
      if (typeof data === "object" && "type" in data && data.type === "url") {
        if (data.url.protocol !== "data:") continue;
        return Buffer.from(data.url.href.split(",")[1] ?? "", "base64");
      }
    }
  }
  return null;
}

const cakeDetails = cakeDetailsSchema.describe(
  'needBy is when the customer needs it, like "2026-12-20T15:00:00+08:00".',
);

type CheckoutLine = { productId: number; quantity: number };

// What an order would cost right now: the lines priced at today's prices,
// the delivery fee and the address it goes to. Used to show the customer a
// summary, and again before placing the order to check that the total they
// confirmed still holds.
async function priceCheckout(
  userId: string,
  lines: CheckoutLine[] | null | undefined,
  addressId: number | null | undefined,
) {
  const [cart, addresses, priceToday] = await Promise.all([
    cartService.listCartItems(userId),
    listAddresses(userId),
    todaysPrices(),
  ]);

  // Without a list, the items ticked in the cart like the checkout page, or
  // the whole cart when none are ticked
  const ticked = cart.filter((item) => item.selected);
  const wanted =
    lines && lines.length > 0
      ? lines
      : (ticked.length > 0 ? ticked : cart).map(({ productId, quantity }) => ({
          productId,
          quantity,
        }));
  if (wanted.length === 0) {
    return { error: "There's nothing to order yet. The cart is empty." };
  }
  if (new Set(wanted.map((line) => line.productId)).size !== wanted.length) {
    return { error: "List each product once." };
  }

  const customer = await cartService.findCustomer(userId);
  const problem =
    customer && (await orderService.codProblem(db, customer.id, wanted));
  if (problem) return { error: problem };

  const address = addressId
    ? addresses.find((saved) => saved.id === addressId)
    : addresses[0];
  if (addresses.length === 0) {
    // The app shows an Add address button under Sugar's reply for this
    return {
      error:
        "No saved delivery address yet. The customer can add one with the Add address button under your reply.",
      needsAddress: true as const,
    };
  }
  if (!address) {
    return { error: "That address isn't one of the customer's saved addresses." };
  }
  if (!address.recipientName) {
    return {
      error:
        "This address has no recipient name. Edit it on the checkout page first.",
    };
  }
  if (!isDeliveryLocation(address)) {
    return {
      error:
        "We only deliver within Bohol for now. Choose a Bohol address or edit this one on the checkout page.",
    };
  }

  const items: {
    productId: number;
    name: string;
    price: number;
    quantity: number;
    subtotal: number;
  }[] = [];
  let subtotalCents = 0;
  for (const { productId, quantity } of wanted) {
    const product = await cartService.findProduct(productId);
    if (!product) return { error: "A product in this order wasn't found." };
    if (product.stock < quantity) {
      return {
        error:
          product.stock === 0
            ? `${product.name} is sold out.`
            : `Only ${product.stock} ${product.name} left.`,
      };
    }
    const { price } = priceToday(product);
    const lineCents = toCents(price) * quantity;
    subtotalCents += lineCents;
    items.push({
      productId,
      name: product.name,
      price,
      quantity,
      subtotal: pesos(lineCents),
    });
  }

  const deliveryFeeCents = toCents(
    orderService.calculateShippingFee(subtotalCents),
  );

  return {
    items,
    subtotal: pesos(subtotalCents),
    deliveryFee: pesos(deliveryFeeCents),
    total: pesos(subtotalCents + deliveryFeeCents),
    paymentMethod: "Cash on delivery" as const,
    address: {
      id: address.id,
      label: address.label,
      recipientName: address.recipientName,
      street: address.street,
      barangay: address.barangay,
      city: address.city,
    },
  };
}

const checkoutLines = z
  .array(z.object({ productId, quantity: z.int32().positive().max(99) }))
  .max(MAX_ROWS);

export function customerTools(userId: string | null): ToolSet {
  // The customer's order by its code, or null
  async function findMyOrder(code: string) {
    if (!userId) return null;
    const customer = await cartService.findCustomer(userId);
    if (!customer) return null;
    return db.orm.public.CustomerOrder.where({
      orderId: code.trim(),
      customerId: customer.id,
    }).first();
  }

  return {
    getMenu,
    getProductReviews,
    getDeliveryFee,
    showProducts,

    viewCart: tool({
      description:
        "The customer's cart: each item's product ID, name, price, quantity, whether it's ticked for checkout, and subtotal, plus the items total (before delivery). The app shows it as a table.",
      inputSchema: z.object({}),
      execute: async () => {
        if (!userId) return signedOut;

        const [rows, priceToday] = await Promise.all([
          cartService.listCartItems(userId),
          todaysPrices(),
        ]);
        const items = rows.flatMap(
          ({ product, productId, quantity, selected }) => {
            if (!product) return [];
            const { price } = priceToday(product);
            return [
              {
                productId,
                name: product.name,
                price,
                quantity,
                selected,
                subtotal: price * quantity,
              },
            ];
          },
        );
        const total = items.reduce((sum, item) => sum + item.subtotal, 0);

        return { signedIn: true as const, items, total };
      },
    }),

    addToCart: tool({
      description:
        "Add a product to the customer's cart, on top of any already there. Only call it after the customer clearly says yes. Use the product ID from getMenu.",
      inputSchema: z.object({
        productId,
        quantity: z.int32().positive().max(99),
      }),
      execute: async ({ productId, quantity }) => {
        if (!userId) return signedOut;

        const [item, product] = await Promise.all([
          cartService.addToCart(userId, productId, quantity),
          cartService.findProduct(productId),
        ]);

        if (!product)
          return { signedIn: true as const, error: "Product not found." };
        if (!item) {
          return {
            signedIn: true as const,
            error:
              product.stock <= 0
                ? "This product is sold out."
                : "There isn't enough stock to add that many.",
          };
        }
        return {
          signedIn: true as const,
          name: product.name,
          quantity: item.quantity,
        };
      },
    }),

    updateCartQuantity: tool({
      description:
        "Set how many of a product are in the customer's cart. Only after the customer asks.",
      inputSchema: z.object({
        productId,
        quantity: z.int32().positive().max(99),
      }),
      execute: async ({ productId, quantity }) => {
        if (!userId) return signedOut;

        const [product, customer] = await Promise.all([
          cartService.findProduct(productId),
          cartService.findCustomer(userId),
        ]);

        if (!product)
          return { signedIn: true as const, error: "Product not found." };
        if (quantity > product.stock) {
          return {
            signedIn: true as const,
            error: "Not enough stock for that quantity.",
          };
        }

        const item = customer
          ? await cartService.updateCartItem(customer.id, productId, {
              quantity,
            })
          : null;
        if (!item)
          return {
            signedIn: true as const,
            error: "That item isn't in the cart.",
          };

        return {
          signedIn: true as const,
          name: product.name,
          quantity: item.quantity,
        };
      },
    }),

    removeFromCart: tool({
      description:
        "Remove a product from the customer's cart. Only after the customer asks.",
      inputSchema: z.object({ productId }),
      execute: async ({ productId }) => {
        if (!userId) return signedOut;

        const [product, customer] = await Promise.all([
          cartService.findProduct(productId),
          cartService.findCustomer(userId),
        ]);
        const item = customer
          ? await cartService.removeCartItem(customer.id, productId)
          : null;
        if (!item)
          return {
            signedIn: true as const,
            error: "That item isn't in the cart.",
          };

        return {
          signedIn: true as const,
          name: product?.name ?? "Item",
          quantity: 0,
        };
      },
    }),

    getMyOrders: tool({
      description:
        "The customer's orders, newest first (up to 10): order code, status, date, items, total with delivery, whether it still has to be paid online, where it's going, the rider's first name, whether the rider is near (about 500 m away), and whether the customer can still cancel it. The app shows them as order cards with a live map for orders on the way, so don't list them again. Use show \"active\" for orders not yet delivered or cancelled.",
      inputSchema: z.object({ show: z.enum(["active", "all"]).nullish() }),
      execute: async ({ show }) => {
        if (!userId) return signedOut;

        const orders = await orderService.listMyOrders(userId);
        const shown =
          show === "active"
            ? orders.filter(
                (order) => order.status !== "Done" && order.status !== "Cancelled",
              )
            : orders;
        return {
          signedIn: true as const,
          totalOrders: orders.length,
          orders: shown.slice(0, 10).map((order) => ({
            orderCode: order.orderId,
            status: order.status,
            createdAt: order.createdAt,
            items: order.items.map(({ name, quantity }) => ({
              name,
              quantity,
            })),
            total: order.total,
            awaitingPayment: !!order.payment?.checkoutUrl,
            deliverTo: order.delivery && {
              recipientName: order.delivery.recipientName,
              city: order.delivery.city,
            },
            riderFirstName: order.delivery?.rider?.firstName ?? null,
            riderNear: order.delivery?.riderNear ?? false,
            canCancel: canCustomerCancel(order.status),
          })),
        };
      },
    }),

    cancelMyOrder: tool({
      description:
        'Cancel one or more of the customer\'s orders. Only orders still "In process" can be cancelled. Each order is cancelled on its own, so some may fail. The customer confirms before it runs. Use order codes from getMyOrders.',
      inputSchema: z.object({
        orderCodes: z.array(orderCode).min(1).max(10),
      }),
      execute: async ({ orderCodes }) => {
        if (!userId) return signedOut;

        const results: (
          | { orderCode: string; status: string }
          | { orderCode: string; error: string }
        )[] = [];
        for (const code of orderCodes) {
          const order = await findMyOrder(code);
          if (!order) {
            results.push({ orderCode: code, error: "Order not found." });
            continue;
          }
          try {
            const cancelled = await orderService.cancelMyOrder(userId, order.id);
            results.push({
              orderCode: cancelled.orderId,
              status: cancelled.status,
            });
          } catch (error) {
            if (!(error instanceof orderService.OrderError)) throw error;
            results.push({ orderCode: code, error: error.message });
          }
        }
        return { signedIn: true as const, results };
      },
    }),

    getMyAddresses: tool({
      description:
        "The customer's saved delivery addresses, default first, with ID, label, recipient, street, barangay, city and whether we deliver there. New addresses need a map pin, so they're added on the checkout page.",
      inputSchema: z.object({}),
      execute: async () => {
        if (!userId) return signedOut;

        const addresses = await listAddresses(userId);
        return {
          signedIn: true as const,
          addresses: addresses.map((address) => ({
            id: address.id,
            label: address.label,
            recipientName: address.recipientName,
            street: address.street,
            barangay: address.barangay,
            city: address.city,
            isDefault: address.isDefault,
            canDeliver:
              !!address.recipientName && isDeliveryLocation(address),
          })),
        };
      },
    }),

    previewCheckout: tool({
      description:
        "Price an order before placing it: items at today's prices, delivery fee, total and the delivery address. The app shows it as a summary. Without items, uses the items ticked in the cart, or the whole cart if none are ticked. Without an address, uses the default one.",
      inputSchema: z.object({
        items: checkoutLines.nullish(),
        addressId: z.int32().positive().nullish(),
      }),
      execute: async ({ items, addressId }) => {
        if (!userId) return signedOut;
        return {
          signedIn: true as const,
          ...(await priceCheckout(userId, items, addressId)),
        };
      },
    }),

    draftCustomCake: tool({
      description: `Fill in a custom cake request from the photo the customer sent (or from what they described) and save it as a draft. Returns the draft's code, price estimate and a link that opens it on the Custom cake page. The app shows it as a card. Price list: sizes ${customCakeService.CAKE_SIZES.map((s) => `"${s.id}" ${s.label}, serves ${s.serves}, ₱${s.price}`).join("; ")}. Flavors: ${customCakeService.CAKE_FLAVORS.join(", ")}. Frostings: ${customCakeService.CAKE_FROSTINGS.map((f) => `${f.id} +₱${f.price}`).join(", ")}. Each decoration adds ₱${customCakeService.DECORATION_PRICE.low} to ₱${customCakeService.DECORATION_PRICE.high}. The earliest date is ${customCakeService.cakeOptions().earliestDay}.`,
      inputSchema: z.object({
        details: cakeDetails,
        sugarNotes: z
          .string()
          .max(400)
          .describe("One or two friendly sentences on what you see in the photo"),
      }),
      execute: async ({ details, sugarNotes }, { messages }) => {
        if (!userId) return signedOut;
        try {
          const draft = await customCakeService.createDraft(
            userId,
            latestPhoto(messages),
            { details, sugarNotes },
          );
          return {
            signedIn: true as const,
            ...draft,
            link: `/custom-cake?draft=${draft.code}`,
          };
        } catch (error) {
          if (error instanceof customCakeService.CustomCakeError)
            return { signedIn: true as const, error: error.message };
          throw error;
        }
      },
    }),

    draftConcern: tool({
      description:
        "Fill in the shop's contact form for the customer. The app shows it as a card; the customer checks it, adds a photo if needed and taps Send. Nothing is sent by this tool.",
      inputSchema: z.object({
        topic: z.enum(CONCERN_TOPICS),
        order: orderCode.nullable().describe("The order it's about, or null"),
        message: z
          .string()
          .max(1000)
          .describe("The concern in the customer's own words, as they'd write it"),
      }),
      execute: async (draft) => {
        if (!userId) return signedOut;
        return { signedIn: true as const, ...draft };
      },
    }),

    getMyConcerns: tool({
      description:
        "The customer's own concerns (messages to the shop), newest first: code, topic, status (New, In progress or Resolved), their message, order code, when they sent it and last wrote, how many follow-ups, and followUpFrom: when they may follow up on an open one (null once resolved). The app shows them as a card.",
      inputSchema: z.object({}),
      execute: async () => {
        if (!userId) return signedOut;
        return { signedIn: true as const, concerns: await listMyConcerns(userId) };
      },
    }),

    draftFollowUp: tool({
      description: `Fill in a follow-up on one of the customer's open concerns that got no reply, ${FOLLOW_UP_DAYS} or more days after they last wrote. The app shows the follow-up form; the customer checks it and taps Send. Nothing is sent by this tool. If it's too soon it returns followUpFrom instead and no form is shown.`,
      inputSchema: z.object({
        code: z.string().describe('Like "C-1024"'),
        message: z
          .string()
          .max(1000)
          .describe(
            'Starts "Following up on C-1024 from Dec 17. I haven\'t received a response yet." then anything new, in the customer\'s words',
          ),
      }),
      execute: async ({ code, message }) => {
        if (!userId) return signedOut;
        const id = concernIdFromCode(code);
        const concern = (await listMyConcerns(userId)).find((c) => c.id === id);
        if (!concern) return { signedIn: true as const, error: "Concern not found." };
        if (!concern.followUpFrom) {
          return {
            signedIn: true as const,
            error: `${concern.code} is resolved. Use draftConcern for a new message.`,
          };
        }
        if (concern.followUpFrom.getTime() > Date.now()) {
          return {
            signedIn: true as const,
            tooSoon: true as const,
            code: concern.code,
            lastSentAt: concern.lastSentAt,
            followUpFrom: concern.followUpFrom,
          };
        }
        return {
          signedIn: true as const,
          id: concern.id,
          code: concern.code,
          topic: concern.topic,
          order: concern.order,
          sentAt: concern.createdAt,
          message,
        };
      },
    }),

    sendCustomCakeRequest: tool({
      description:
        "Send a custom cake request to the shop. The customer confirms before it runs. Pass the draft's code (or null without a draft) and the final details; the flavor and date are needed. The shop replies with a price on My orders, and the cake is only ordered once the customer accepts it.",
      inputSchema: z.object({
        code: z.string().nullable(),
        details: cakeDetails,
      }),
      execute: async ({ code, details }) => {
        if (!userId) return signedOut;
        try {
          const sent = await customCakeService.sendRequest(
            userId,
            details,
            code,
          );
          return { signedIn: true as const, code: sent.code };
        } catch (error) {
          if (error instanceof customCakeService.CustomCakeError)
            return { signedIn: true as const, error: error.message };
          throw error;
        }
      },
    }),

    placeOrder: tool({
      description:
        "Place the order shown by previewCheckout, paid cash on delivery. The customer confirms before it runs. Pass the same items (with their names), address and total as the preview. If prices changed since, it fails and you should preview again.",
      inputSchema: z.object({
        items: z
          .array(
            z.object({
              productId,
              name: z.string(),
              quantity: z.int32().positive().max(99),
            }),
          )
          .min(1)
          .max(MAX_ROWS),
        addressId: z.int32().positive(),
        recipientName: z.string(),
        city: z.string(),
        total: z.number().nonnegative(),
      }),
      execute: async ({ items, addressId, recipientName, city, total }) => {
        if (!userId) return signedOut;

        // Check what the customer confirmed against today's prices
        const quote = await priceCheckout(userId, items, addressId);
        if ("error" in quote) return { signedIn: true as const, ...quote };

        const namesMatch = items.every((line) =>
          quote.items.some(
            (priced) =>
              priced.productId === line.productId &&
              sameName(priced.name, line.name),
          ),
        );
        if (
          !namesMatch ||
          !sameName(quote.address.recipientName ?? "", recipientName) ||
          !sameName(quote.address.city, city)
        ) {
          return {
            signedIn: true as const,
            error:
              "The order details don't match the saved ones. Preview the order again.",
          };
        }
        if (toCents(total) !== toCents(quote.total)) {
          return {
            signedIn: true as const,
            error: `The total is now ₱${quote.total.toFixed(2)}. Preview the order again and show the customer the new total.`,
          };
        }

        try {
          const placed = await orderService.placeOrder(
            userId,
            items.map(({ productId, quantity }) => ({ productId, quantity })),
            addressId,
            "cod",
          );
          return {
            signedIn: true as const,
            orderCode: placed.orderId,
            total: quote.total,
          };
        } catch (error) {
          if (error instanceof orderService.OrderError)
            return { signedIn: true as const, error: error.message };
          throw error;
        }
      },
    }),
  };
}

// ---------------------------------------------------------------------------
// Admin tools

// Order row IDs for order codes, or the first code that wasn't found
async function orderIdsFor(codes: string[]) {
  const ids: number[] = [];
  for (const code of codes) {
    const order = await db.orm.public.CustomerOrder.where({
      orderId: code.trim(),
    }).first();
    if (!order) return { missing: code.trim() };
    ids.push(order.id);
  }
  return { ids };
}

// The product for an ID, if its name is the one the admin was shown
async function namedProduct(id: number, name: string) {
  const product = await cartService.findProduct(id);
  if (!product) return { error: "Product not found." };
  if (!sameName(product.name, name)) {
    return {
      error: `Product ${id} is ${product.name}, not ${name}. Check the inventory again.`,
    };
  }
  return { product };
}

export const adminTools: ToolSet = {
  getMenu,
  getDeliveryFee,
  getProductReviews,

  getShopOverview: tool({
    description:
      "This month's sales (delivered orders only), orders, new and returning customers compared with last month, sales and orders per day for the last 14 days, and this week's best sellers.",
    inputSchema: z.object({}),
    execute: async () => {
      const { stats, daily, topProducts } = await getOverview();
      return { stats, last14Days: daily.slice(-14), topProducts };
    },
  }),

  findCustomers: tool({
    description:
      "Customers, newest first, with ID, name, email, number of orders, total spent (delivered orders), join date and last order date. Optionally search by part of a name or email.",
    inputSchema: z.object({ search: z.string().nullish() }),
    execute: async ({ search }) => {
      const query = search?.trim().toLowerCase();
      const customers = await listCustomers();

      return (
        customers
          .filter(
            (customer) =>
              !query ||
              customer.name.toLowerCase().includes(query) ||
              customer.email.toLowerCase().includes(query),
          )
          .slice(0, MAX_ROWS)
          // Addresses only come from getCustomerDetails
          .map(({ address, ...customer }) => customer)
      );
    },
  }),

  getCustomerDetails: tool({
    description:
      "Everything about one customer: stats, all orders, saved addresses with phone numbers, reviews and cart. Use the ID from findCustomers.",
    inputSchema: z.object({ customerId: z.string() }),
    execute: async ({ customerId }) => {
      try {
        return await getCustomer(customerId);
      } catch (error) {
        if (error instanceof AdminCustomerError)
          return { error: error.message };
        throw error;
      }
    },
  }),

  findOrders: tool({
    description:
      "Orders, newest first, with order code, status, customer, recipient, city, rider, items and total. Optionally filter by status and search by part of an order code, customer name, recipient, city or rider name.",
    inputSchema: z.object({
      status: z.enum(ORDER_STATUSES).nullish(),
      search: z.string().nullish(),
    }),
    execute: async ({ status, search }) => {
      const query = search?.trim().toLowerCase();
      // Every order, so Sugar can still find older ones by code or name
      const orders = await listOrders({ all: true });

      return orders
        .filter(
          (order) =>
            (!status || order.status === status) &&
            (!query ||
              [
                order.orderId,
                order.customerName,
                order.recipientName,
                order.city,
                order.rider?.name,
              ].some((value) => value?.toLowerCase().includes(query))),
        )
        .slice(0, MAX_ROWS)
        .map(({ id, latitude, longitude, rider, ...order }) => ({
          ...order,
          rider: rider && { id: rider.id, name: rider.name },
        }));
    },
  }),

  getInventory: tool({
    description:
      'Products with ID, stock, par stock and total units sold, plus how many products match, are out of stock and are at Low stock or Critical. The dashboard calls stock "Out of stock" at 0, "Critical" at or below a quarter of par, and "Low stock" at or below half of par.',
    inputSchema: z.object({
      search: z.string().trim().max(100).nullish().describe("Words in the product's name or description"),
      lowStockOnly: z
        .boolean()
        .nullish()
        .describe("Only products at or below half of par, emptiest first"),
      limit: z.int().min(1).max(50).nullish().describe("Default 20"),
    }),
    execute: async ({ search, lowStockOnly, limit }) => {
      const products = await db.orm.public.Product.where({
        customCake: false,
      })
        .orderBy((product) => product.id.desc())
        .all();
      const found = search ? matchProducts(products, search) : products;
      const matches = lowStockOnly
        ? found
            .filter((product) => product.stock <= product.parStock / 2)
            .sort((a, b) => a.stock / a.parStock - b.stock / b.parStock)
        : found;

      return {
        total: matches.length,
        outOfStock: matches.filter((product) => product.stock === 0).length,
        lowOrCritical: matches.filter(
          (product) => product.stock > 0 && product.stock <= product.parStock / 2,
        ).length,
        products: matches.slice(0, limit ?? 20).map((product) => ({
          id: product.id,
          name: product.name,
          category: product.category,
          stock: product.stock,
          parStock: product.parStock,
          totalSold: product.sold,
        })),
      };
    },
  }),

  getWeeklyReport: tool({
    description:
      "Last week's report, the same one the Weekly report page shows: the week's stats next to the week before, units per product, reviews, and Sugar's summary, review themes and plan for this week (each step with done), plus how the plan before went.",
    inputSchema: z.object({}),
    execute: () => getWeeklyReport(),
  }),

  restockProduct: tool({
    description:
      "Add units to a product's stock (1 to 1000 at a time). The admin confirms before it runs. Use the ID and exact name from getInventory.",
    inputSchema: z.object({
      productId,
      productName: z.string(),
      quantity: z.int32().min(1).max(1000),
    }),
    execute: async ({ productId, productName, quantity }) => {
      const found = await namedProduct(productId, productName);
      if ("error" in found) return found;

      const product = await restockProduct(productId, quantity);
      if (!product) return { error: "Product not found." };
      return { name: product.name, added: quantity, stock: product.stock };
    },
  }),

  setParStock: tool({
    description:
      "Set a product's par level, its full stock (1 to 10000). Low and Critical stock are measured against it. The admin confirms before it runs. Use the ID and exact name from getInventory.",
    inputSchema: z.object({
      productId,
      productName: z.string(),
      parStock: z.int32().min(1).max(10000),
    }),
    execute: async ({ productId, productName, parStock }) => {
      const found = await namedProduct(productId, productName);
      if ("error" in found) return found;

      const product = await setParStock(productId, parStock);
      if (!product) return { error: "Product not found." };
      return { name: product.name, parStock: product.parStock };
    },
  }),

  findRiders: tool({
    description:
      'Every rider with ID, name, status ("Verified" riders can take orders), number of open orders, cities they are delivering to now, deliveries today, and when their location was last updated.',
    inputSchema: z.object({}),
    execute: async () => {
      const riders = await listRiders();
      return riders.map((rider) => ({
        id: rider.id,
        name: rider.name,
        status: rider.status,
        openOrders: rider.assigned,
        deliveringTo: rider.deliveringTo,
        deliveredToday: rider.deliveredToday,
        locationUpdatedAt: rider.location?.updatedAt ?? null,
      }));
    },
  }),

  assignRider: tool({
    description:
      "Give one or more orders to a rider, or take the rider off them (riderId and riderName null). Only Verified riders can take orders, and Done or Cancelled orders keep their rider. All or nothing. The admin confirms before it runs. Use the ID and exact name from findRiders and order codes from findOrders.",
    inputSchema: z.object({
      orderCodes,
      riderId: z.string().nullable(),
      riderName: z.string().nullable(),
    }),
    execute: async ({ orderCodes, riderId, riderName }) => {
      if (riderId) {
        const rider = await db.orm.public.User.where({
          id: riderId,
          role: "RIDER",
        }).first();
        if (!rider) return { error: "That rider wasn't found." };
        if (!riderName || !sameName(rider.name, riderName)) {
          return {
            error: `That rider is ${rider.name}, not ${riderName ?? "nobody"}. Check the riders again.`,
          };
        }
      }

      const found = await orderIdsFor(orderCodes);
      if ("missing" in found) return { error: `${found.missing} wasn't found.` };

      try {
        const result = await assignRiderToOrders(found.ids, riderId);
        return { orderCodes, riderName: result.riderName };
      } catch (error) {
        if (error instanceof AdminOrderError) return { error: error.message };
        throw error;
      }
    },
  }),

  updateOrderStatus: tool({
    description:
      'Move one or more orders to a later status (Baking, Out for delivery, or Done when delivered), or cancel them (Cancelled puts the items back in stock). Done and Cancelled orders can\'t change. Each order is changed on its own, so some may fail. The admin confirms before it runs. Use order codes from findOrders.',
    inputSchema: z.object({
      orderCodes,
      status: z.enum(ORDER_STATUSES).describe("The new status"),
    }),
    execute: async ({ orderCodes, status }) => {
      const results: (
        | { orderCode: string; status: string }
        | { orderCode: string; error: string }
      )[] = [];

      for (const code of orderCodes) {
        const order = await db.orm.public.CustomerOrder.where({
          orderId: code.trim(),
        }).first();
        if (!order) {
          results.push({ orderCode: code, error: "Order not found." });
          continue;
        }

        try {
          const updated = await moveOrder(order.id, status);
          results.push({ orderCode: updated.orderId, status: updated.status });
        } catch (error) {
          if (!(error instanceof AdminOrderError)) throw error;
          results.push({ orderCode: code, error: error.message });
        }
      }

      return { results };
    },
  }),
};

// Concerns from the contact form and Sugar. Built per request like the
// customer tools, so resolving records the signed-in admin (from the
// session, never from the model).
export function concernTools(adminId: string): ToolSet {
  const concernCodes = z
    .array(
      z.object({
        code: z.string().describe('Like "C-1024"'),
        customerName: z.string().describe("Exactly as findConcerns shows it"),
      }),
    )
    .min(1)
    .max(MAX_ROWS);

  return {
    findConcerns: tool({
      description:
        "Customer concerns from the contact form and Sugar, newest first: code, topic, status, the customer's message, customer name, ID and reply email, order code, the reported review, whether a photo was added, and when it was received and resolved. Optionally filter by status and search by part of a code, customer name, email or order code.",
      inputSchema: z.object({
        status: z.enum(CONCERN_STATUSES).nullish(),
        search: z.string().nullish(),
      }),
      execute: async ({ status, search }) => {
        const query = search?.trim().toLowerCase();
        const concerns = (await listConcerns()).filter(
          (concern) =>
            (!status || concern.status === status) &&
            (!query ||
              [
                concern.code,
                concern.customer.name,
                concern.customer.email,
                concern.order ?? "",
              ].some((field) => field.toLowerCase().includes(query))),
        );
        return {
          total: concerns.length,
          concerns: concerns
            .slice(0, MAX_ROWS)
            .map(({ photo, ...concern }) => ({ ...concern, hasPhoto: !!photo })),
        };
      },
    }),

    setConcernStatus: tool({
      description:
        "Move one or more concerns to New, In progress or Resolved. Reopening a resolved concern is In progress. The customer isn't emailed. Each concern is changed on its own, so some may fail. The admin confirms before it runs. Use codes and exact customer names from findConcerns.",
      inputSchema: z.object({
        concerns: concernCodes,
        status: z.enum(CONCERN_STATUSES).describe("The new status"),
      }),
      execute: async ({ concerns, status }) => {
        const saved = await listConcerns();
        const results: (
          | { code: string; status: string }
          | { code: string; error: string }
        )[] = [];

        for (const { code, customerName } of concerns) {
          const id = concernIdFromCode(code);
          const concern = saved.find((candidate) => candidate.id === id);
          if (!id || !concern) {
            results.push({ code, error: "Concern not found." });
            continue;
          }
          if (!sameName(concern.customer.name, customerName)) {
            results.push({
              code,
              error: `${concern.code} is from ${concern.customer.name}, not ${customerName}. Check the concerns again.`,
            });
            continue;
          }

          try {
            await setConcernStatus(id, status, adminId);
            results.push({ code: concern.code, status });
          } catch (error) {
            if (!(error instanceof ConcernError)) throw error;
            results.push({ code, error: error.message });
          }
        }

        return { results };
      },
    }),

    draftConcernReply: tool({
      description:
        "Show the admin a draft email reply to a concern. The app shows it as a card with a button that opens the admin's own email app, filled in. Nothing is sent by this tool, and Sugar can't email customers. Pass only the body, from the greeting to the sign-off \"Thank you, Whiskly Bakeshop\"; the subject and the customer's quoted message are added for you.",
      inputSchema: z.object({
        code: z.string().describe('Like "C-1024"'),
        reply: z.string().max(2000),
      }),
      execute: async ({ code, reply }) => {
        const id = concernIdFromCode(code);
        const concern = id
          ? (await listConcerns()).find((candidate) => candidate.id === id)
          : undefined;
        if (!concern) return { error: "Concern not found." };
        const { photo, review, ...draft } = concern;
        return { ...draft, reply };
      },
    }),
  };
}

// The tools the user confirms before they run
export const customerApprovals = {
  cancelMyOrder: "user-approval",
  placeOrder: "user-approval",
  sendCustomCakeRequest: "user-approval",
} as const;

export const adminApprovals = {
  restockProduct: "user-approval",
  setParStock: "user-approval",
  assignRider: "user-approval",
  updateOrderStatus: "user-approval",
  setConcernStatus: "user-approval",
} as const;
