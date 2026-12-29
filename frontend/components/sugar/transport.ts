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

export class SugarTransport<
  Message extends UIMessage,
> extends DefaultChatTransport<Message> {
  constructor(options: HttpChatTransportInitOptions<Message>) {
    super({
      ...options,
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

  // A reply that ends without its last piece was cut off, such as when the
  // server runs out of time. The browser sees nothing wrong, so this reports
  // it as the lost connection it is.
  protected processResponseStream(
    stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  ) {
    let ended = false;
    return super.processResponseStream(stream).pipeThrough(
      new TransformStream<UIMessageChunk, UIMessageChunk>({
        transform(chunk, controller) {
          if (["finish", "error", "abort"].includes(chunk.type)) ended = true;
          controller.enqueue(chunk);
        },
        flush(controller) {
          if (!ended)
            controller.error(new TypeError("The network connection was lost."));
        },
      }),
    );
  }
}
