import {
  DefaultChatTransport,
  type HttpChatTransportInitOptions,
  type UIMessage,
  type UIMessageChunk,
} from "ai";

// Vercel refuses a request over 4.5 MB, and the whole chat is sent with every
// message. This is what its photos may take up, as base64 text.
const MAX_PHOTO_CHARS = 3_000_000;

export function photosFit(files: File[]) {
  // Base64 makes a file a third bigger, plus a short label in front
  const chars = files.reduce(
    (total, { size }) => total + (size * 4) / 3 + 100,
    0,
  );
  return chars <= MAX_PHOTO_CHARS;
}

// Keeps the newest photos that fit. Older ones are replaced with a note, so
// Sugar knows there was a photo it can't see anymore.
export function dropOldPhotos<Message extends UIMessage>(
  messages: Message[],
): Message[] {
  let left = MAX_PHOTO_CHARS;
  return messages
    .toReversed()
    .map((message) => {
      if (!message.parts.some((part) => part.type === "file")) return message;
      const size = message.parts.reduce(
        (total, part) => total + (part.type === "file" ? part.url.length : 0),
        0,
      );
      left -= size;
      if (left >= 0) return message;
      return {
        ...message,
        parts: message.parts.map((part) =>
          part.type === "file"
            ? { type: "text", text: "(An older photo, no longer attached.)" }
            : part,
        ),
      } as Message;
    })
    .toReversed();
}

const LOST = "The network connection was lost.";
// The server sends a sign of life every 10 seconds, so after this long without
// one the connection is gone, even if the browser hasn't noticed
const SILENCE_MS = 45_000;
// How long the server keeps a reply
const KEPT_MS = 60 * 60 * 1000;
const RETRY_MS = [1000, 2000, 4000, 8000, 15_000];
const START_RETRY_MS = 2000;
// How often a message is sent again when the server doesn't have it
const MAX_RESENDS = 2;
// How many times in a row the server may fail before the chat gives up
const MAX_SERVER_ERRORS = 4;
const STOP_TIMEOUT_MS = 5000;

// How the reply being written is doing, for the alert above the message box
export type SugarConnection = "ok" | "offline" | "reconnecting";
let connection: SugarConnection = "ok";
const connectionListeners = new Set<() => void>();

function setConnection(next: SugarConnection) {
  connection = next;
  for (const listener of connectionListeners) listener();
}

export const getSugarConnection = () => connection;

export function subscribeToSugarConnection(listener: () => void) {
  connectionListeners.add(listener);
  return () => {
    connectionListeners.delete(listener);
  };
}

type Reply = {
  id: string;
  // How many parts of it have arrived
  received: number;
  // Aborted by Stop. While the connection is lost, that's a TypeError.
  ended: AbortController;
  // The chat isn't waiting for it anymore
  over: boolean;
};

// Like fetch, but ends with an error when the phone goes offline or the server
// goes quiet. Browsers can otherwise wait on a dead connection for minutes.
const fetchWhileAlive: typeof fetch = async (input, init) => {
  const connected = new AbortController();
  const cut = () => connected.abort(new TypeError(LOST));
  const stop = () => connected.abort(init?.signal?.reason);
  let silence: ReturnType<typeof setTimeout> | undefined;
  const heard = () => {
    clearTimeout(silence);
    silence = setTimeout(cut, SILENCE_MS);
  };
  const close = () => {
    clearTimeout(silence);
    window.removeEventListener("offline", cut);
    init?.signal?.removeEventListener("abort", stop);
  };

  window.addEventListener("offline", cut);
  init?.signal?.addEventListener("abort", stop);
  if (init?.signal?.aborted) stop();
  try {
    // Sending photos can take longer, so a message isn't timed
    if (init?.method !== "POST") heard();
    const response = await fetch(input, { ...init, signal: connected.signal });
    // The server already has this message, but not its reply
    if (init?.method === "POST" && response.status === 204)
      throw new TypeError(LOST);
    // Chrome gives even a 204 a body, but won't let one be made with it
    if (response.status === 204 || !response.body) {
      close();
      return response;
    }

    heard();
    const reader = response.body.getReader();
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            close();
            controller.close();
          } else {
            heard();
            controller.enqueue(value);
          }
        } catch (error) {
          close();
          throw error;
        }
      },
      cancel(reason) {
        close();
        return reader.cancel(reason);
      },
    });
    return new Response(body, {
      status: response.status,
      headers: response.headers,
    });
  } catch (error) {
    close();
    throw error;
  }
};

// Waits, but no longer than until something may have changed: back online,
// back to this tab, or stopped
function pause(ms: number, reply: Reply) {
  return new Promise<void>((resolve) => {
    const waiting = new AbortController();
    const end = () => {
      clearTimeout(timer);
      waiting.abort();
      resolve();
    };
    const timer = setTimeout(end, ms);
    const { signal } = waiting;
    window.addEventListener("online", end, { signal });
    document.addEventListener("visibilitychange", end, { signal });
    reply.ended.signal.addEventListener("abort", end, { signal });
  });
}

// Sends messages, and picks a reply up again after a lost connection. The
// server goes on writing it, so nothing is asked twice. The chat only sees one
// long reply, or a TypeError if it can't be picked up.
export class SugarTransport<
  Message extends UIMessage,
> extends DefaultChatTransport<Message> {
  private reply: Reply | undefined;

  constructor(options: HttpChatTransportInitOptions<Message>) {
    super({
      ...options,
      fetch: fetchWhileAlive,
      prepareSendMessagesRequest: ({
        id,
        messages,
        trigger,
        messageId,
        body,
      }) => ({
        body: {
          ...body,
          id,
          messages: dropOldPhotos(messages),
          trigger,
          messageId,
        },
      }),
    });
  }

  async sendMessages(
    options: Parameters<DefaultChatTransport<Message>["sendMessages"]>[0],
  ) {
    // The server stops and deletes it, so never one that is still going
    const previousReplyId = this.reply?.over ? this.reply.id : undefined;
    const reply: Reply = {
      id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join(""),
      received: 0,
      ended: new AbortController(),
      over: false,
    };
    this.reply = reply;
    reply.ended.signal.addEventListener("abort", () => {
      reply.over = true;
    });
    const { abortSignal } = options;
    abortSignal?.addEventListener("abort", () =>
      reply.ended.abort(abortSignal.reason),
    );

    const send = () =>
      super.sendMessages({
        ...options,
        abortSignal: reply.ended.signal,
        body: { ...options.body, replyId: reply.id, previousReplyId },
      });

    const deadline = Date.now() + KEPT_MS;
    let resends = 0;
    try {
      while (true) {
        const wasOffline = !navigator.onLine;
        try {
          return this.follow(reply, await send());
        } catch (error) {
          this.throwUnlessLost(reply, error);
        }
        if (!wasOffline) {
          const rest = await this.pickUp(reply, { tries: 2 });
          if (rest) return this.follow(reply, rest);
          // It never arrived, so it's sent again. The server runs an ID only
          // once, in case the first one is just slow.
          if (++resends > MAX_RESENDS) throw new TypeError(LOST);
          continue;
        }
        // Written while offline, so it never left: send it once back online
        if (Date.now() > deadline) throw new TypeError(LOST);
        setConnection("offline");
        await pause(RETRY_MS.at(-1)!, reply);
        reply.ended.signal.throwIfAborted();
      }
    } catch (error) {
      reply.over = true;
      throw error;
    } finally {
      if (this.reply === reply) setConnection("ok");
    }
  }

  // Tells the server to stop writing the reply. Losing the connection doesn't
  // stop it, so it has to be told. Returns whether the server heard it.
  async stopReply() {
    if (!this.reply) return true;
    try {
      const response = await fetch(`${this.api}/replies/${this.reply.id}`, {
        method: "DELETE",
        credentials: "include",
        keepalive: true,
        signal: AbortSignal.timeout(STOP_TIMEOUT_MS),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  // Ends the wait for the connection, as a lost connection
  giveUp() {
    this.reply?.ended.abort(new TypeError(LOST));
  }

  // Browsers report a lost connection as a TypeError, or as an AbortError
  // when fetchWhileAlive ended it
  private throwUnlessLost(reply: Reply, error: unknown) {
    reply.ended.signal.throwIfAborted();
    if (
      !(error instanceof TypeError) &&
      !(error instanceof DOMException && error.name === "AbortError")
    )
      throw error;
  }

  // The parts of a reply, over as many connections as it takes
  private follow(reply: Reply, first: ReadableStream<UIMessageChunk>) {
    const parts = this.parts(reply, first);
    return new ReadableStream<UIMessageChunk>({
      async pull(controller) {
        try {
          const { done, value } = await parts.next();
          if (!done) {
            controller.enqueue(value);
            return;
          }
        } catch (error) {
          reply.over = true;
          throw error;
        }
        reply.over = true;
        controller.close();
      },
      async cancel() {
        reply.over = true;
        await parts.return();
      },
    });
  }

  private async *parts(reply: Reply, first: ReadableStream<UIMessageChunk>) {
    let stream = first;
    let ended = false;
    let pickedUp = false;

    while (true) {
      const before = reply.received;
      let cut = false;
      const reader = stream.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          reply.received++;
          if (["finish", "error", "abort"].includes(value.type)) ended = true;
          yield value;
        }
      } catch (error) {
        if (!ended) this.throwUnlessLost(reply, error);
        cut = true;
      } finally {
        void reader.cancel().catch(() => {});
      }

      if (ended) return;
      reply.ended.signal.throwIfAborted();
      // The server has nothing more: it stopped before the reply was finished
      if (pickedUp && !cut && reply.received === before)
        throw new TypeError(LOST);

      try {
        const rest = await this.pickUp(reply, { tries: 1 });
        if (!rest) throw new TypeError(LOST);
        stream = rest;
        pickedUp = true;
      } finally {
        if (this.reply === reply) setConnection("ok");
      }
    }
  }

  // Asks for the rest of a reply until the connection is back. Returns null
  // once the server has said a few times that it doesn't have the reply: the
  // message may still be on its way.
  private async pickUp(reply: Reply, { tries }: { tries: number }) {
    const deadline = Date.now() + KEPT_MS;
    let notFound = 0;
    let serverErrors = 0;

    for (let attempt = 0; Date.now() < deadline; attempt++) {
      let wait = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]!;
      try {
        const response = await fetchWhileAlive(
          `${this.api}/replies/${reply.id}?received=${reply.received}`,
          { credentials: "include", cache: "no-store", signal: reply.ended.signal },
        );
        if (response.status === 200 && response.body)
          return this.processResponseStream(
            response.body as ReadableStream<Uint8Array<ArrayBuffer>>,
          );
        if (response.status === 204) {
          if (++notFound >= tries) return null;
          wait = START_RETRY_MS;
        } else if (response.status < 500 && response.status !== 429) break;
        else if (++serverErrors >= MAX_SERVER_ERRORS) break;
      } catch (error) {
        this.throwUnlessLost(reply, error);
        serverErrors = 0;
      }
      setConnection(navigator.onLine ? "reconnecting" : "offline");
      await pause(wait, reply);
      reply.ended.signal.throwIfAborted();
    }
    throw new TypeError(LOST);
  }
}
