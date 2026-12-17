import type { Order } from "@/components/orders/schema";
import type { AdminConcern } from "@/lib/concerns";

// One row of GET /api/v1/admin/customers
export type Customer = {
  id: string; // the customer's account id
  name: string;
  email: string;
  joinedAt: string;
  orders: number;
  // Delivered orders only: payment is cash on delivery
  totalSpent: number;
  lastOrderAt: string | null;
  // Default address, or null when none is saved yet
  address: string | null;
  blocked: boolean;
};

// GET /api/v1/admin/customers/:id
export type CustomerDetail = {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
  // Set while the account is blocked
  block: { reason: string; note: string | null; blockedAt: string } | null;
  stats: {
    orders: number;
    totalSpent: number;
    averageOrder: number;
    lastOrderAt: string | null;
    reviews: number;
  };
  // Same shape as the admin Orders page
  orders: Order[];
  addresses: {
    id: number;
    recipientName: string | null;
    label: string | null;
    street: string;
    barangay: string;
    city: string;
    province: string;
    phone: string;
    isDefault: boolean;
  }[];
  reviews: {
    id: number;
    productId: number;
    productName: string;
    rating: number;
    comment: string | null;
    // Signed links to the review's photos
    photos: string[];
    createdAt: string;
  }[];
  // Resolved concerns only, newest first
  concerns: AdminConcern[];
  cart: {
    productId: number;
    name: string;
    quantity: number;
    price: number;
  }[];
};