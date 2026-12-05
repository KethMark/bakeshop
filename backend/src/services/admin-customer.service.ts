import { db } from "../prisma/db.js";
import { ORDER_DONE } from "./admin-order.service.js";

export class AdminCustomerError extends Error {
  readonly status: 404;

  constructor(message: string) {
    super(message);
    this.status = 404;
  }
}

type PricedOrder = {
  status: string;
  shippingFee: unknown;
  items: { quantity: number; unitPrice: unknown }[];
};

function toCents(amount: unknown) {
  return Math.round(Number(amount) * 100);
}

// Items plus shipping, in cents so sums don't pick up rounding errors
function orderTotalCents(order: PricedOrder) {
  return order.items.reduce(
    (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
    toCents(order.shippingFee),
  );
}

// Cash on delivery: only delivered ("Done") orders have been paid
function spentCents(orders: PricedOrder[]) {
  return orders
    .filter((order) => order.status === ORDER_DONE)
    .reduce((sum, order) => sum + orderTotalCents(order), 0);
}

function latest(dates: Date[]) {
  return dates.reduce<Date | null>(
    (newest, date) => (!newest || date > newest ? date : newest),
    null,
  );
}

function formatAddress(address: {
  street: string;
  barangay: string;
  city: string;
}) {
  return `${address.street}, ${address.barangay}, ${address.city}`;
}

// Everyone who signed in to the shop, newest first. Admins are left out.
// People who haven't added to a cart, saved an address, or ordered yet
// have no Customer row, so they show with zero orders.
export async function listCustomers() {
  const users = await db.orm.public.User.where({ role: "USER" })
    .include("customer", (customer) =>
      customer
        .include("orders", (orders) => orders.include("items"))
        .include("addresses"),
    )
    .orderBy((user) => user.createdAt.desc())
    .all();

  return users.map((user) => {
    const orders = user.customer?.orders ?? [];
    const addresses = user.customer?.addresses ?? [];
    // The default address, or the newest one for older data without a default
    const address =
      addresses.find((a) => a.isDefault) ??
      addresses.toSorted((a, b) => b.id - a.id)[0];

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      joinedAt: user.createdAt,
      orders: orders.length,
      totalSpent: spentCents(orders) / 100,
      lastOrderAt: latest(orders.map((order) => order.createdAt)),
      address: address ? formatAddress(address) : null,
    };
  });
}

// Everything about one customer, for the "View customer" page
export async function getCustomer(userId: string) {
  const user = await db.orm.public.User.where({ id: userId, role: "USER" })
    .include("customer", (customer) =>
      customer
        .include("addresses")
        .include("orders", (orders) =>
          orders
            .include("delivery")
            .include("items", (items) => items.include("product")),
        )
        .include("reviews", (reviews) => reviews.include("product"))
        .include("cartItems", (cartItems) => cartItems.include("product")),
    )
    .first();

  if (!user) throw new AdminCustomerError("Customer not found.");

  const customer = user.customer;
  const orders = (customer?.orders ?? []).toSorted((a, b) => b.id - a.id);
  const delivered = orders.filter((order) => order.status === ORDER_DONE);
  const totalSpentCents = spentCents(orders);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    joinedAt: user.createdAt,

    stats: {
      orders: orders.length,
      totalSpent: totalSpentCents / 100,
      // Average of delivered orders, the ones counted in "Total spent"
      averageOrder: delivered.length
        ? Math.round(totalSpentCents / delivered.length) / 100
        : 0,
      lastOrderAt: latest(orders.map((order) => order.createdAt)),
      reviews: customer?.reviews.length ?? 0,
    },

    // Same shape as GET /api/v1/admin/orders, so the admin order status
    // control works here too
    orders: orders.map((order) => ({
      id: order.id,
      orderId: order.orderId,
      status: order.status,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
      customerName: user.name,
      recipientName: order.delivery?.recipientName ?? null,
      city: order.delivery?.city ?? null,
      items: order.items.map((item) => ({
        productId: item.productId,
        name: item.product.name,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
      total: orderTotalCents(order) / 100,
    })),

    // Default first, then newest
    addresses: (customer?.addresses ?? [])
      .toSorted(
        (a, b) => Number(b.isDefault) - Number(a.isDefault) || b.id - a.id,
      )
      .map(({ customerId, ...address }) => address),

    reviews: (customer?.reviews ?? [])
      .toSorted((a, b) => b.id - a.id)
      .map((review) => ({
        id: review.id,
        productId: review.productId,
        productName: review.product.name,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      })),

    // Today's price, since nothing has been ordered yet
    cart: (customer?.cartItems ?? []).map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      price: Number(item.product.price),
    })),
  };
}