export interface PiiResult { redacted: string; findings: { type: string; count: number }[] }

const PATTERNS: { type: string; re: RegExp; replacement: string }[] = [
  { type: "email", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, replacement: "[EMAIL]" },
  { type: "credit_card", re: /\b(?:\d[ -]?){13,16}\b/g, replacement: "[CARD]" },
  { type: "phone", re: /(?:\+\d{1,3}[ -])?\d{4,5}[ -]\d{4,5}\b|\b\d{10}\b|\(\d{3}\)[ -]?\d{3}[ -]\d{4}/g, replacement: "[PHONE]" },
  { type: "api_key", re: /\b(?:sk|pk|api|key|token)[-_][A-Za-z0-9-_]{16,}\b/gi, replacement: "[API_KEY]" },
  { type: "ipv4", re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, replacement: "[IP]" },
  { type: "url_with_credentials", re: /https?:\/\/[^\s/:@]+:[^\s/@]+@[^\s]+/g, replacement: "[URL_WITH_CREDENTIALS]" },
];

/** Redact common PII/secrets from text before sending it to an LLM or logging it. */
export function redactPii(text: string): PiiResult {
  let redacted = text;
  const findings: { type: string; count: number }[] = [];
  // Order matters: credential URLs and API keys before generic phone/card patterns.
  const ordered = [...PATTERNS].sort((a, b) =>
    ["url_with_credentials", "api_key", "email", "credit_card", "ipv4", "phone"].indexOf(a.type) -
    ["url_with_credentials", "api_key", "email", "credit_card", "ipv4", "phone"].indexOf(b.type));
  for (const { type, re, replacement } of ordered) {
    const matches = redacted.match(re);
    if (matches?.length) {
      findings.push({ type, count: matches.length });
      redacted = redacted.replace(re, replacement);
    }
  }
  return { redacted, findings };
}
