"use client";

import { useChat } from "@ai-sdk/react";
import {
  IconCornerDownLeft,
  IconPaperclip,
  IconPlus,
  IconArrowLeft,
  IconDownload,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { getMessageText } from "@/lib/ai";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
} from "@/components/ui/dialog";
import { Message, MessageContent } from "../ui/message";
import { motion, useReducedMotion } from "motion/react";
import { Bubble, BubbleContent } from "../ui/bubble";
import { Trace } from "@/components/ui/trace";
import { Markdown } from "./markdown";
import React from "react";
import type { UIDataTypes, UIMessage } from "ai";
import { Input } from "../ui/input";
import Link from "next/link";
import { StepRow } from "./step-row";
import { chat } from "@/lib/bakeshop-chat";

export type ChatMessage = UIMessage<
  unknown,
  UIDataTypes,
  {
    runCommand: {
      input: { command: string };
      output: { stdout: string };
    };
  }
>;

const initialMessages = chat.get(0);
const transport = chat.transport({ delayMs: 20 });
const MotionMessageScrollerItem = motion.create(MessageScrollerItem);

type PreviewImage = { url: string; filename: string };
type SelectedImage = PreviewImage & { file: File };

const ChatMessageRow = React.memo(function ChatMessageRow({
  message,
  streaming,
  shouldReduceMotion,
  openPreview,
}: {
  message: ChatMessage;
  streaming: boolean;
  shouldReduceMotion: boolean | null;
  openPreview: (image: PreviewImage) => void;
}) {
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
      </MotionMessageScrollerItem>
    );
  }

  const steps = message.parts.filter(
    (part) => part.type === "reasoning" || part.type === "tool-runCommand",
  );
  const reply = getMessageText(message);

  return (
    <MessageScrollerItem messageId={message.id}>
      <Message>
        <MessageContent className="gap-3">
          {steps.length > 0 && (
            <Trace>
              {steps.map((part, index) => (
                <StepRow key={index} part={part} streaming={streaming} />
              ))}
            </Trace>
          )}
          {reply && <Markdown>{reply}</Markdown>}
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
});

export function SugarChat() {
  const { messages, sendMessage, status } = useChat<ChatMessage>({
    messages: initialMessages,
    transport,
  });

  const [selectedImages, setSelectedImages] = React.useState<SelectedImage[]>(
    [],
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [previewImage, setPreviewImage] = React.useState<PreviewImage | null>(
    null,
  );
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const objectUrls = React.useRef(new Set<string>());

  // Retain a removed/sent attachment while its preview is still closing.
  React.useEffect(() => {
    const activeUrls = new Set(selectedImages.map((image) => image.url));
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
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  const openPreview = React.useCallback((image: PreviewImage) => {
    setPreviewImage(image);
    setIsPreviewOpen(true);
  }, []);

  function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const images = Array.from(event.currentTarget.files ?? [])
      .filter((file) => file.type.startsWith("image/"))
      .map((file) => {
        const url = URL.createObjectURL(file);
        objectUrls.current.add(url);
        return { file, url, filename: file.name };
      });

    if (images.length)
      setSelectedImages((previous) => [...previous, ...images]);
    event.currentTarget.value = "";
  }

  function removeImage(url: string) {
    setSelectedImages((previous) =>
      previous.filter((image) => image.url !== url),
    );
  }

  const nextMessage = React.useMemo(() => chat.next(messages), [messages]);
  const formRef = React.useRef<HTMLFormElement>(null);
  const isBusy = status === "submitted" || status === "streaming";
  const [draft, setDraft] = React.useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const text = draft ?? (nextMessage ? getMessageText(nextMessage) : "");
  const canSend =
    (text.trim().length > 0 || selectedImages.length > 0) && !isBusy;
  const isEmpty = messages.length === 0;
  const noMessage = isEmpty ? "How can I help you today?" : "Reply";

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSend) return;

    if (draft === null && nextMessage && selectedImages.length === 0) {
      void sendMessage(nextMessage);
    } else {
      const dataTransfer = new DataTransfer();
      selectedImages.forEach(({ file }) => dataTransfer.items.add(file));

      void sendMessage({
        text: text.trim(),
        files: dataTransfer.files,
      });
    }

    setDraft(null);
    setSelectedImages([]);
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
      <div className="relative flex w-full h-dvh flex-col  [[data-slot=preview]:has(&)]:bg-background [[data-slot=preview]:has(&)>div]:p-0!">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/admin" />}
          className="absolute left-4 top-4 z-10 rounded-md py-4 px-2"
        >
          <IconArrowLeft className="size-4" stroke={1.5} />
          Back
        </Button>
        <div
          className={`flex min-h-0 w-full flex-1 flex-col gap-4 ${
            isEmpty ? "justify-center" : ""
          }`}
        >
          {!isEmpty && (
            <div className="min-h-0 flex-1 pt-4">
              <MessageScroller>
                <MessageScrollerViewport>
                  <MessageScrollerContent
                    aria-busy={isBusy}
                    className="mx-auto w-full max-w-175 gap-6 px-8 py-0"
                  >
                    {messages.map((message, index) => (
                      <ChatMessageRow
                        key={message.id}
                        message={message}
                        streaming={isBusy && index === messages.length - 1}
                        shouldReduceMotion={shouldReduceMotion}
                        openPreview={openPreview}
                      />
                    ))}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </div>
          )}

          <div className="mx-auto w-full max-w-175 p-1 px-4 pt-0">
            <form ref={formRef} onSubmit={onSubmit} className="w-full">
              <Input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleImageSelect}
              />

              <InputGroup className="bg-background shadow-xs border-border border has-[[data-slot=input-group-control]:focus-visible]:ring-0">
                {selectedImages.length > 0 && (
                  <InputGroupAddon align="block-start" className="w-full">
                    <div className="flex w-full flex-wrap gap-2 px-2 pt-2">
                      {selectedImages.map((image) => (
                        <div
                          key={image.url}
                          className="group relative size-20 shrink-0 overflow-hidden rounded-md border bg-muted"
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
                              sizes="80px"
                              className="object-cover"
                            />
                          </Button>

                          <Button
                            type="button"
                            size="icon-xs"
                            variant="secondary"
                            onClick={() => removeImage(image.url)}
                            className="absolute right-1 top-1 size-5 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label={`Remove ${image.filename}`}
                          >
                            <IconX className="size-3" stroke={1.5} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </InputGroupAddon>
                )}
                <InputGroupTextarea
                  value={text}
                  onChange={(event) => {
                    setDraft(
                      typeof event === "string"
                        ? event
                        : event.currentTarget.value,
                    );
                  }}
                  placeholder={noMessage}
                  aria-label="Message"
                  className={`px-5 py-4 ${isEmpty ? "min-h-24" : "min-h-2"} ${
                    selectedImages.length > 0 ? "pr-16" : ""
                  }`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      formRef.current?.requestSubmit();
                    }
                  }}
                />
                <InputGroupAddon
                  align="inline-end"
                  className={
                    selectedImages.length > 0
                      ? "absolute bottom-3 right-3 pr-0"
                      : "self-center pr-3"
                  }
                >
                  <InputGroupButton
                    type="submit"
                    size="icon-sm"
                    disabled={!canSend}
                  >
                    <IconCornerDownLeft className="size-5" stroke={1.5} />
                    <span className="sr-only">Send</span>
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>

              <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <InputGroupButton
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Add context"
                        />
                      }
                    >
                      <IconPlus className="size-5" stroke={1.5} />
                    </DropdownMenuTrigger>

                    <DropdownMenuContent
                      side="top"
                      align="start"
                      className="w-36 rounded-md"
                    >
                      <DropdownMenuItem
                        className="rounded-md"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <IconPaperclip stroke={1.5} />
                        Add Photos
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <p className="order-last w-full text-center text-xs text-muted-foreground sm:order-0 sm:w-auto sm:flex-1">
                  Sugar is AI and can make mistakes.
                </p>

                <div className="hidden w-24 sm:block" />
              </div>
            </form>
            <Dialog
              open={isPreviewOpen}
              onOpenChange={setIsPreviewOpen}
              onOpenChangeComplete={(open) => {
                if (!open) setPreviewImage(null);
              }}
            >
              <DialogContent className="w-[calc(100vw-3rem)] max-h-[calc(100dvh-1rem)] max-w-5xl gap-3 overflow-y-auto border-none bg-background/95 p-3 shadow-xl sm:gap-6 sm:p-4 [&_button]:cursor-pointer">
                <DialogDescription className="sr-only">
                  Preview and download your attached image.
                </DialogDescription>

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
                  {previewImage?.filename ?? "Image Preview"}
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </MessageScrollerProvider>
  );
}
