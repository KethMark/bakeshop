"use client";

import { Chat, useChat } from "@ai-sdk/react";
import {
  IconAlertCircle,
  IconArrowUp,
  IconCake,
  IconChartBar,
  IconCookie,
  IconDownload,
  IconMail,
  IconMaximize,
  IconMoped,
  IconPackage,
  IconPlayerStopFilled,
  IconPlus,
  IconShoppingBag,
  IconSparkles,
  IconWifiOff,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import { getMessageText, shrinkPhoto } from "@/lib/ai";
import axios from "axios";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Message, MessageAvatar, MessageContent } from "../ui/message";
import { motion, useReducedMotion } from "motion/react";
import { Bubble, BubbleContent } from "../ui/bubble";
import {
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { Spinner } from "@/components/ui/spinner";
import { Markdown } from "./markdown";
import React from "react";
import {
  type UIDataTypes,
  type UIMessage,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { Input } from "../ui/input";
import { StepRow, UNKNOWN_RESULT } from "./step-row";
import {
  SugarTransport,
  getSugarConnection,
  photosFit,
  subscribeToSugarConnection,
  type SugarConnection,
} from "./transport";
import { ApprovalCard, isApprovalPart } from "./approval-card";
import { CheckoutPreviewCard } from "./checkout-preview";
import { CakeDraftCard } from "./cake-draft-card";
import { ContactForm } from "@/components/bakeshop/contact-form";
import { AddAddressCard } from "./add-address-card";
import {
  OrdersCard,
  ResultLink,
  myOrderHref,
  type SugarOrder,
} from "./orders-card";
import { myOrdersQueryKey } from "@/lib/my-orders";
import { customCakesQueryKey, type CakeRequest } from "@/lib/custom-cakes";
import {
  adminConcernsQueryKey,
  replyMailto,
  type AdminConcern,
  concernStatusPill,
  formatConcernDate,
  type ConcernStatus,
  type ConcernTopic,
  type MyConcern,
} from "@/lib/concerns";
import { productsQueryKey } from "@/hooks/use-products";
import { useSecondsUntil } from "@/hooks/use-seconds-until";
import Link from "next/link";
import { ProductImage } from "@/components/bakeshop/product-image";
import { peso, tagList, type Category, type Product } from "@/lib/products";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { categoryLinks } from "@/lib/product-filters";
import { API_ORIGIN } from "@/lib/api-urls";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshAfterOrderChange } from "@/lib/admin-orders";
import type { OrderStatus } from "@/lib/order-status";
import { IconArrowUpRight } from "@tabler/icons-react"; // add to the existing tabler import
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button, buttonVariants } from "@/components/ui/button";
import { cartQueryKey } from "@/lib/cart";
import { weeklyReportQueryKey } from "@/lib/weekly-report";
import { useSession } from "@/lib/auth";
import { FavoriteButton, RegularPrice } from "../bakeshop/product-card";
import { usePathname } from "next/navigation";
import { SAVED_CHAT_KEY } from "./sugar-launcher";
import { setSugarChanging } from "./new-chat-button";

type SuggestedProduct = {
  id: number;
  name: string;
  price: number;
  // Missing on cards from chats saved before discounts
  sale?: Product["sale"];
  inStock: boolean;
  rating: { average: number; count: number };
  image: string;
  // Only when Sugar shows the shop's tags (allergy, health or diet asks)
  allergens?: string[] | null;
  dietTags?: string[];
};

function ratingLabel(product: SuggestedProduct) {
  if (!product.inStock) return "Sold out";
  if (product.rating.count === 0) return "No reviews yet";
  return `★ ${product.rating.average.toFixed(1)} (${product.rating.count})`;
}

// The shop's allergen and diet tags, exactly as saved
function ProductTags({ product }: { product: SuggestedProduct }) {
  const { allergens, dietTags } = product;
  if (dietTags === undefined || allergens === undefined) return null;

  const tag = "h-auto whitespace-normal text-left";
  const missing = (
    <Badge className={cn(tag, "bg-brand-banner text-brand-caramel")}>
      {dietTags.length === 0 ? "Allergen and diet info" : "Allergen info"} not
      available yet
    </Badge>
  );

  return (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {dietTags.map((name) => (
        <Badge key={name} className={cn(tag, "bg-green-50 text-green-800")}>
          {name}
        </Badge>
      ))}
      {allergens === null ? (
        missing
      ) : (
        <Badge variant="secondary" className={tag}>
          {allergens.length === 0
            ? "No common allergens listed"
            : `Contains ${tagList(allergens)}`}
        </Badge>
      )}
    </span>
  );
}

type SignedOut = { signedIn: false };
type ToolError = { error: string };
export type OrderStatusResult =
  | { orderCode: string; status: OrderStatus }
  | { orderCode: string; error: string };
export type ConcernStatusResult =
  { code: string; status: ConcernStatus } | { code: string; error: string };
// A reply Sugar wrote for the admin to send from their own email app
type ConcernReplyDraft = Omit<AdminConcern, "photo" | "review"> & {
  reply: string;
};
export type CheckoutPreview = {
  items: {
    productId: number;
    name: string;
    price: number;
    quantity: number;
    subtotal: number;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  address: {
    id: number;
    label: string | null;
    recipientName: string | null;
    street: string;
    barangay: string;
    city: string;
  };
};
// What Sugar fills in for a custom cake (needBy as an ISO time)
export type CakeDetailsInput = {
  size: string;
  flavor?: string | null;
  frosting: string;
  decorations?: string[];
  message?: string | null;
  needBy?: string | null;
  notes?: string | null;
};
type CartChange =
  | SignedOut
  | { signedIn: true; error: string }
  | { signedIn: true; name: string; quantity: number };
type CartView =
  | SignedOut
  | {
      signedIn: true;
      items: {
        productId: number;
        name: string;
        price: number;
        quantity: number;
        subtotal: number;
      }[];
      total: number;
    };

export type ChatMessage = UIMessage<
  unknown,
  UIDataTypes,
  {
    getMenu: {
      input: { category?: Category | null; productIds?: number[] | null };
      output: { total: number; products: unknown[] };
    };
    getDeliveryFee: { input: { subtotal: number }; output: unknown };
    showProducts: {
      input: { productIds: number[]; showTags?: boolean | null };
      output: SuggestedProduct[];
    };
    getShopOverview: { input: Record<string, never>; output: unknown };
    findCustomers: { input: { search?: string }; output: unknown };
    getCustomerDetails: { input: { customerId: string }; output: unknown };
    findOrders: {
      input: { status?: OrderStatus; search?: string };
      output: unknown;
    };
    getInventory: {
      input: {
        search?: string | null;
        lowStockOnly?: boolean | null;
        limit?: number | null;
      };
      output: unknown;
    };
    getWeeklyReport: { input: Record<string, never>; output: unknown };
    updateOrderStatus: {
      input: { orderCodes: string[]; status: OrderStatus };
      output: { results: OrderStatusResult[] };
    };
    restockProduct: {
      input: { productId: number; productName: string; quantity: number };
      output: { name: string; added: number; stock: number } | ToolError;
    };
    setParStock: {
      input: { productId: number; productName: string; parStock: number };
      output: { name: string; parStock: number } | ToolError;
    };
    findRiders: { input: Record<string, never>; output: unknown };
    assignRider: {
      input: {
        orderCodes: string[];
        riderId: string | null;
        riderName: string | null;
      };
      output: { orderCodes: string[]; riderName: string | null } | ToolError;
    };
    getMyOrders: {
      input: { show?: "active" | "all" };
      output:
        | SignedOut
        | { signedIn: true; totalOrders: number; orders: SugarOrder[] };
    };
    getMyAddresses: { input: Record<string, never>; output: unknown };
    cancelMyOrder: {
      input: { orderCodes: string[] };
      output: SignedOut | { signedIn: true; results: OrderStatusResult[] };
    };
    previewCheckout: {
      input: {
        items?: { productId: number; quantity: number }[];
        addressId?: number;
      };
      output:
        | SignedOut
        | ({ signedIn: true } & (
            (ToolError & { needsAddress?: true }) | CheckoutPreview
          ));
    };
    placeOrder: {
      input: {
        items: { productId: number; name: string; quantity: number }[];
        addressId: number;
        recipientName: string;
        city: string;
        total: number;
      };
      output:
        | SignedOut
        | ({ signedIn: true } & (
            ToolError | { orderCode: string; total: number }
          ));
    };
    draftCustomCake: {
      input: { details: CakeDetailsInput; sugarNotes: string };
      output:
        | SignedOut
        | ({ signedIn: true } & (ToolError | (CakeRequest & { link: string })));
    };
    draftConcern: {
      input: { topic: ConcernTopic; order: string | null; message: string };
      output:
        | SignedOut
        | {
            signedIn: true;
            topic: ConcernTopic;
            order: string | null;
            message: string;
          };
    };
    getMyConcerns: {
      input: Record<string, never>;
      output: SignedOut | { signedIn: true; concerns: MyConcern[] };
    };
    draftFollowUp: {
      input: { code: string; message: string };
      output:
        | SignedOut
        | ({ signedIn: true } & (
            | ToolError
            | {
                tooSoon: true;
                code: string;
                lastSentAt: string;
                followUpFrom: string;
              }
            | {
                id: number;
                code: string;
                topic: ConcernTopic;
                order: string | null;
                sentAt: string;
                message: string;
              }
          ));
    };
    sendCustomCakeRequest: {
      input: { code: string | null; details: CakeDetailsInput };
      output: SignedOut | ({ signedIn: true } & (ToolError | { code: string }));
    };
    getProductReviews: { input: { productId: number }; output: unknown };
    findConcerns: {
      input: { status?: ConcernStatus | null; search?: string | null };
      output: unknown;
    };
    setConcernStatus: {
      input: {
        concerns: { code: string; customerName: string }[];
        status: ConcernStatus;
      };
      output: { results: ConcernStatusResult[] };
    };
    draftConcernReply: {
      input: { code: string; reply: string };
      output: ToolError | ConcernReplyDraft;
    };
    viewCart: { input: Record<string, never>; output: CartView };
    addToCart: {
      input: { productId: number; quantity: number };
      output: CartChange;
    };
    updateCartQuantity: {
      input: { productId: number; quantity: number };
      output: CartChange;
    };
    removeFromCart: { input: { productId: number }; output: CartChange };
  }
>;

const sugarTransport = new SugarTransport<ChatMessage>({
  api: `${API_ORIGIN}/api/v1/sugar`,
  credentials: "include",
});

class SugarChatState extends Chat<ChatMessage> {
  // For a lost connection that only shows after the reply was ended
  loseConnection() {
    this.setStatus({
      status: "error",
      error: new TypeError("The network connection was lost."),
    });
  }
}

const sugarChat = new SugarChatState({
  transport: sugarTransport,
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  onError: (error) => {
    const { retryAfter, photosRefused } = readSugarError(error);
    if (retryAfter) retryTimes.set(error, Date.now() + retryAfter * 1000);
    if (error instanceof TypeError) {
      markUnanswered({ lost: true });
      restoreUnanswered();
    } else if (restoreCancelledCards()) return;
    else if (photosRefused && takeBackLastMessage()) return;
    settleLastReply({ blocked: retryAfter > 0 });
  },
});

// When each rate-limited message may be sent again. Kept with the error, so
// the countdown carries on while Sugar is closed.
const retryTimes = new WeakMap<Error, number>();

const MotionMessageScrollerItem = motion.create(MessageScrollerItem);

// What to show when a message didn't go through. The API sends
// { message, retryAfter } with a 429 when the chat's rate limit is reached.
function readSugarError(error: Error) {
  let message = "Sugar couldn't answer right now. Please try again.";
  // Seconds until the limit lifts: up to a minute, or the rest of the day
  let retryAfter = 0;
  // Sending it again won't help: only a new chat does
  let tooLong = false;
  // Too many photos for today, or a guest's photo: the message goes back in
  // the box, to be sent without them
  let photosRefused = false;
  // Only signed-in customers can send photos
  let signIn = false;
  try {
    const body: unknown = JSON.parse(error.message);
    if (body && typeof body === "object") {
      if ("message" in body && typeof body.message === "string")
        message = body.message;
      if ("retryAfter" in body && typeof body.retryAfter === "number")
        retryAfter = body.retryAfter;
      if ("tooLong" in body) tooLong = body.tooLong === true;
      if ("signIn" in body) signIn = body.signIn === true;
      photosRefused = signIn || "photosLeft" in body;
    }
  } catch {
    // Not JSON, e.g. the network is down
  }
  return {
    message,
    retryAfter,
    limitedToday: retryAfter > 60,
    tooLong,
    photosRefused,
    signIn,
  };
}

type ChatPart = ChatMessage["parts"][number];

function isCartChange(part: ChatPart) {
  return (
    part.type === "tool-addToCart" ||
    part.type === "tool-updateCartQuantity" ||
    part.type === "tool-removeFromCart"
  );
}

// A step that hasn't finished yet
function isRunning(part: ChatPart) {
  return (
    "state" in part &&
    (part.state === "input-streaming" ||
      part.state === "input-available" ||
      part.state === "approval-responded")
  );
}

// A change that has started and can't be called back
function isChangeRunning(part: ChatPart) {
  return isApprovalPart(part)
    ? part.state === "approval-responded" && part.approval.approved
    : isCartChange(part) && isRunning(part);
}

// A change that was cut off before its Confirm card showed, so it never ran
function isUnasked(part: ChatPart) {
  return (
    isApprovalPart(part) &&
    (part.state === "input-streaming" || part.state === "input-available")
  );
}

// Thinking, step markers and blank text don't count as an answer
function isAnswer(part: ChatPart) {
  return (
    part.type !== "step-start" &&
    part.type !== "reasoning" &&
    !(part.type === "text" && !part.text.trim())
  );
}

// A step that never got its result. Lookups are taken out. A change may have
// gone through anyway, so it stays, marked so Sugar checks before repeating it.
// A Confirm the message limit blocked never reached Sugar, so it's asked again.
function settleStep(part: ChatPart, blocked: boolean): ChatPart[] {
  if (!isRunning(part)) return [part];
  if (
    !(isApprovalPart(part) || isCartChange(part)) ||
    part.state === "input-streaming" ||
    isUnasked(part)
  )
    return [];
  const declined =
    part.state === "approval-responded" && !part.approval.approved;
  if (blocked && part.state === "approval-responded" && !declined) {
    const { id, signature } = part.approval;
    return [
      {
        ...part,
        state: "approval-requested",
        approval: { id, signature },
      } as ChatPart,
    ];
  }
  return [
    (declined
      ? { ...part, state: "output-denied" }
      : {
          ...part,
          state: "output-error",
          errorText: UNKNOWN_RESULT,
        }) as ChatPart,
  ];
}

// Tidies a reply that was stopped or cut off. Claude refuses a chat with a
// step left without a result, or a reply that ends in thinking.
function settleLastReply({ blocked = false } = {}) {
  const last = sugarChat.messages.at(-1);
  if (last?.role !== "assistant") return;
  const settled = last.parts.flatMap((part) => settleStep(part, blocked));
  const parts = settled.slice(0, settled.findLastIndex(isAnswer) + 1);
  sugarChat.messages = [
    ...sugarChat.messages.slice(0, -1),
    ...(parts.length > 0 ? [{ ...last, parts }] : []),
  ];
}

// Cards that answer by themselves, such as a list of products
function isResultCard(part: ChatPart) {
  return (
    part.type === "tool-showProducts" ||
    part.type === "tool-previewCheckout" ||
    part.type === "tool-draftCustomCake" ||
    part.type === "tool-draftConcern" ||
    part.type === "tool-draftConcernReply" ||
    part.type === "tool-draftFollowUp"
  );
}

// Lookups that show a card. After a lost connection they don't count as an
// answer: the server may have gone on to change something.
function isLookupCard(part: ChatPart) {
  return (
    part.type === "tool-getMyOrders" ||
    part.type === "tool-viewCart" ||
    part.type === "tool-getMyConcerns"
  );
}

// A reply that only looked things up hasn't answered yet, even if it said
// "Let me check the menu" first
function hasAnswered(message: ChatMessage, { lost }: { lost: boolean }) {
  return (
    message.parts.findLast(isAnswer)?.type === "text" ||
    message.parts.some(
      (part) =>
        ((isApprovalPart(part) || isCartChange(part)) &&
          part.state !== "input-streaming" &&
          !isUnasked(part)) ||
        ((isResultCard(part) || (!lost && isLookupCard(part))) &&
          "state" in part &&
          part.state === "output-available"),
    )
  );
}

// The message that was stopped, or lost its connection, before an answer, and
// the reply that was cut off. They stay on screen until the next message.
let unansweredIds: string[] = [];

// Runs before the reply is tidied, which takes out the step it was on
function markUnanswered({ lost }: { lost: boolean }) {
  const last = sugarChat.messages.at(-1);
  const reply = last?.role === "assistant" ? last : undefined;
  const asked = reply ? sugarChat.messages.at(-2) : last;
  unansweredIds =
    asked?.role === "user" && !(reply && hasAnswered(reply, { lost }))
      ? [asked.id, ...(reply ? [reply.id] : [])]
      : [];
}

// Sugar may have acted on the unanswered message already, and would do it
// again if it was sent along with the next one
function dropUnanswered() {
  const last = sugarChat.messages.at(-1);
  if (last && unansweredIds.includes(last.id))
    sugarChat.messages = sugarChat.messages.filter(
      ({ id }) => !unansweredIds.includes(id),
    );
  unansweredIds = [];
}

const isSugarBusy = () =>
  sugarChat.status === "submitted" || sugarChat.status === "streaming";

// customer: signed in, so Sugar can change their cart without asking first
async function stopSugar({ customer }: { customer: boolean }) {
  // The server can't be told, so the reply may still go through. This ends as
  // a lost connection, which asks the user to check.
  if (getSugarConnection() !== "ok") {
    sugarTransport.giveUp();
    return;
  }
  const heard = sugarTransport.stopReply();
  await sugarChat.stop();
  // Worked out before the reply is tidied, in case the server didn't hear Stop
  markUnanswered({ lost: true });
  const unansweredIfLost = unansweredIds;
  markUnanswered({ lost: false });
  restoreUnanswered();
  settleLastReply();
  // The server may still be going, so the customer is asked to check
  if (!(await heard) && customer && !isSugarBusy()) {
    if (unansweredIds.length === 0 && unansweredIfLost.length > 0) {
      unansweredIds = unansweredIfLost;
      restoreUnanswered();
    }
    sugarChat.loseConnection();
  }
}

// Typing a message instead of confirming cancels the card. Its tap would never
// be sent, and Claude may refuse a chat with a step left without a result.
// Answers are only sent once every card has one, so a card confirmed while
// another still waits hasn't run, and is cancelled too.
function cancelCard(part: ChatPart): ChatPart {
  if (
    !isApprovalPart(part) ||
    (part.state !== "approval-requested" && part.state !== "approval-responded")
  )
    return part;
  const reason =
    part.state === "approval-requested"
      ? "The user sent a new message instead of confirming."
      : part.approval.approved
        ? "The user confirmed this, but it didn't run, because they sent a new message before answering the other cards. Nothing was changed. If they still want it, ask them to confirm it again."
        : "The user cancelled this.";
  return {
    ...part,
    state: "output-denied",
    approval: { ...part.approval, approved: false, reason },
  } as ChatPart;
}

// The chat from before the newest message cancelled its cards
let beforeCancelling: ChatMessage[] | undefined;

function cancelPendingCards() {
  const before = sugarChat.messages;
  const messages = before.map((message) =>
    message.parts.some((part) => cancelCard(part) !== part)
      ? { ...message, parts: message.parts.map(cancelCard) }
      : message,
  );
  const cancelled = messages.some((message, i) => message !== before[i]);
  beforeCancelling = cancelled ? before : undefined;
  if (cancelled) sugarChat.messages = messages;
}

// A message that never reached Sugar, such as at the message limit, didn't
// cancel anything. Its cards come back, and it goes back in the box.
function restoreCancelledCards() {
  const last = sugarChat.messages.at(-1);
  if (!beforeCancelling || last?.role !== "user") return false;
  sugarChat.messages = beforeCancelling;
  beforeCancelling = undefined;
  void restoreMessage(last);
  return true;
}

// Takes a message the server refused out of the chat, and puts it back in the
// box
function takeBackLastMessage() {
  const last = sugarChat.messages.at(-1);
  if (last?.role !== "user") return false;
  sugarChat.messages = sugarChat.messages.slice(0, -1);
  void restoreMessage(last);
  return true;
}

// Sends nothing while Sugar is busy: a new message would take over from the
// reply being written, and the result of its change would be lost
async function ask(message: Parameters<typeof sugarChat.sendMessage>[0]) {
  if (isSugarBusy()) return;
  dropUnanswered();
  cancelPendingCards();
  await sugarChat.sendMessage(message);
}

// The message being written. Kept outside the chat, so closing Sugar or
// opening the full page doesn't lose it.
type Draft = { text: string; images: SelectedImage[] };
const emptyDraft: Draft = { text: "", images: [] };
let savedDraft = emptyDraft;
const draftListeners = new Set<() => void>();

function updateDraft(change: (draft: Draft) => Partial<Draft>) {
  savedDraft = { ...savedDraft, ...change(savedDraft) };
  for (const listener of draftListeners) listener();
}

function subscribeToDraft(listener: () => void) {
  draftListeners.add(listener);
  return () => {
    draftListeners.delete(listener);
  };
}

function useDraft() {
  return React.useSyncExternalStore(
    subscribeToDraft,
    () => savedDraft,
    () => emptyDraft,
  );
}

// Two messages in one box, for when the user is already writing another
const joinText = (...texts: string[]) =>
  texts.filter((text) => text.trim()).join("\n");

// Sends a message as if the user typed it. While Sugar is busy it goes in the
// box instead, below what is already there.
export function sendToSugar(text: string) {
  if (!isSugarBusy()) void ask({ text });
  else if (!savedDraft.text.endsWith(text))
    updateDraft((draft) => ({ text: joinText(draft.text, text) }));
}

// The box after a message was put back in it, and before
let restoredDraft: { draft: Draft; before: Draft } | undefined;

// Takes the message out of the box again when it's sent with Try again
function undoRestore() {
  if (restoredDraft && savedDraft === restoredDraft.draft) {
    const { before } = restoredDraft;
    updateDraft(() => before);
  }
  restoredDraft = undefined;
}

// Puts a message that got no reply back in the box, above anything the user
// has written since. arrived is whether Sugar may have received it, and
// counted its photos.
async function restoreMessage(message: ChatMessage, { arrived = false } = {}) {
  const images = await Promise.all(
    message.parts
      .filter((part) => part.type === "file")
      .map(async ({ url, mediaType, filename = "photo" }) => {
        const blob = await (await fetch(url)).blob();
        const file = new File([blob], filename, { type: mediaType });
        return {
          file,
          url: URL.createObjectURL(file),
          filename,
          counted: arrived,
        };
      }),
  );
  const before = savedDraft;
  updateDraft((draft) => ({
    text: joinText(getMessageText(message), draft.text),
    images: [...images, ...draft.images],
  }));
  restoredDraft = { draft: savedDraft, before };
}

// Runs before the next message takes the unanswered one out of the chat
function restoreUnanswered() {
  const asked = sugarChat.messages.find(
    ({ id, role }) => role === "user" && unansweredIds.includes(id),
  );
  if (asked) void restoreMessage(asked, { arrived: true });
}

// The last lost connection that was dealt with, so reopening Sugar doesn't
// reload everything again
let handledLoss: Error | undefined;

// Starts over: waits for any reply in progress to stop, then clears the
// messages and any error left from the last request. New chat keeps the
// message being written; signing out clears it.
export async function resetSugarChat({ keepDraft = false } = {}) {
  if (!keepDraft) updateDraft(() => emptyDraft);
  const heard = isSugarBusy() ? sugarTransport.stopReply() : true;
  await sugarChat.stop();
  sugarChat.messages = [];
  sugarChat.clearError();
  sessionStorage.removeItem(SAVED_CHAT_KEY);
  if (!(await heard) && keepDraft && !isSugarBusy()) sugarChat.loseConnection();
}

// Keeps the chat in this tab while a guest leaves to sign in. If photos make
// it too big for the browser to keep, it keeps the chat without them.
function saveChatForSignIn() {
  try {
    sessionStorage.setItem(SAVED_CHAT_KEY, JSON.stringify(sugarChat.messages));
  } catch {
    const withoutPhotos = sugarChat.messages.map((message) => ({
      ...message,
      parts: message.parts.filter((part) => part.type !== "file"),
    }));
    try {
      sessionStorage.setItem(SAVED_CHAT_KEY, JSON.stringify(withoutPhotos));
    } catch {
      // Still too big: they sign in and start a new chat
    }
  }
}

type PreviewImage = { url: string; filename: string };
// counted: sent before, so sending it again doesn't use up today's photos
type SelectedImage = PreviewImage & { file: File; counted?: boolean };

// The server checks both limits too. Keep in sync with
// backend/src/validators/sugar.validator.ts and sugar-photo.service.ts.
const MAX_CHAT_PHOTOS = 10;
const PHOTOS_PER_DAY = 10;

// Photos in the chat, without a message that will be taken out of it when the
// next one is sent
const countPhotos = (messages: ChatMessage[]) =>
  messages
    .filter(({ id }) => !unansweredIds.includes(id))
    .flatMap(({ parts }) => parts)
    .filter((part) => part.type === "file").length;

const photosLeftQueryKey = (userId?: string) =>
  ["sugar", "photos-left", userId] as const;

// How many photos the customer can still send today. null means no limit.
function usePhotosLeft(userId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: photosLeftQueryKey(userId),
    queryFn: async () => {
      const { data } = await axios.get<{ left: number | null }>(
        `${API_ORIGIN}/api/v1/sugar/photos`,
        { withCredentials: true },
      );
      return data.left;
    },
    enabled: enabled && !!userId,
  }).data;
}

function SugarAvatar() {
  return (
    <MessageAvatar className="size-7 min-w-7 self-start bg-brand-banner text-brand-caramel">
      <IconSparkles className="size-4" stroke={1.5} />
    </MessageAvatar>
  );
}

function ThinkingLine() {
  return (
    <TraceLine status="running">
      <TraceIcon>
        <Spinner strokeWidth={1.5} />
      </TraceIcon>
      <TraceTitle>Thinking</TraceTitle>
    </TraceLine>
  );
}

const ChatMessageRow = React.memo(function ChatMessageRow({
  message,
  streaming,
  shouldReduceMotion,
  openPreview,
  respondToApproval,
  blockedUntil,
  waiting,
}: {
  message: ChatMessage;
  streaming: boolean;
  shouldReduceMotion: boolean | null;
  openPreview: (image: PreviewImage) => void;
  respondToApproval: (id: string, approved: boolean) => void;
  // When the message limit lets the user confirm again
  blockedUntil: number;
  // Sent, and no reply has started yet
  waiting: boolean;
}) {
  // Where the sign-in button brings the user back to
  const pathname = usePathname();

  if (message.role === "user") {
    const images = message.parts.filter(
      (part): part is Extract<ChatMessage["parts"][number], { type: "file" }> =>
        part.type === "file" && part.mediaType.startsWith("image/"),
    );
    const textParts = message.parts.filter((part) => part.type === "text");
    const hasText = textParts.some((part) => part.text.trim().length > 0);

    return (
      <MotionMessageScrollerItem
        messageId={message.id}
        scrollAnchor
        initial={shouldReduceMotion ? false : "initial"}
        animate="animate"
      >
        <Message align="end">
          <MessageContent className="flex flex-col items-end gap-2">
            {images.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                {images.map((part, index) => (
                  <Button
                    key={index}
                    type="button"
                    onClick={() => {
                      openPreview({
                        url: part.url,
                        filename: part.filename ?? "attached-image",
                      });
                    }}
                    className="relative h-48 w-64 shrink-0 overflow-hidden rounded-xl border bg-muted cursor-zoom-in"
                  >
                    <Image
                      src={part.url}
                      alt={part.filename ?? "Uploaded image"}
                      fill
                      unoptimized
                      sizes="256px"
                      className="object-cover transition-transform duration-200 hover:scale-105"
                    />
                  </Button>
                ))}
              </div>
            )}
            {hasText && (
              <Bubble align="end" variant="muted" className="rounded-xl">
                <BubbleContent>
                  {textParts.map((part, index) => (
                    <span key={index}>{part.text}</span>
                  ))}
                </BubbleContent>
              </Bubble>
            )}
          </MessageContent>
        </Message>
        {/* Not a row of its own: when the reply replaced that row, the chat
            jumped back to an old message */}
        {waiting && (
          <Message className="mt-6">
            <SugarAvatar />
            <MessageContent>
              <Trace>
                <ThinkingLine />
              </Trace>
            </MessageContent>
          </Message>
        )}
      </MotionMessageScrollerItem>
    );
  }

  const steps = message.parts.filter(
    (part) =>
      // Claude's thinking is summarized or left out, so skip empty rows
      (part.type === "reasoning" && part.text.trim().length > 0) ||
      (part.type.startsWith("tool-") && part.type !== "tool-showProducts"),
  );
  // Nothing on screen is moving: Sugar is between steps, or hasn't started
  const lastPart = message.parts.at(-1);
  const thinking =
    streaming &&
    !(lastPart?.type === "text" && lastPart.text.trim()) &&
    !(
      lastPart &&
      lastPart === steps.at(-1) &&
      (isRunning(lastPart) ||
        (lastPart.type === "reasoning" && lastPart.state === "streaming") ||
        ("state" in lastPart && lastPart.state === "approval-requested"))
    );
  const pendingApprovals = message.parts
    .filter(isApprovalPart)
    .filter(
      (part) =>
        part.state === "approval-requested" && !part.approval.isAutomatic,
    );
  const myOrders = message.parts
    .flatMap((part) =>
      part.type === "tool-getMyOrders" &&
      part.state === "output-available" &&
      part.output.signedIn
        ? [part.output]
        : [],
    )
    .at(-1);
  // Links to where a finished change shows in the app
  const resultLinks = message.parts.filter(isApprovalPart).flatMap((part) => {
    if (part.state !== "output-available") return [];
    const key = part.toolCallId;
    switch (part.type) {
      case "tool-placeOrder":
        return part.output.signedIn && "orderCode" in part.output
          ? [
              {
                key,
                href: myOrderHref(part.output.orderCode),
                label: `View ${part.output.orderCode} on My orders`,
              },
            ]
          : [];
      case "tool-cancelMyOrder":
        return part.output.signedIn &&
          part.output.results.some((result) => "status" in result)
          ? [{ key, href: "/orders", label: "Open My orders" }]
          : [];
      case "tool-sendCustomCakeRequest":
        return part.output.signedIn && "code" in part.output
          ? [
              {
                key,
                href: myOrderHref(part.output.code),
                label: "View your request on My orders",
              },
            ]
          : [];
      case "tool-updateOrderStatus":
        return part.output.results.some((result) => "status" in result)
          ? [{ key, href: "/admin/orders", label: "Open the Orders page" }]
          : [];
      case "tool-assignRider":
        return "error" in part.output
          ? []
          : [{ key, href: "/admin/orders", label: "Open the Orders page" }];
      case "tool-setConcernStatus":
        return part.output.results.some((result) => "status" in result)
          ? [{ key, href: "/admin/concerns", label: "Open the Concerns page" }]
          : [];
      case "tool-restockProduct":
      case "tool-setParStock":
        return "error" in part.output
          ? []
          : [
              {
                key,
                href: "/admin/inventory",
                label: "Open the Inventory page",
              },
            ];
    }
  });
  // Sugar showed only some of the menu: link to the rest, on the category
  // the customer asked about if they named one
  const menuLookup = message.parts
    .flatMap((part) =>
      part.type === "tool-getMenu" &&
      part.state === "output-available" &&
      !part.input.productIds &&
      part.output.products.length < part.output.total
        ? [part.input]
        : [],
    )
    .at(-1);
  const browseHref =
    menuLookup &&
    (categoryLinks.find(({ label }) => label === menuLookup.category)?.href ??
      "/");
  const checkoutPreview = message.parts
    .flatMap((part) =>
      part.type === "tool-previewCheckout" &&
      part.state === "output-available" &&
      part.output.signedIn &&
      !("error" in part.output)
        ? [part.output]
        : [],
    )
    .at(-1);
  // No saved address to check out with: offer the address form here
  const needsAddress = message.parts.some(
    (part) =>
      part.type === "tool-previewCheckout" &&
      part.state === "output-available" &&
      part.output.signedIn &&
      "needsAddress" in part.output,
  );
  const cakeDraft = message.parts
    .flatMap((part) =>
      part.type === "tool-draftCustomCake" &&
      part.state === "output-available" &&
      part.output.signedIn &&
      !("error" in part.output)
        ? [part.output]
        : [],
    )
    .at(-1);
  const concernDraft = message.parts
    .flatMap((part) =>
      part.type === "tool-draftConcern" &&
      part.state === "output-available" &&
      part.output.signedIn
        ? [part.output]
        : [],
    )
    .at(-1);
  const replyDraft = message.parts
    .flatMap((part) =>
      part.type === "tool-draftConcernReply" &&
      part.state === "output-available" &&
      !("error" in part.output)
        ? [part.output]
        : [],
    )
    .at(-1);
  const myConcerns = message.parts
    .flatMap((part) =>
      part.type === "tool-getMyConcerns" &&
      part.state === "output-available" &&
      part.output.signedIn
        ? [part.output.concerns]
        : [],
    )
    .at(-1);
  const followUp = message.parts
    .flatMap((part) =>
      part.type === "tool-draftFollowUp" &&
      part.state === "output-available" &&
      part.output.signedIn &&
      !("error" in part.output)
        ? [part.output]
        : [],
    )
    .at(-1);
  const suggested = message.parts.flatMap((part) =>
    part.type === "tool-showProducts" && part.state === "output-available"
      ? part.output
      : [],
  );

  const cart = message.parts
    .flatMap((part) =>
      part.type === "tool-viewCart" && part.state === "output-available"
        ? [part.output]
        : [],
    )
    .at(-1);
  const needsSignIn = message.parts.some(
    (part) =>
      (part.type === "tool-viewCart" ||
        part.type === "tool-addToCart" ||
        part.type === "tool-updateCartQuantity" ||
        part.type === "tool-removeFromCart" ||
        part.type === "tool-cancelMyOrder" ||
        part.type === "tool-getMyOrders" ||
        part.type === "tool-previewCheckout" ||
        part.type === "tool-placeOrder" ||
        part.type === "tool-draftCustomCake" ||
        part.type === "tool-draftConcern" ||
        part.type === "tool-getMyConcerns" ||
        part.type === "tool-draftFollowUp" ||
        part.type === "tool-sendCustomCakeRequest") &&
      part.state === "output-available" &&
      !part.output.signedIn,
  );

  // A cart change without a cart table: show a quick link to open the cart
  const cartUpdated =
    !cart &&
    message.parts.some(
      (part) =>
        (part.type === "tool-addToCart" ||
          part.type === "tool-updateCartQuantity" ||
          part.type === "tool-removeFromCart") &&
        part.state === "output-available" &&
        part.output.signedIn &&
        !("error" in part.output),
    );
  const reply = getMessageText(message);

  return (
    <MessageScrollerItem messageId={message.id}>
      <Message>
        <SugarAvatar />
        <MessageContent className="gap-3">
          {(steps.length > 0 || (thinking && !reply)) && (
            <Trace>
              {steps.map((part, index) => (
                <StepRow
                  key={index}
                  part={part}
                  streaming={streaming}
                  unanswered={streaming ? 0 : pendingApprovals.length}
                />
              ))}
              {thinking && !reply && <ThinkingLine />}
            </Trace>
          )}
          {reply && <Markdown>{reply}</Markdown>}
          {thinking && reply && <ThinkingLine />}
          {/* Cards and buttons wait for the reply to finish, so the text
              comes first. Sugar calls its tools before it writes. */}
          {!streaming && (
            <>
              {myOrders && (
                <OrdersCard
                  orders={myOrders.orders}
                  totalOrders={myOrders.totalOrders}
                />
              )}
              {checkoutPreview && (
                <CheckoutPreviewCard preview={checkoutPreview} />
              )}
              {needsAddress && (
                <AddAddressCard
                  onSaved={() =>
                    sendToSugar(
                      "I added my delivery address. Please check out my order.",
                    )
                  }
                />
              )}
              {cakeDraft && <CakeDraftCard draft={cakeDraft} />}
              {concernDraft && (
                <div className="flex flex-col gap-3 rounded-xl border p-3">
                  <p className="text-sm font-medium">Contact Whiskly</p>
                  <ContactForm inChat draft={concernDraft} />
                </div>
              )}
              {myConcerns && myConcerns.length > 0 && (
                <ul className="divide-y rounded-xl border text-sm">
                  {myConcerns.slice(0, 5).map((concern) => (
                    <li
                      key={concern.id}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate">
                          <span className="font-medium">{concern.code}</span> ·{" "}
                          {concern.topic}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          Sent {formatConcernDate(concern.createdAt)}
                          {concern.resolvedAt
                            ? ` · Resolved ${formatConcernDate(concern.resolvedAt)}`
                            : concern.order && ` · ${concern.order}`}
                        </span>
                      </span>
                      <Badge
                        variant="outline"
                        className={concernStatusPill[concern.status]}
                      >
                        {concern.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
              {followUp &&
                ("tooSoon" in followUp ? (
                  <p className="rounded-xl bg-muted p-3 text-sm">
                    You can send a follow-up on {followUp.code} from{" "}
                    <span className="font-medium">
                      {formatConcernDate(followUp.followUpFrom)}
                    </span>
                    , 5 days after you last wrote.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border p-3">
                    <p className="text-sm font-medium">Contact Whiskly</p>
                    <ContactForm
                      inChat
                      draft={{
                        topic: followUp.topic,
                        order: followUp.order,
                        message: followUp.message,
                        followUp: {
                          id: followUp.id,
                          code: followUp.code,
                          sentAt: followUp.sentAt,
                        },
                      }}
                    />
                  </div>
                ))}
              {replyDraft && (
                <div className="flex flex-col gap-3 rounded-xl border p-3">
                  <p className="text-sm font-medium">
                    Reply to {replyDraft.customer.name} · {replyDraft.code}
                  </p>
                  <p className="text-sm whitespace-pre-line text-foreground/80">
                    {replyDraft.reply}
                  </p>
                  {/* Sugar can't email: this fills in the admin's own email app */}
                  <a
                    href={replyMailto(replyDraft, replyDraft.reply)}
                    className={cn(buttonVariants({ size: "sm" }), "w-fit")}
                  >
                    <IconMail data-icon="inline-start" aria-hidden="true" />
                    Open in email app
                  </a>
                </div>
              )}
              {suggested.length === 1 &&
                suggested.map((product) => (
                  <div
                    key={product.id}
                    className="overflow-hidden rounded-xl border"
                  >
                    <div className="relative aspect-4/3 bg-muted">
                      <ProductImage
                        src={product.image}
                        alt={product.name}
                        sizes="(min-width: 640px) 400px, 100vw"
                        className="p-[8%]"
                      />
                      <FavoriteButton
                        product={product}
                        className="absolute top-3 right-3"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="absolute right-3 bottom-3 rounded-full bg-background shadow-sm hover:bg-background"
                        aria-label={`View full image of ${product.name}`}
                        onClick={() =>
                          openPreview({
                            url: product.image,
                            filename: product.name,
                          })
                        }
                      >
                        <IconMaximize className="size-4" stroke={1.5} />
                      </Button>
                    </div>
                    <Link
                      href={`/products/${product.id}`}
                      className="flex items-center gap-3 p-3 transition-colors hover:bg-muted"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-medium">
                          {product.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {ratingLabel(product)}
                        </span>
                        <ProductTags product={product} />
                      </span>
                      <span className="text-sm font-medium tabular-nums">
                        <RegularPrice sale={product.sale} />{" "}
                        {peso.format(product.price)}
                      </span>
                      <IconArrowUpRight
                        className="size-4 text-muted-foreground"
                        stroke={1.5}
                      />
                    </Link>
                  </div>
                ))}

              {suggested.length > 1 && (
                <div className="flex flex-col divide-y overflow-hidden rounded-xl border">
                  {suggested.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 p-2"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        className="relative size-12 shrink-0 cursor-zoom-in overflow-hidden rounded-lg bg-muted p-0"
                        aria-label={`View full image of ${product.name}`}
                        onClick={() =>
                          openPreview({
                            url: product.image,
                            filename: product.name,
                          })
                        }
                      >
                        <ProductImage
                          src={product.image}
                          alt=""
                          sizes="48px"
                          className="p-1"
                        />
                      </Button>
                      <Link
                        href={`/products/${product.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none hover:underline focus-visible:underline"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm font-medium">
                            {product.name}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {ratingLabel(product)}
                          </span>
                          <ProductTags product={product} />
                        </span>
                        <span className="text-sm font-medium tabular-nums">
                          <RegularPrice sale={product.sale} />{" "}
                          {peso.format(product.price)}
                        </span>
                      </Link>
                      <FavoriteButton product={product} />
                    </div>
                  ))}
                </div>
              )}
              {/* Under the products, so the picks come first */}
              {browseHref && (
                <ResultLink href={browseHref} products>
                  Browse all products
                </ResultLink>
              )}
              {needsSignIn && (
                <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
                  <p className="text-sm">
                    Sign in to use your cart and orders.
                  </p>
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname)}`}
                    onClick={saveChatForSignIn}
                    className={buttonVariants({ size: "sm" })}
                  >
                    Sign in
                    <IconArrowUpRight
                      data-icon="inline-end"
                      className="size-4"
                      stroke={1.5}
                    />
                  </Link>
                </div>
              )}
              {cart?.signedIn && (
                <div className="overflow-hidden rounded-xl border">
                  {cart.items.length === 0 ? (
                    <Empty className="p-6">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <IconShoppingBag aria-hidden="true" />
                        </EmptyMedia>
                        <EmptyTitle>Your cart is empty</EmptyTitle>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead className="px-3">Item</TableHead>
                          <TableHead className="px-3 text-right">Qty</TableHead>
                          <TableHead className="px-3 text-right">
                            Subtotal
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {cart.items.map((item) => (
                          <TableRow key={item.productId}>
                            <TableCell className="px-3 whitespace-normal">
                              {item.name}
                              <span className="block text-xs text-muted-foreground">
                                {peso.format(item.price)} each
                              </span>
                            </TableCell>
                            <TableCell className="px-3 text-right tabular-nums">
                              {item.quantity}
                            </TableCell>
                            <TableCell className="px-3 text-right tabular-nums">
                              {peso.format(item.subtotal)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow>
                          <TableCell className="px-3" colSpan={2}>
                            Items total
                          </TableCell>
                          <TableCell className="px-3 text-right tabular-nums">
                            {peso.format(cart.total)}
                          </TableCell>
                        </TableRow>
                      </TableFooter>
                    </Table>
                  )}
                  <Link
                    href="/?cart=open"
                    className="flex items-center justify-center gap-1.5 border-t p-2.5 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    View cart
                    <IconArrowUpRight className="size-4" stroke={1.5} />
                  </Link>
                </div>
              )}
              {/* Actions last, under the cards they act on */}
              {pendingApprovals.map((part) => (
                <ApprovalCard
                  key={part.toolCallId}
                  part={part}
                  respond={respondToApproval}
                  blockedUntil={blockedUntil}
                />
              ))}
              {resultLinks.map((link) => (
                <ResultLink key={link.key} href={link.href}>
                  {link.label}
                </ResultLink>
              ))}
              {cartUpdated && (
                <Link
                  href="/?cart=open"
                  className="flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <IconShoppingBag className="size-4" stroke={1.5} />
                  View your cart
                  <IconArrowUpRight className="size-4" stroke={1.5} />
                </Link>
              )}
            </>
          )}
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
});

// Good morning/afternoon/evening in Philippine time, with their first name
const manilaHour = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  hourCycle: "h23",
});

// Read on the client only, so the prerender doesn't freeze the time
const subscribeNever = () => () => {};
const manilaNow = () => Number(manilaHour.format(Date.now()));

function greeting(hour: number | null, name?: string) {
  if (hour === null) return "Hi there";
  const part =
    hour >= 5 && hour < 12
      ? "morning"
      : hour >= 12 && hour < 18
        ? "afternoon"
        : "evening";
  const firstName = name?.trim().split(/\s+/)[0];
  return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`;
}

// What Sugar can help with, shown before the first message
const suggestions = {
  admin: [
    { icon: IconPackage, question: "What should I restock?" },
    { icon: IconMoped, question: "Which orders need a rider?" },
    { icon: IconChartBar, question: "How did last week go?" },
  ],
  customer: [
    { icon: IconCookie, question: "Help me pick a treat" },
    { icon: IconMoped, question: "Where's my order?" },
    { icon: IconCake, question: "Design a custom cake" },
  ],
};

export function SugarChat({ autoFocus = false }: { autoFocus?: boolean }) {
  const { data: session, isPending: sessionPending } = useSession();
  const isAdmin = session?.user.role === "ADMIN";
  const hour = React.useSyncExternalStore(
    subscribeNever,
    manilaNow,
    () => null,
  );
  const {
    messages,
    regenerate,
    status,
    error,
    addToolApprovalResponse,
  } = useChat<ChatMessage>({ chat: sugarChat });

  const respondToApproval = React.useCallback(
    (id: string, approved: boolean) => {
      void addToolApprovalResponse({ id, approved });
    },
    [addToolApprovalResponse],
  );

  // Back from signing in from Sugar: bring the guest's chat back and let
  // Sugar finish what they asked for, such as adding to their cart
  React.useEffect(() => {
    if (!session) return;
    const saved = sessionStorage.getItem(SAVED_CHAT_KEY);
    if (!saved) return;
    sessionStorage.removeItem(SAVED_CHAT_KEY);
    // Staff accounts get their own Sugar, not the shop's
    if (session.user.role === "ADMIN" || session.user.role === "RIDER") return;

    sugarChat.messages = JSON.parse(saved);
    void ask({ text: "I've signed in now." });
  }, [session]);

  // Where the sign-in button brings the user back to
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const lastParts = messages.at(-1)?.parts ?? [];
  // Counts, so each new change refreshes the pages again
  const ordersChanged = lastParts.filter(
    (part) =>
      (part.type === "tool-updateOrderStatus" ||
        part.type === "tool-assignRider") &&
      part.state === "output-available" &&
      !("error" in part.output),
  ).length;
  const stockChanged = lastParts.filter(
    (part) =>
      (part.type === "tool-restockProduct" ||
        part.type === "tool-setParStock") &&
      part.state === "output-available" &&
      !("error" in part.output),
  ).length;
  const concernsChanged = lastParts.filter(
    (part) =>
      part.type === "tool-setConcernStatus" &&
      part.state === "output-available" &&
      part.output.results.some((result) => "status" in result),
  ).length;
  const myOrdersChanged = lastParts.filter(
    (part) =>
      (part.type === "tool-placeOrder" || part.type === "tool-cancelMyOrder") &&
      part.state === "output-available" &&
      part.output.signedIn &&
      !("error" in part.output),
  ).length;

  const cartChanges =
    messages
      .at(-1)
      ?.parts.filter(
        (part) =>
          (part.type === "tool-addToCart" ||
            part.type === "tool-updateCartQuantity" ||
            part.type === "tool-removeFromCart") &&
          part.state === "output-available" &&
          part.output.signedIn &&
          !("error" in part.output),
      ).length ?? 0;
  React.useEffect(() => {
    if (cartChanges > 0)
      void queryClient.invalidateQueries({ queryKey: cartQueryKey });
  }, [cartChanges, queryClient]);

  React.useEffect(() => {
    if (ordersChanged > 0) void refreshAfterOrderChange(queryClient);
  }, [ordersChanged, queryClient]);

  React.useEffect(() => {
    if (concernsChanged > 0)
      void queryClient.invalidateQueries({ queryKey: adminConcernsQueryKey });
  }, [concernsChanged, queryClient]);

  React.useEffect(() => {
    if (stockChanged > 0)
      void queryClient.invalidateQueries({ queryKey: productsQueryKey });
  }, [stockChanged, queryClient]);

  const cakeRequestsChanged = lastParts.filter(
    (part) =>
      part.type === "tool-sendCustomCakeRequest" &&
      part.state === "output-available" &&
      part.output.signedIn &&
      !("error" in part.output),
  ).length;
  React.useEffect(() => {
    if (cakeRequestsChanged > 0)
      void queryClient.invalidateQueries({ queryKey: customCakesQueryKey });
  }, [cakeRequestsChanged, queryClient]);

  React.useEffect(() => {
    if (myOrdersChanged === 0) return;
    void queryClient.invalidateQueries({ queryKey: myOrdersQueryKey });
    void queryClient.invalidateQueries({ queryKey: cartQueryKey });
    void queryClient.invalidateQueries({ queryKey: productsQueryKey });
  }, [myOrdersChanged, queryClient]);

  const { text: draft, images: selectedImages } = useDraft();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [previewImage, setPreviewImage] = React.useState<PreviewImage | null>(
    null,
  );
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const objectUrls = React.useRef(new Set<string>());

  // Retain a removed/sent attachment while its preview is still closing.
  React.useEffect(() => {
    const activeUrls = new Set(selectedImages.map((image) => image.url));
    // Photos from before Sugar was closed
    for (const url of activeUrls) objectUrls.current.add(url);
    if (previewImage) activeUrls.add(previewImage.url);

    for (const url of objectUrls.current) {
      if (!activeUrls.has(url)) {
        URL.revokeObjectURL(url);
        objectUrls.current.delete(url);
      }
    }
  }, [selectedImages, previewImage]);

  React.useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      // Photos in the unsent message are still needed when Sugar reopens
      const kept = new Set(savedDraft.images.map((image) => image.url));
      for (const url of urls) if (!kept.has(url)) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  const openPreview = React.useCallback((image: PreviewImage) => {
    setPreviewImage(image);
    setIsPreviewOpen(true);
  }, [setPreviewImage, setIsPreviewOpen]);

  async function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    input.value = "";

    const images = (await Promise.all(files.map(shrinkPhoto))).map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.add(url);
      return { file, url, filename: file.name };
    });

    if (images.length)
      updateDraft((previous) => ({ images: [...previous.images, ...images] }));
  }

  function removeImage(url: string) {
    updateDraft((previous) => ({
      images: previous.images.filter((image) => image.url !== url),
    }));
  }

  const formRef = React.useRef<HTMLFormElement>(null);
  const isBusy = status === "submitted" || status === "streaming";
  const connection = React.useSyncExternalStore(
    subscribeToSugarConnection,
    getSugarConnection,
    (): SugarConnection => "ok",
  );
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const photosTooBig = !photosFit(selectedImages.map(({ file }) => file));

  const isGuest = !session && !sessionPending;
  const [askedToSignIn, setAskedToSignIn] = React.useState(false);
  const photosLeft = usePhotosLeft(
    session?.user.id,
    !isAdmin && selectedImages.length > 0,
  );
  const newPhotos = selectedImages.filter(({ counted }) => !counted).length;
  const chatPhotos = countPhotos(messages);
  // Why these photos can't be sent, shown before the customer tries
  const photoProblem =
    selectedImages.length === 0 || isGuest
      ? null
      : !isAdmin && typeof photosLeft === "number" && newPhotos > photosLeft
        ? photosLeft === 0
          ? `You've sent ${PHOTOS_PER_DAY} photos today. You can send more tomorrow, or keep chatting without photos.`
          : `You can send up to ${PHOTOS_PER_DAY} photos a day. You have ${photosLeft} left today.`
        : chatPhotos >= MAX_CHAT_PHOTOS
          ? `This chat has ${MAX_CHAT_PHOTOS} photos. Start a new chat to send more.`
          : chatPhotos + selectedImages.length > MAX_CHAT_PHOTOS
            ? `You can send up to ${MAX_CHAT_PHOTOS} photos in one chat. Please remove some.`
            : photosTooBig
              ? "These photos are too big to send together. Please remove some."
              : null;
  const canSend =
    (draft.trim().length > 0 || selectedImages.length > 0) &&
    !isBusy &&
    !photoProblem &&
    !(isGuest && selectedImages.length > 0);
  const isEmpty = messages.length === 0;
  // A change that has started can't be called back, so let it finish
  const changing = isBusy && lastParts.some(isChangeRunning);
  React.useEffect(() => {
    setSugarChanging(changing);
    return () => setSugarChanging(false);
  }, [changing]);
  // The browser gives a TypeError when the network fails. The server may have
  // finished the reply anyway, changes included.
  const lostConnection = error instanceof TypeError;
  // Sugar can change a signed-in customer's cart without asking first
  const checkCart = lostConnection && !!session && !isAdmin;
  // After New chat there is nothing else to say about a lost reply
  const sugarError =
    error && !(lostConnection && isEmpty && !checkCart)
      ? readSugarError(error)
      : undefined;
  const signInForPhotos =
    isGuest &&
    (askedToSignIn || selectedImages.length > 0 || !!sugarError?.signIn);
  // Asking again could repeat a change the failed reply already made
  const canRetry =
    sugarError &&
    !isEmpty &&
    !sugarError.limitedToday &&
    !sugarError.tooLong &&
    !sugarError.photosRefused &&
    !(
      messages.at(-1)?.role === "assistant" &&
      lastParts.some((part) => isApprovalPart(part) || isCartChange(part))
    );

  const blockedUntil = (error && retryTimes.get(error)) || 0;
  const secondsLeft = useSecondsUntil(blockedUntil);
  const unknownChange = lastParts.some(
    (part) =>
      isApprovalPart(part) &&
      part.state === "output-error" &&
      part.errorText === UNKNOWN_RESULT,
  );

  React.useEffect(() => {
    if (!lostConnection || !session || handledLoss === error) return;
    handledLoss = error;
    if (isAdmin) {
      void refreshAfterOrderChange(queryClient);
      for (const queryKey of [adminConcernsQueryKey, weeklyReportQueryKey])
        void queryClient.invalidateQueries({ queryKey });
      return;
    }

    for (const queryKey of [
      cartQueryKey,
      myOrdersQueryKey,
      customCakesQueryKey,
      productsQueryKey,
    ])
      void queryClient.invalidateQueries({ queryKey });
  }, [lostConnection, session, isAdmin, error, queryClient]);

  // Ready to type, except on phones, where the keyboard would cover the chat
  React.useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches)
      textareaRef.current?.focus();
  }, [autoFocus]);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSend) return;

    const dataTransfer = new DataTransfer();
    selectedImages.forEach(({ file }) => dataTransfer.items.add(file));

    void ask({
      text: draft.trim(),
      files: dataTransfer.files,
    });

    if (typeof photosLeft === "number")
      queryClient.setQueryData(
        photosLeftQueryKey(session?.user.id),
        photosLeft - newPhotos,
      );
    setAskedToSignIn(false);
    updateDraft(() => emptyDraft);
  }

  const handleDownloadImage = async () => {
    if (!previewImage) return;

    try {
      const response = await fetch(previewImage.url);

      if (!response.ok) {
        throw new Error("Failed to download image");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = previewImage.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      console.error("Image download failed:", error);
    }
  };

  return (
    <MessageScrollerProvider autoScroll>
      <div className="@container relative flex h-full w-full flex-col [[data-slot=preview]:has(&)]:bg-background [[data-slot=preview]:has(&)>div]:p-0!">
        {isEmpty ? (
          <Empty className="min-h-0 justify-center-safe overflow-y-auto p-6">
            <EmptyHeader>
              <EmptyMedia className="size-11 rounded-full bg-brand-banner text-brand-caramel">
                <IconSparkles className="size-5" stroke={1.5} />
              </EmptyMedia>
              <EmptyTitle className="font-sans text-xl font-semibold">
                <h2>{greeting(hour, session?.user.name)}</h2>
              </EmptyTitle>
            </EmptyHeader>
            {/* Waits for the session, so staff don't see the shop's questions */}
            <EmptyContent className="min-h-34 max-w-72 items-stretch gap-2">
              {!sessionPending &&
                suggestions[isAdmin ? "admin" : "customer"].map(
                  ({ icon: Icon, question }) => (
                    <Button
                      key={question}
                      type="button"
                      variant="outline"
                      className="h-10 justify-start gap-2.5 px-3.5 font-normal"
                      disabled={isBusy}
                      onClick={() => void ask({ text: question })}
                    >
                      <Icon className="text-brand-caramel" stroke={1.5} />
                      {question}
                    </Button>
                  ),
                )}
            </EmptyContent>
          </Empty>
        ) : (
          <div className="min-h-0 flex-1 pt-4">
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent
                  aria-busy={isBusy}
                  className="mx-auto w-full max-w-175 gap-6 px-4 py-0 @md:px-8"
                >
                  {messages.map((message, index) => (
                    <ChatMessageRow
                      key={message.id}
                      message={message}
                      streaming={isBusy && index === messages.length - 1}
                      shouldReduceMotion={shouldReduceMotion}
                      openPreview={openPreview}
                      respondToApproval={respondToApproval}
                      blockedUntil={blockedUntil}
                      waiting={
                        status === "submitted" &&
                        message.role === "user" &&
                        index === messages.length - 1
                      }
                    />
                  ))}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </div>
        )}

        <div className="mx-auto w-full max-w-175 px-4 pt-2 @md:px-8">
          {isBusy && connection !== "ok" && (
            <Alert className="mb-2">
              <IconWifiOff aria-hidden="true" />
              <AlertTitle>
                {connection === "offline" ? "You're offline" : "Reconnecting"}
              </AlertTitle>
              <AlertDescription>
                Sugar&apos;s reply will show here when you&apos;re back online.
              </AlertDescription>
            </Alert>
          )}
          {sugarError && (checkCart || (lostConnection && !canRetry)) ? (
            <Alert
              className={cn(
                "mb-2",
                checkCart && "has-data-[slot=alert-action]:pr-28",
              )}
            >
              <IconWifiOff aria-hidden="true" />
              <AlertTitle>Connection lost</AlertTitle>
              <AlertDescription>
                {checkCart
                  ? `Please check ${unknownChange ? "My orders" : "your cart"} before asking again.`
                  : isAdmin && unknownChange
                    ? "Please check if the change went through before asking again."
                    : "Sugar's reply was cut off."}
              </AlertDescription>
              {checkCart && (
                <AlertAction className="top-2">
                  <Link
                    href={unknownChange ? "/orders" : "/?cart=open"}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                    )}
                  >
                    {unknownChange ? "My orders" : "View cart"}
                  </Link>
                </AlertAction>
              )}
            </Alert>
          ) : (
            sugarError &&
            // Said by the alerts below
            !(sugarError.signIn && signInForPhotos) &&
            !(sugarError.photosRefused && photoProblem) && (
              <Alert
                className={cn(
                  "mb-2",
                  canRetry &&
                    (sugarError.retryAfter
                      ? "has-data-[slot=alert-action]:pr-4"
                      : "has-data-[slot=alert-action]:pr-28"),
                )}
              >
                <IconAlertCircle aria-hidden="true" />
                <AlertDescription>{sugarError.message}</AlertDescription>
                {canRetry && (
                  <AlertAction
                    // Or a screen reader reads out every second
                    aria-live="off"
                    className={
                      sugarError.retryAfter
                        ? "static col-start-2 mt-2"
                        : "top-2"
                    }
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="tabular-nums"
                      disabled={secondsLeft > 0}
                      onClick={() => {
                        undoRestore();
                        void regenerate();
                      }}
                    >
                      {secondsLeft > 0
                        ? `Try again in ${secondsLeft}s`
                        : "Try again"}
                    </Button>
                  </AlertAction>
                )}
              </Alert>
            )
          )}
          {photoProblem && (
            <Alert className="mb-2">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription>{photoProblem}</AlertDescription>
            </Alert>
          )}
          {signInForPhotos && (
            <Alert className="mb-2 has-data-[slot=alert-action]:pr-28">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription>Sign in to send photos.</AlertDescription>
              <AlertAction className="top-2">
                <Link
                  href={`/login?next=${encodeURIComponent(pathname)}`}
                  // Sugar carries on with the chat after signing in
                  onClick={isEmpty ? undefined : saveChatForSignIn}
                  className={buttonVariants({ size: "sm" })}
                >
                  Sign in
                </Link>
              </AlertAction>
            </Alert>
          )}
          <form ref={formRef} onSubmit={onSubmit} className="w-full">
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleImageSelect}
            />
            <InputGroup className="rounded-3xl border-border bg-background shadow-xs has-[[data-slot=input-group-control]:focus-visible]:ring-0">
              {selectedImages.length > 0 && (
                <InputGroupAddon align="block-start" className="w-full">
                  <div className="flex w-full flex-wrap gap-2 px-2 pt-2">
                    {selectedImages.map((image) => (
                      <div
                        key={image.url}
                        className="group relative size-14 shrink-0 overflow-hidden rounded-xl border bg-muted"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => openPreview(image)}
                          className="relative size-full cursor-zoom-in rounded-none p-0"
                          aria-label={`Preview ${image.filename}`}
                        >
                          <Image
                            src={image.url}
                            alt={image.filename}
                            fill
                            unoptimized
                            sizes="56px"
                            className="object-cover"
                          />
                        </Button>

                        <Button
                          type="button"
                          size="icon-xs"
                          variant="secondary"
                          onClick={() => removeImage(image.url)}
                          className="absolute top-1 right-1 size-5 rounded-full opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100"
                          aria-label={`Remove ${image.filename}`}
                        >
                          <IconX className="size-3" stroke={1.5} />
                        </Button>
                      </div>
                    ))}
                  </div>
                </InputGroupAddon>
              )}

              <InputGroupAddon className="absolute bottom-1.5 left-1.5 p-0 has-[>button]:ml-0">
                <InputGroupButton
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Add photos"
                  title="Add photos"
                  disabled={sessionPending}
                  onClick={() => {
                    // Before they choose a photo they can't send
                    if (isGuest) setAskedToSignIn(true);
                    else fileInputRef.current?.click();
                  }}
                >
                  <IconPlus className="size-5" stroke={1.5} />
                </InputGroupButton>
              </InputGroupAddon>

              <InputGroupTextarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(event) => {
                  const text = event.currentTarget.value;
                  updateDraft(() => ({ text }));
                }}
                placeholder={isEmpty ? "Ask Sugar…" : "Reply to Sugar…"}
                aria-label="Message"
                className="max-h-34 min-h-0 overflow-y-auto py-3 pr-12 pl-11"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    formRef.current?.requestSubmit();
                  }
                }}
              />

              <InputGroupAddon
                align="inline-end"
                className="absolute right-1.5 bottom-1.5 p-0 has-[>button]:mr-0"
              >
                {isBusy ? (
                  <InputGroupButton
                    key="stop"
                    variant="default"
                    size="icon-sm"
                    className="rounded-full"
                    aria-label="Stop"
                    title="Stop"
                    disabled={changing && connection === "ok"}
                    onClick={() => {
                      void stopSugar({ customer: !!session && !isAdmin }).then(() =>
                        // The last step may have finished before it stopped
                        queryClient.invalidateQueries({
                          queryKey: cartQueryKey,
                        }),
                      );
                    }}
                  >
                    <IconPlayerStopFilled className="size-4" />
                  </InputGroupButton>
                ) : (
                  <InputGroupButton
                    key="send"
                    type="submit"
                    variant="default"
                    size="icon-sm"
                    className="rounded-full"
                    disabled={!canSend}
                  >
                    <IconArrowUp className="size-4" stroke={2} />
                    <span className="sr-only">Send</span>
                  </InputGroupButton>
                )}
              </InputGroupAddon>
            </InputGroup>

            <p className="py-2 text-center text-xs text-balance text-muted-foreground">
              Sugar is an AI and can make mistakes.{" "}
              {isAdmin
                ? "Check important details."
                : "Check prices and allergy info."}
            </p>
          </form>

          <Dialog
            open={isPreviewOpen}
            onOpenChange={setIsPreviewOpen}
            onOpenChangeComplete={(open) => {
              if (!open) setPreviewImage(null);
            }}
          >
            <DialogContent className="w-[calc(100vw-3rem)] max-h-[calc(100dvh-1rem)] max-w-5xl gap-3 overflow-y-auto border-none bg-background/95 p-3 shadow-xl sm:gap-6 sm:p-4 [&_button]:cursor-pointer">
              <DialogHeader className="sr-only">
                <DialogTitle>Image preview</DialogTitle>
                <DialogDescription>
                  Preview and download your attached image.
                </DialogDescription>
              </DialogHeader>

              {previewImage && (
                <>
                  <div className="relative flex max-h-[75dvh] min-h-0 w-full items-center justify-center overflow-hidden rounded-lg bg-muted/30">
                    <Image
                      src={previewImage.url}
                      alt={previewImage.filename}
                      width={1600}
                      height={1200}
                      unoptimized
                      className="max-h-[75dvh] w-auto max-w-full object-contain"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleDownloadImage}
                    className="absolute right-3.5 top-12 z-50 size-8"
                    aria-label="Download image"
                    title="Download image"
                  >
                    <IconDownload className="size-4" stroke={1.5} />
                  </Button>
                </>
              )}

              <DialogFooter className="truncate text-center sm:justify-center text-xs">
                {previewImage?.filename ?? "Image preview"}
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </MessageScrollerProvider>
  );
}
