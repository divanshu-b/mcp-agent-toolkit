export interface LintIssue { rule: string; severity: "warn" | "info"; message: string }
export interface PromptLintResult { score: number; issues: LintIssue[]; stats: { chars: number; words: number; lines: number } }

/** Heuristic lint for LLM prompts: catches common failure modes before you ship. */
export function lintPrompt(prompt: string): PromptLintResult {
  const issues: LintIssue[] = [];
  const words = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const add = (rule: string, severity: "warn" | "info", message: string) => issues.push({ rule, severity, message });

  if (!prompt.trim()) add("empty", "warn", "Prompt is empty.");
  if (words > 0 && words < 8) add("too-short", "warn", "Very short prompt: task, context and output format are probably underspecified.");
  if (words > 1500) add("too-long", "info", "Long prompt (>1500 words): check for stale instructions and consider splitting system vs user content.");
  if (!/\b(you are|act as|role:|system)\b/i.test(prompt)) add("no-role", "info", "No role/persona stated; adding one usually stabilises tone and scope.");
  if (!/\b(json|markdown|bullet|table|format|respond with|output)\b/i.test(prompt)) add("no-output-format", "warn", "No output format specified; downstream parsing will be brittle.");
  if (!/\b(example|e\.g\.|for instance)\b/i.test(prompt)) add("no-examples", "info", "No examples; one or two few-shot examples usually beat longer instructions.");
  if (/\b(always|never|must|exactly|only)\b/i.test(prompt) && /\b(maybe|possibly|if you like|feel free)\b/i.test(prompt))
    add("conflicting-modality", "warn", "Mixes hard constraints (always/never/must) with soft ones (maybe/feel free); pick one.");
  if (/\{\{?\w+\}?\}/.test(prompt) === false && /\b(the user|the document|the text above)\b/i.test(prompt))
    add("unbound-reference", "warn", "References 'the user/document/text above' but no {{variable}} placeholder binds that input.");
  const placeholders = prompt.match(/\{\{?(\w+)\}?\}/g) ?? [];
  if (new Set(placeholders).size !== placeholders.length) add("duplicate-placeholder", "info", "Same placeholder used more than once; confirm that is intended.");
  if (/\b(ignore (all )?(previous|prior|above)|disregard)\b/i.test(prompt)) add("injection-phrase", "warn", "Contains an instruction-override phrase; if this text is user-supplied, treat it as a prompt-injection attempt.");
  if (!/[.!?:]\s*$/.test(prompt.trim()) && prompt.trim()) add("no-terminal-punctuation", "info", "Prompt does not end with punctuation; may be truncated.");

  const score = Math.max(0, 100 - issues.reduce((s, i) => s + (i.severity === "warn" ? 15 : 5), 0));
  return { score, issues, stats: { chars: prompt.length, words, lines: prompt.split("\n").length } };
}
