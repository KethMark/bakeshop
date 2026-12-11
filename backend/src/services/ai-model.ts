import { anthropic, type AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

// The Claude model behind Sugar and the rider ID reader. One model reads
// both text and photos, so chats with a photo don't switch models. Set
// SUGAR_MODEL to try another Claude model, e.g. claude-sonnet-5-5 to spend
// less per message. Needs ANTHROPIC_API_KEY in backend/.env.
export const claudeModelId = process.env["SUGAR_MODEL"] || "claude-opus-5-5";

export const claudeModel: LanguageModel = anthropic(claudeModelId);

export const claudeOptions = {
  anthropic: {
    // Thinking is always on for this model. Medium is enough for picking
    // tools in a chat, and keeps replies quick.
    effort: "medium",
    // If Claude declines a request, the API retries it on a fallback model.
    // Haiku has no fallback.
    ...(!claudeModelId.includes("haiku") && { fallbacks: "default" as const }),
  } satisfies AnthropicLanguageModelOptions,
};
