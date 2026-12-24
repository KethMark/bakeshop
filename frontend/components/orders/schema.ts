import type { RiderPosition } from "@/lib/delivery-map";
import type { OrderStatus } from "@/lib/order-status";

export type { OrderStatus };

export type OrderItem = {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
  // Greeting to write on the cake, if the customer asked for one
  message: string | null;
};

// One row of GET /api/v1/admin/orders
export type Order = {
  id: number;
  orderId: string;
  status: OrderStatus;
  paymentMethod: "gcash" | "cod" | "card";
  // The money of a cancelled online order was sent back
  refunded: boolean;
  createdAt: string;
  customerName: string;
  recipientName: string | null;
  street: string | null;
  barangay: string | null;
  city: string | null;
  // null when the address had no map pin
  latitude: number | null;
  longitude: number | null;
  // Who delivers it. Their position is only sent while it's on the way.
  rider: { id: string; name: string; location: RiderPosition | null } | null;
  items: OrderItem[];
  total: number;
};