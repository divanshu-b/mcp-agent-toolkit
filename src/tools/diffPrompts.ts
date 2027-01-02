import { lintPrompt } from "./promptLint.js";
import { estimateTokens } from "./tokenCost.js";

export interface PromptDiffResult {
  verdict: "improved" | "regressed" | "mixed" | "unchanged";
  score: { before: number; after: number; delta: number };
  tokens: { before: number; after: number; delta: number; deltaPct: number };
  issuesFixed: string[];
  issuesIntroduced: string[];
  summary: string;
}

/**
 * Compare two prompt versions before shipping the new one: lint score,
 * which lint rules were fixed vs introduced, and the token-cost delta.
 * Deterministic and local, like every tool here — a cheap CI gate to pair
 * with a real eval set, not a substitute for one.
 */
export function diffPrompts(before: string, after: string): PromptDiffResult {
  const a = lintPrompt(before);
  const b = lintPrompt(after);
  const rulesA = new Set(a.issues.map((i) => i.rule));
  const rulesB = new Set(b.issues.map((i) => i.rule));
  const issuesFixed = [...rulesA].filter((r) => !rulesB.has(r)).sort();
  const issuesIntroduced = [...rulesB].filter((r) => !rulesA.has(r)).sort();
  const tokensBefore = estimateTokens(before);
  const tokensAfter = estimateTokens(after);
  const scoreDelta = b.score - a.score;
  const verdict =
    scoreDelta === 0 && !issuesFixed.length && !issuesIntroduced.length
      ? "unchanged"
      : scoreDelta > 0 && !issuesIntroduced.length
        ? "improved"
        : scoreDelta < 0 && !issuesFixed.length
          ? "regressed"
          : "mixed";
  return {
    verdict,
    score: { before: a.score, after: b.score, delta: scoreDelta },
    tokens: {
      before: tokensBefore,
      after: tokensAfter,
      delta: tokensAfter - tokensBefore,
      deltaPct: tokensBefore ? Number((((tokensAfter - tokensBefore) / tokensBefore) * 100).toFixed(1)) : 0,
    },
    issuesFixed,
    issuesIntroduced,
    summary:
      `Lint ${a.score} -> ${b.score} (${scoreDelta >= 0 ? "+" : ""}${scoreDelta}); ` +
      `tokens ${tokensBefore} -> ${tokensAfter}; ` +
      (issuesFixed.length ? `fixed: ${issuesFixed.join(", ")}. ` : "") +
      (issuesIntroduced.length ? `introduced: ${issuesIntroduced.join(", ")}.` : "no new lint issues."),
  };
}
