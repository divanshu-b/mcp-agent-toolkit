export interface ScoreResult {
  score: number; passed: boolean;
  keywordF1: number; grounding: number; citationScore: number;
  missingKeywords: string[]; note: string;
}

const STOP = new Set("the a an and or of to in is are was were for on with as by at from that this it be".split(" "));
const stem = (w: string) => w.replace(/s$/, "");
const tokens = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem));

/**
 * Deterministic answer scoring (same recipe as AgentEval Studio):
 * keyword F1 55% + grounding in provided context 30% + citations 15%.
 * No LLM call, so it is cheap and reproducible in CI.
 */
export function scoreAnswer(answer: string, expectedKeywords: string[], context = ""): ScoreResult {
  const answerTokens = tokens(answer);
  const expected = expectedKeywords.map((k) => k.toLowerCase());
  const hit = expected.filter((k) => answer.toLowerCase().includes(k));
  const missingKeywords = expected.filter((k) => !answer.toLowerCase().includes(k));
  const recall = expected.length ? hit.length / expected.length : 1;
  const expectedTokens = tokens(expectedKeywords.join(" "));
  const precision = answerTokens.size ? [...answerTokens].filter((t) => expectedTokens.has(t)).length / answerTokens.size : 0;
  const keywordF1 = recall + precision ? (2 * recall * precision) / (recall + precision) : recall;

  let grounding = 1;
  if (context.trim()) {
    const ctx = tokens(context);
    const content = [...answerTokens];
    grounding = content.length ? content.filter((t) => ctx.has(t)).length / content.length : 0;
  }
  const citationScore = /\[\d+\]|\(source:|https?:\/\//i.test(answer) ? 1 : context.trim() ? 0 : 0.5;
  const score = Math.round((keywordF1 * 0.55 + grounding * 0.3 + citationScore * 0.15) * 100);
  return {
    score, passed: score >= 70,
    keywordF1: Number(keywordF1.toFixed(3)), grounding: Number(grounding.toFixed(3)), citationScore,
    missingKeywords,
    note: "Deterministic heuristic score (keyword F1 55%, grounding 30%, citations 15%); pair with an LLM judge for semantic quality.",
  };
}
