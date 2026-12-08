import {
  IconAlertCircle,
  IconCircleCheck,
  IconHandStop,
  IconLoader2,
} from "@tabler/icons-react";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import React from "react";
import { ChatMessage } from "./chat";

type ChatPart = ChatMessage["parts"][number];

const toolTitles = {
  "tool-getMenu": { running: "Checking the menu", done: "Checked the menu" },
  "tool-getDeliveryFee": {
    running: "Checking the delivery fee",
    done: "Checked the delivery fee",
  },
  "tool-getShopOverview": { running: "Checking sales", done: "Checked sales" },
  "tool-findCustomers": {
    running: "Checking customers",
    done: "Checked customers",
  },
  "tool-getCustomerDetails": {
    running: "Checking customer details",
    done: "Checked customer details",
  },
  "tool-findOrders": { running: "Checking orders", done: "Checked orders" },
  "tool-getInventory": {
    running: "Checking inventory",
    done: "Checked inventory",
  },
  "tool-getProductReviews": {
    running: "Reading reviews",
    done: "Read reviews",
  },
  "tool-viewCart": { running: "Checking your cart", done: "Checked your cart" },
} as const;

type ToolPart = Extract<ChatPart, { type: keyof typeof toolTitles }>;
type UpdateOrderStatusPart = Extract<
  ChatPart,
  { type: "tool-updateOrderStatus" }
>;

type CartChangePart = Extract<
  ChatPart,
  { type: "tool-addToCart" | "tool-updateCartQuantity" | "tool-removeFromCart" }
>;

export function StepRow({
  part,
  streaming,
}: {
  part: ChatPart;
  streaming: boolean;
}) {
  if (part.type === "reasoning") {
    return (
      <ReasoningRow text={part.text} running={part.state === "streaming"} />
    );
  }

  if (part.type === "tool-updateOrderStatus") {
    return <UpdateOrderStatusRow part={part} />;
  }

  if (
    part.type === "tool-addToCart" ||
    part.type === "tool-updateCartQuantity" ||
    part.type === "tool-removeFromCart"
  ) {
    return <CartChangeRow part={part} streaming={streaming} />;
  }

  if (part.type in toolTitles) {
    return <ToolRow part={part as ToolPart} streaming={streaming} />;
  }

  return null;
}

function ReasoningRow({ text, running }: { text: string; running: boolean }) {
  const [open, setOpen] = React.useState<boolean>();

  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : undefined}>
          <TraceIcon>
            {running ? (
              <IconLoader2 stroke={1.5} className="animate-spin" />
            ) : (
              <IconCircleCheck stroke={1.5} />
            )}
          </TraceIcon>
          <TraceTitle>{running ? "Thinking" : "Thought"}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="whitespace-pre-wrap">
        {text}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function ToolRow({ part, streaming }: { part: ToolPart; streaming: boolean }) {
  const title = toolTitles[part.type];
  const done = part.state === "output-available";
  const failed = part.state === "output-error" || (!done && !streaming);

  return (
    <TraceLine status={failed ? "error" : done ? undefined : "running"}>
      <TraceIcon>
        {failed ? (
          <IconAlertCircle stroke={1.5} />
        ) : done ? (
          <IconCircleCheck stroke={1.5} />
        ) : (
          <IconLoader2 stroke={1.5} className="animate-spin" />
        )}
      </TraceIcon>
      <TraceTitle>
        {failed ? "Couldn't check" : done ? title.done : title.running}
      </TraceTitle>
    </TraceLine>
  );
}

function UpdateOrderStatusRow({ part }: { part: UpdateOrderStatusPart }) {
  const order = part.input?.orderCode ?? "the order";
  const status = part.input?.status;
  const cancelling = status === "Cancelled";
  const failed =
    part.state === "output-error" ||
    (part.state === "output-available" && "error" in part.output);
  const done = part.state === "output-available" && !failed;
  const waiting = part.state === "approval-requested";
  const cancelled = part.state === "output-denied";

  return (
    <TraceLine
      status={
        failed ? "error" : done || waiting || cancelled ? undefined : "running"
      }
    >
      <TraceIcon>
        {failed || cancelled ? (
          <IconAlertCircle stroke={1.5} />
        ) : done ? (
          <IconCircleCheck stroke={1.5} />
        ) : waiting ? (
          <IconHandStop stroke={1.5} />
        ) : (
          <IconLoader2 stroke={1.5} className="animate-spin" />
        )}
      </TraceIcon>
      <TraceTitle>
        {waiting
          ? `Waiting for you to confirm ${order}`
          : cancelled
            ? `Cancelled. ${order} was not changed`
            : failed
              ? cancelling
                ? `Couldn't cancel ${order}`
                : `Couldn't move ${order} to ${status ?? "the new status"}`
              : done
                ? cancelling
                  ? `Cancelled ${order}`
                  : `Moved ${order} to ${status}`
                : cancelling
                  ? `Cancelling ${order}`
                  : `Moving ${order} to ${status ?? "a new status"}`}
      </TraceTitle>
    </TraceLine>
  );
}

function CartChangeRow({
  part,
  streaming,
}: {
  part: CartChangePart;
  streaming: boolean;
}) {
  const output = part.state === "output-available" ? part.output : undefined;
  const changed = output?.signedIn && "name" in output ? output : undefined;
  const failed =
    part.state === "output-error" ||
    (output !== undefined && !changed) ||
    (!output && !streaming);

  return (
    <TraceLine status={failed ? "error" : changed ? undefined : "running"}>
      <TraceIcon>
        {failed ? (
          <IconAlertCircle stroke={1.5} />
        ) : changed ? (
          <IconCircleCheck stroke={1.5} />
        ) : (
          <IconLoader2 stroke={1.5} className="animate-spin" />
        )}
      </TraceIcon>
      <TraceTitle>
        {changed
          ? part.type === "tool-removeFromCart"
            ? `Removed ${changed.name} from your cart`
            : `${changed.name} ×${changed.quantity} in your cart`
          : output && !output.signedIn
            ? "Sign in needed"
            : failed
              ? "Couldn't update your cart"
              : "Updating your cart"}
      </TraceTitle>
    </TraceLine>
  );
}