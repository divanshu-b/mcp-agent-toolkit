export interface TokenCostResult {
  estimatedTokens: number; chars: number; words: number;
  costs: { model: string; inputUsdPer1M: number; estimatedInputCostUsd: number }[];
  note: string;
}

/** Indicative list prices (USD per 1M input tokens). Update as vendors change pricing. */
export const MODEL_PRICES: Record<string, number> = {
  "gpt-4o-mini": 0.15,
  "gpt-4o": 2.5,
  "claude-3-5-haiku": 0.8,
  "claude-sonnet-4": 3.0,
  "gemini-2.0-flash": 0.1,
};

/**
 * Token estimate without a tokenizer dependency: ~4 chars/token for English
 * prose, adjusted up for code/JSON density (many short symbols) and CJK text.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const cjk = (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) ?? []).length;
  const symbols = (text.match(/[{}[\]();:=<>+\-*/\\|@#$%^&]/g) ?? []).length;
  const rest = text.length - cjk;
  return Math.ceil(cjk * 1.0 + rest / 4 + symbols * 0.3);
}

export function estimateTokenCost(text: string, models?: string[]): TokenCostResult {
  const tokens = estimateTokens(text);
  const chosen = (models?.length ? models : Object.keys(MODEL_PRICES)).filter((m) => m in MODEL_PRICES);
  return {
    estimatedTokens: tokens,
    chars: text.length,
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
    costs: chosen.map((model) => ({
      model,
      inputUsdPer1M: MODEL_PRICES[model],
      estimatedInputCostUsd: Number(((tokens / 1_000_000) * MODEL_PRICES[model]).toFixed(6)),
    })),
    note: "Estimate only (~4 chars/token heuristic, no vendor tokenizer). Prices are indicative list prices; verify before budgeting.",
  };
}
