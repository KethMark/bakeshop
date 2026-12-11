import React from "react";

import { Button } from "@/components/ui/button";
import { peso } from "@/lib/products";
import type { ChatMessage } from "./chat";

type ChatPart = ChatMessage["parts"][number];

// Tools that change something wait for the user to confirm. The server
// checks the names and total shown here against what is saved before it
// runs, so what the user confirms is what happens.
export const approvalTools = [
  "tool-updateOrderStatus",
  "tool-restockProduct",
  "tool-setParStock",
  "tool-assignRider",
  "tool-cancelMyOrder",
  "tool-placeOrder",
] as const;

export type ApprovalPart = Extract<
  ChatPart,
  { type: (typeof approvalTools)[number] }
>;

export function isApprovalPart(part: ChatPart): part is ApprovalPart {
  return (approvalTools as readonly string[]).includes(part.type);
}

function Strong({ children }: { children: React.ReactNode }) {
  return <span className="font-medium">{children}</span>;
}

// "ORD-1", "ORD-1 and ORD-2", or "3 orders"
function ordersLabel(codes: string[]) {
  if (codes.length === 1) return <Strong>{codes[0]}</Strong>;
  if (codes.length === 2)
    return (
      <>
        <Strong>{codes[0]}</Strong> and <Strong>{codes[1]}</Strong>
      </>
    );
  return <Strong>{codes.length} orders</Strong>;
}

function Question({ part }: { part: ApprovalPart }) {
  if (part.state !== "approval-requested") return null;

  switch (part.type) {
    case "tool-updateOrderStatus": {
      const { orderCodes, status } = part.input;
      return status === "Cancelled" ? (
        <>Cancel {ordersLabel(orderCodes)}? Their items go back in stock.</>
      ) : (
        <>
          Move {ordersLabel(orderCodes)} to <Strong>{status}</Strong>?
        </>
      );
    }
    case "tool-restockProduct":
      return (
        <>
          Add <Strong>{part.input.quantity}</Strong> to{" "}
          <Strong>{part.input.productName}</Strong>&apos;s stock?
        </>
      );
    case "tool-setParStock":
      return (
        <>
          Set <Strong>{part.input.productName}</Strong>&apos;s par level to{" "}
          <Strong>{part.input.parStock}</Strong>?
        </>
      );
    case "tool-assignRider":
      return part.input.riderName ? (
        <>
          Give {ordersLabel(part.input.orderCodes)} to{" "}
          <Strong>{part.input.riderName}</Strong>?
        </>
      ) : (
        <>Take the rider off {ordersLabel(part.input.orderCodes)}?</>
      );
    case "tool-cancelMyOrder":
      return (
        <>
          Cancel order <Strong>{part.input.orderCode}</Strong>?
        </>
      );
    case "tool-placeOrder":
      return (
        <span className="flex flex-col gap-2">
          <span>
            Place this order for{" "}
            <Strong>{peso.format(part.input.total)}</Strong>, cash on delivery,
            to <Strong>{part.input.recipientName}</Strong> in {part.input.city}?
          </span>
          <span className="text-muted-foreground">
            {part.input.items
              .map((item) => `${item.name} ×${item.quantity}`)
              .join(", ")}
          </span>
        </span>
      );
  }
}

// With three or more orders the question only gives a count, so list them
function OrderList({ part }: { part: ApprovalPart }) {
  if (part.state !== "approval-requested") return null;
  if (
    part.type !== "tool-updateOrderStatus" &&
    part.type !== "tool-assignRider"
  )
    return null;
  const codes = part.input.orderCodes;
  if (codes.length < 3) return null;
  return <p className="text-muted-foreground">{codes.join(", ")}</p>;
}

const confirmLabels: Partial<Record<ApprovalPart["type"], string>> = {
  "tool-placeOrder": "Place order",
  "tool-cancelMyOrder": "Cancel order",
};

export function ApprovalCard({
  part,
  respond,
}: {
  part: ApprovalPart;
  respond: (id: string, approved: boolean) => void;
}) {
  if (part.state !== "approval-requested") return null;
  const { id } = part.approval;

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-3">
      <div className="flex flex-col gap-1 text-sm">
        <p>
          <Question part={part} />
        </p>
        <OrderList part={part} />
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => respond(id, true)}>
          {confirmLabels[part.type] ?? "Confirm"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => respond(id, false)}
        >
          {part.type === "tool-cancelMyOrder" ? "Keep order" : "Cancel"}
        </Button>
      </div>
    </div>
  );
}
