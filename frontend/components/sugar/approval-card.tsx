import React from "react";
import { IconMapPin } from "@tabler/icons-react";

import { useAdminOrders } from "@/lib/admin-orders";
import { cakeTitle, formatCakeTime } from "@/lib/custom-cakes";

import { Button } from "@/components/ui/button";
import { useSecondsUntil } from "@/hooks/use-seconds-until";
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
  "tool-setConcernStatus",
  "tool-cancelMyOrder",
  "tool-placeOrder",
  "tool-sendCustomCakeRequest",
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
    case "tool-setConcernStatus": {
      const { concerns, status } = part.input;
      const what =
        concerns.length === 1 ? (
          <>
            <Strong>{concerns[0]!.code}</Strong> from{" "}
            <Strong>{concerns[0]!.customerName}</Strong>
          </>
        ) : (
          <Strong>{concerns.length} concerns</Strong>
        );
      return (
        <span className="flex flex-col gap-1">
          <span>
            Move {what} to <Strong>{status}</Strong>?
          </span>
          <span className="text-muted-foreground">
            The customer isn&apos;t emailed.
          </span>
        </span>
      );
    }
    case "tool-cancelMyOrder":
      return part.input.orderCodes.length === 1 ? (
        <>
          Cancel order <Strong>{part.input.orderCodes[0]}</Strong>?
        </>
      ) : (
        <>
          Cancel {ordersLabel(part.input.orderCodes)}? Orders already being
          baked can&apos;t be cancelled and stay as they are.
        </>
      );
    case "tool-sendCustomCakeRequest": {
      const cake = part.input.details;
      const extras = [
        ...(cake.decorations ?? []),
        cake.message && `"${cake.message}"`,
        cake.notes?.replace(/\.$/, ""),
      ].filter(Boolean);
      return (
        <span className="flex flex-col gap-2">
          <span>Send this custom cake request to Whiskly?</span>
          <span className="text-muted-foreground">
            <Strong>{cakeTitle({ flavor: null, ...cake })}</Strong>
            {extras.length > 0 && `. ${extras.join(", ")}`}
            {cake.needBy && `. Need it by ${formatCakeTime(cake.needBy)}`}. The
            shop replies with the final price, and nothing is ordered until you
            accept it.
          </span>
        </span>
      );
    }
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

// Each order on an admin card with where it's going, from the same data
// as the Orders page, so the admin can see what they're confirming
function AdminOrderList({ codes }: { codes: string[] }) {
  const { data: orders } = useAdminOrders();
  return (
    <ul className="divide-y rounded-lg border bg-background text-xs">
      {codes.map((code) => {
        const order = orders?.find((candidate) => candidate.orderId === code);
        return (
          <li key={code} className="flex items-start gap-2 px-2.5 py-2">
            <IconMapPin
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              stroke={1.5}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{code}</span>
              {order ? (
                <span className="block text-muted-foreground">
                  {order.recipientName ?? order.customerName} ·{" "}
                  {[order.barangay, order.city].filter(Boolean).join(", ")} ·{" "}
                  {order.items
                    .map((item) => `${item.name} ×${item.quantity}`)
                    .join(", ")}
                </span>
              ) : (
                <span className="block text-muted-foreground">
                  Loading the address…
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Orders listed under the question, when it only names them
function OrderList({ part }: { part: ApprovalPart }) {
  if (part.state !== "approval-requested") return null;
  if (
    part.type === "tool-updateOrderStatus" ||
    part.type === "tool-assignRider"
  )
    return <AdminOrderList codes={part.input.orderCodes} />;
  if (part.type === "tool-setConcernStatus" && part.input.concerns.length > 1)
    return (
      <ul className="divide-y rounded-lg border bg-background text-xs">
        {part.input.concerns.map((concern) => (
          <li key={concern.code} className="flex gap-2 px-2.5 py-2">
            <span className="font-medium">{concern.code}</span>
            <span className="text-muted-foreground">{concern.customerName}</span>
          </li>
        ))}
      </ul>
    );
  if (part.type === "tool-cancelMyOrder" && part.input.orderCodes.length > 2)
    return (
      <p className="text-muted-foreground">
        {part.input.orderCodes.join(", ")}
      </p>
    );
  return null;
}

const confirmLabels: Partial<Record<ApprovalPart["type"], string>> = {
  "tool-placeOrder": "Place order",
  "tool-cancelMyOrder": "Cancel order",
  "tool-sendCustomCakeRequest": "Send request",
};

export function ApprovalCard({
  part,
  respond,
  blockedUntil,
}: {
  part: ApprovalPart;
  respond: (id: string, approved: boolean) => void;
  // When the message limit lets the user confirm again
  blockedUntil: number;
}) {
  const secondsLeft = useSecondsUntil(blockedUntil);
  if (part.state !== "approval-requested") return null;
  const { id } = part.approval;

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-3">
      <div className="flex flex-col gap-2 text-sm">
        <p>
          <Question part={part} />
        </p>
        <OrderList part={part} />
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          className="tabular-nums"
          disabled={secondsLeft > 0}
          onClick={() => respond(id, true)}
        >
          {/* Over a minute is the daily limit, which the message explains */}
          {secondsLeft > 0 && secondsLeft <= 60
            ? `Try again in ${secondsLeft}s`
            : part.type === "tool-cancelMyOrder" &&
                part.input.orderCodes.length > 1
              ? "Cancel orders"
              : (confirmLabels[part.type] ?? "Confirm")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => respond(id, false)}
        >
          {part.type === "tool-cancelMyOrder"
            ? part.input.orderCodes.length > 1
              ? "Keep them"
              : "Keep order"
            : "Cancel"}
        </Button>
      </div>
    </div>
  );
}
