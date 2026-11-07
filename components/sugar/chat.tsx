"use client";

import { useChat } from "@ai-sdk/react";
import {
  IconCornerDownLeft,
  IconPaperclip,
  IconPlus,
  IconArrowLeft,
} from "@tabler/icons-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { IconX } from "@tabler/icons-react";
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
import { Message, MessageContent } from "../ui/message";
import { motion, useReducedMotion } from "motion/react";
import { Bubble, BubbleContent } from "../ui/bubble";
import {
  Trace,
} from "@/components/ui/trace";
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

export function SugarChat() {
  const { messages, sendMessage, status } = useChat({
    messages: initialMessages,
    transport,
  });

  const [selectedImages, setSelectedImages] = React.useState<File[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    const imageFiles = files.filter((file) => file.type.startsWith("image/"));

    setSelectedImages((prev) => [...prev, ...imageFiles]);

    event.target.value = "";
  }

  function ImagePreview({ file }: { file: File }) {
    const [preview, setPreview] = React.useState("");

    React.useEffect(() => {
      const url = URL.createObjectURL(file);
      setPreview(url);

      return () => URL.revokeObjectURL(url);
    }, [file]);

    if (!preview) return null;

    return (
      <Image
        src={preview}
        alt={file.name}
        fill
        unoptimized
        className="object-cover"
      />
    );
  }

  function removeImage(index: number) {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  }

  const nextMessage = chat.next(messages);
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

    const dataTransfer = new DataTransfer();

    selectedImages.forEach((file) => {
      dataTransfer.items.add(file);
    });

    if (draft === null && nextMessage && selectedImages.length === 0) {
      void sendMessage(nextMessage);
    } else {
      void sendMessage({
        text: text.trim(),
        files: dataTransfer.files,
      });
    }

    setDraft(null);
    setSelectedImages([]);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <MessageScrollerProvider>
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
                    {messages.map((message) => {
                      if (message.role === "user") {
                        return (
                          <MotionMessageScrollerItem
                            key={message.id}
                            messageId={message.id}
                            scrollAnchor
                            initial={shouldReduceMotion ? false : "initial"}
                            animate="animate"
                          >
                            <Message align="end">
                              <MessageContent className="flex flex-col items-end gap-2">
                                {message.parts.some(
                                  (part) =>
                                    part.type === "file" &&
                                    part.mediaType?.startsWith("image/"),
                                ) && (
                                  <div className="flex flex-wrap justify-end gap-2">
                                    {message.parts.map((part, index) => {
                                      if (
                                        part.type === "file" &&
                                        part.mediaType?.startsWith("image/")
                                      ) {
                                        return (
                                          <div
                                            key={index}
                                            className="relative aspect-video w-64 overflow-hidden rounded-xl border bg-muted"
                                          >
                                            <Image
                                              src={part.url}
                                              alt={
                                                part.filename ??
                                                "Uploaded image"
                                              }
                                              fill
                                              unoptimized
                                              className="object-cover"
                                            />
                                          </div>
                                        );
                                      }
                                      return null;
                                    })}
                                  </div>
                                )}
                                {message.parts.some(
                                  (part) =>
                                    part.type === "text" && part.text.trim(),
                                ) && (
                                  <Bubble
                                    align="end"
                                    variant="muted"
                                    className="rounded-xl"
                                  >
                                    <BubbleContent>
                                      {message.parts.map((part, index) =>
                                        part.type === "text" ? (
                                          <span key={index}>{part.text}</span>
                                        ) : null,
                                      )}
                                    </BubbleContent>
                                  </Bubble>
                                )}
                              </MessageContent>
                            </Message>
                          </MotionMessageScrollerItem>
                        );
                      }

                      const streaming = isBusy && message === messages.at(-1);
                      const steps = message.parts.filter(
                        (part) =>
                          part.type === "reasoning" ||
                          part.type === "tool-runCommand",
                      );
                      const reply = getMessageText(message);

                      return (
                        <MessageScrollerItem
                          key={message.id}
                          messageId={message.id}
                        >
                          <Message>
                            <MessageContent className="gap-3">
                              {steps.length > 0 && (
                                <Trace>
                                  {steps.map((part, index) => (
                                    <StepRow
                                      key={index}
                                      part={part}
                                      streaming={streaming}
                                    />
                                  ))}
                                </Trace>
                              )}
                              {reply && <Markdown>{reply}</Markdown>}
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      );
                    })}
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
                      {selectedImages.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          className="group relative size-20 shrink-0 overflow-hidden rounded-md border bg-muted"
                        >
                          <ImagePreview file={file} />
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="secondary"
                            onClick={() => removeImage(index)}
                            className="absolute right-1 top-1 size-5 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label={`Remove ${file.name}`}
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
          </div>
        </div>
      </div>
    </MessageScrollerProvider>
  );
}