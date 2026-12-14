import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/config/env";

export type Role = "writer" | "judge";
export interface CallResult { text: string; stopReason: string | null }
export type ModelFn = (role: Role, system: string, user: string, maxTokens: number) => Promise<CallResult>;

let client: Anthropic | null = null;

/** Token use of recent calls (the last 200), for measuring what a guide costs. */
export const usageLog: { role: Role; model: string; usage: Record<string, unknown> }[] = [];

/**
 * One Messages API call. Two differences from the brief, both forced by the current API:
 * - Temperature 0.9 is not sent: the API now rejects sampling settings. Variety comes from the seeded picks and the similarity check.
 * - Current Sonnet thinks by default and that counts against max_tokens, so it is turned off ("between_tools") to leave
 *   the 1400 tokens for the guide. WRITER_THINKING turns it on for the writer, with extra room on top of the 1400.
 */
export const callModel: ModelFn = async (role, system, user, maxTokens) => {
  client ??= new Anthropic({ timeout: 120_000 }); // reads ANTHROPIC_API_KEY, retries twice by default
  const model = role === "writer" ? env.writerModel : env.model;
  const wantsThinking = role === "writer" && env.writerThinking !== "off";
  const canTurnOff = model.startsWith("claude-sonnet-5-5");
  const params: Record<string, unknown> = {
    model,
    max_tokens: maxTokens + (wantsThinking || !canTurnOff ? 12_000 : 0),
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", // if a safety filter wrongly declines, the API retries on another model
  };
  if (wantsThinking) { params.thinking = { type: "adaptive" }; params.output_config = { effort: env.writerThinking }; }
  else if (canTurnOff) params.thinking = { type: "between_tools" };

  const res = await client.beta.messages.create(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming).catch((e: Error) => {
    if (/authentication method|api.?key/i.test(e.message)) throw new Error("No working Claude API key. Set ANTHROPIC_API_KEY on the server, then restart it.");
    throw e;
  });
  usageLog.push({ role, model: String(res.model ?? model), usage: (res.usage ?? {}) as unknown as Record<string, unknown> });
  if (usageLog.length > 200) usageLog.shift();
  if (res.stop_reason === "refusal") throw new Error("The model declined this request");
  return { text: res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""), stopReason: res.stop_reason };
};
