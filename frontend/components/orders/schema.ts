import type { OrderStatus } from "@/lib/order-status";

export type { OrderStatus };

export type OrderItem = {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
};

// One row of GET /api/v1/admin/orders
export type Order = {
  id: number;
  orderId: string;
  status: OrderStatus;
  paymentMethod: "gcash" | "cod" | "card";
  createdAt: string;
  customerName: string;
  recipientName: string | null;
  street: string | null;
  barangay: string | null;
  city: string | null;
  // null when the address had no map pin
  latitude: number | null;
  longitude: number | null;
  items: OrderItem[];
  total: number;
};