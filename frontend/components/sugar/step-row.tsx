import {
  IconAlertCircle,
  IconCircleCheck,
  IconHandStop,
} from "@tabler/icons-react";
import { Spinner } from "@/components/ui/spinner";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import React from "react";
import type { ChatMessage } from "./chat";
import { type ApprovalPart, isApprovalPart } from "./approval-card";

type ChatPart = ChatMessage["parts"][number];

// The result of a change that was cut off before Sugar heard back. Claude
// reads it too, so it checks before making the change again.
export const UNKNOWN_RESULT =
  "The connection was lost before the result arrived. This may or may not have gone through. Check before doing it again.";

const unknownTitle = "Connection lost before this finished";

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
  "tool-getWeeklyReport": {
    running: "Reading the weekly report",
    done: "Read the weekly report",
  },
  "tool-getProductReviews": {
    running: "Reading reviews",
    done: "Read reviews",
  },
  "tool-viewCart": { running: "Checking your cart", done: "Checked your cart" },
  "tool-findRiders": { running: "Checking riders", done: "Checked riders" },
  "tool-getMyOrders": {
    running: "Checking your orders",
    done: "Checked your orders",
  },
  "tool-getMyAddresses": {
    running: "Checking your addresses",
    done: "Checked your addresses",
  },
  "tool-previewCheckout": {
    running: "Pricing your order",
    done: "Priced your order",
    failed: "Couldn't price your order",
  },
  "tool-draftCustomCake": {
    running: "Filling in your custom cake request",
    done: "Filled in your custom cake request",
  },
  "tool-getMyConcerns": {
    running: "Checking your messages to the shop",
    done: "Checked your messages to the shop",
  },
  "tool-draftFollowUp": {
    running: "Filling in a follow-up",
    done: "Filled in a follow-up",
  },
  "tool-findConcerns": {
    running: "Checking concerns",
    done: "Checked concerns",
  },
  "tool-draftConcernReply": {
    running: "Writing a reply",
    done: "Wrote a reply",
  },
  "tool-draftConcern": {
    running: "Filling in the contact form",
    done: "Filled in the contact form",
  },
} as const;

type ToolPart = Extract<ChatPart, { type: keyof typeof toolTitles }>;

type CartChangePart = Extract<
  ChatPart,
  { type: "tool-addToCart" | "tool-updateCartQuantity" | "tool-removeFromCart" }
>;

export function StepRow({
  part,
  streaming,
  unanswered,
}: {
  part: ChatPart;
  streaming: boolean;
  // Cards in the same reply still waiting for the user. Nothing runs until
  // all are answered.
  unanswered: number;
}) {
  if (part.type === "reasoning") {
    return (
      <ReasoningRow text={part.text} running={part.state === "streaming"} />
    );
  }

  if (isApprovalPart(part)) {
    return <ChangeRow part={part} unanswered={unanswered} />;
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
              <Spinner strokeWidth={1.5} />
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
  // A tool can also finish with an error, e.g. no saved address to price with
  const refused =
    done &&
    typeof part.output === "object" &&
    part.output !== null &&
    "error" in part.output;
  const failed =
    part.state === "output-error" || refused || (!done && !streaming);

  return (
    <TraceLine status={failed ? "error" : done ? undefined : "running"}>
      <TraceIcon>
        {failed ? (
          <IconAlertCircle stroke={1.5} />
        ) : done ? (
          <IconCircleCheck stroke={1.5} />
        ) : (
          <Spinner strokeWidth={1.5} />
        )}
      </TraceIcon>
      <TraceTitle>
        {failed
          ? "failed" in title
            ? title.failed
            : "Couldn't check"
          : done
            ? title.done
            : title.running}
      </TraceTitle>
    </TraceLine>
  );
}

// "ORD-1", "ORD-1 and ORD-2", or "3 orders"
function ordersLabel(codes: (string | undefined)[] | undefined) {
  if (!codes || codes.length === 0) return "the orders";
  if (codes.length === 1) return codes[0]!;
  if (codes.length === 2) return `${codes[0]} and ${codes[1]}`;
  return `${codes.length} orders`;
}

// What a change is called while it waits, runs, is done or fails
function changeTitles(part: ApprovalPart) {
  switch (part.type) {
    case "tool-updateOrderStatus": {
      const what = ordersLabel(part.input?.orderCodes);
      const status = part.input?.status;
      return status === "Cancelled"
        ? {
            running: `Cancelling ${what}`,
            done: `Cancelled ${what}`,
            failed: `Couldn't cancel ${what}`,
          }
        : {
            running: `Moving ${what} to ${status ?? "a new status"}`,
            done: `Moved ${what} to ${status}`,
            failed: `Couldn't move ${what} to ${status ?? "the new status"}`,
          };
    }
    case "tool-restockProduct": {
      const name = part.input?.productName ?? "the product";
      return {
        running: `Restocking ${name}`,
        done: `Added ${part.input?.quantity ?? ""} to ${name}`,
        failed: `Couldn't restock ${name}`,
      };
    }
    case "tool-setParStock": {
      const name = part.input?.productName ?? "the product";
      return {
        running: `Setting ${name}'s par level`,
        done: `Set ${name}'s par level to ${part.input?.parStock ?? ""}`,
        failed: `Couldn't set ${name}'s par level`,
      };
    }
    case "tool-assignRider": {
      const what = ordersLabel(part.input?.orderCodes);
      const rider = part.input?.riderName;
      return rider
        ? {
            running: `Giving ${what} to ${rider}`,
            done: `Gave ${what} to ${rider}`,
            failed: `Couldn't give ${what} to ${rider}`,
          }
        : {
            running: `Taking the rider off ${what}`,
            done: `Took the rider off ${what}`,
            failed: `Couldn't change the rider of ${what}`,
          };
    }
    case "tool-setConcernStatus": {
      const codes = part.input?.concerns?.map((concern) => concern?.code);
      const what =
        codes?.length === 1 ? codes[0] : `${codes?.length ?? ""} concerns`;
      const status = part.input?.status;
      return {
        running: `Moving ${what} to ${status ?? "a new status"}`,
        done: `Moved ${what} to ${status}`,
        failed: `Couldn't move ${what} to ${status ?? "the new status"}`,
      };
    }
    case "tool-cancelMyOrder": {
      const code = ordersLabel(part.input?.orderCodes);
      return {
        running: `Cancelling ${code}`,
        done: `Cancelled ${code}`,
        failed: `Couldn't cancel ${code}`,
      };
    }
    case "tool-sendCustomCakeRequest":
      return {
        running: "Sending your custom cake request",
        done: "Sent your custom cake request",
        failed: "Couldn't send your custom cake request",
      };
    case "tool-placeOrder":
      return {
        running: "Placing your order",
        done:
          part.state === "output-available" && "orderCode" in part.output
            ? `Placed order ${part.output.orderCode}`
            : "Placed your order",
        failed: "Couldn't place your order",
      };
  }
}

// Whether a finished change failed, for every order when there are several
function changeFailed(part: ApprovalPart) {
  if (part.state === "output-error") return true;
  if (part.state !== "output-available") return false;
  const output = part.output;
  if ("results" in output)
    return output.results.some((result) => "error" in result);
  return "error" in output || ("signedIn" in output && !output.signedIn);
}

function ChangeRow({
  part,
  unanswered,
}: {
  part: ApprovalPart;
  unanswered: number;
}) {
  const titles = changeTitles(part);
  const failed = changeFailed(part);
  const done = part.state === "output-available" && !failed;
  const waiting = part.state === "approval-requested";
  const answered = part.state === "approval-responded";
  const cancelled =
    part.state === "output-denied" || (answered && !part.approval.approved);
  const confirmed = answered && !cancelled && unanswered > 0;

  return (
    <TraceLine
      status={
        failed
          ? "error"
          : done || waiting || cancelled || confirmed
            ? undefined
            : "running"
      }
    >
      <TraceIcon>
        {failed || cancelled ? (
          <IconAlertCircle stroke={1.5} />
        ) : done ? (
          <IconCircleCheck stroke={1.5} />
        ) : waiting || confirmed ? (
          <IconHandStop stroke={1.5} />
        ) : (
          <Spinner strokeWidth={1.5} />
        )}
      </TraceIcon>
      <TraceTitle>
        {waiting
          ? "Waiting for you to confirm"
          : cancelled
            ? "Cancelled. Nothing was changed"
            : failed
              ? part.state === "output-error" &&
                part.errorText === UNKNOWN_RESULT
                ? unknownTitle
                : titles.failed
              : done
                ? titles.done
                : confirmed
                  ? `Confirmed. Answer the other ${unanswered === 1 ? "card" : "cards"} too`
                  : titles.running}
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
          <Spinner strokeWidth={1.5} />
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
              ? part.state === "output-error" &&
                part.errorText === UNKNOWN_RESULT
                ? unknownTitle
                : "Couldn't update your cart"
              : "Updating your cart"}
      </TraceTitle>
    </TraceLine>
  );
}
