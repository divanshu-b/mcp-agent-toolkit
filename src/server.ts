#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { lintPrompt } from "./tools/promptLint.js";
import { estimateTokenCost } from "./tools/tokenCost.js";
import { redactPii } from "./tools/piiRedact.js";
import { scoreAnswer } from "./tools/scoreAnswer.js";
import { validateJson } from "./tools/jsonValidate.js";
import { explainCron } from "./tools/cronExplain.js";
import { diffPrompts } from "./tools/diffPrompts.js";

const asText = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });

export function createServer(): McpServer {
  const server = new McpServer({ name: "mcp-agent-toolkit", version: "0.1.0" });

  server.registerTool("prompt_lint", {
    title: "Lint an LLM prompt",
    description: "Heuristic checks for common prompt failure modes (no output format, unbound references, conflicting constraints, injection phrases). Returns a 0-100 score and issues.",
    inputSchema: { prompt: z.string().describe("The prompt text to lint") },
  }, async ({ prompt }) => asText(lintPrompt(prompt)));

  server.registerTool("token_cost_estimate", {
    title: "Estimate tokens and input cost",
    description: "Estimate token count for text and indicative input cost across common models. Heuristic, no vendor tokenizer.",
    inputSchema: {
      text: z.string().describe("Text to measure"),
      models: z.array(z.string()).optional().describe("Model names to price; defaults to all known models"),
    },
  }, async ({ text, models }) => asText(estimateTokenCost(text, models)));

  server.registerTool("pii_redact", {
    title: "Redact PII and secrets",
    description: "Redact emails, phone numbers, card numbers, API keys, IPs and credential URLs before sending text to an LLM or logging it.",
    inputSchema: { text: z.string().describe("Text to redact") },
  }, async ({ text }) => asText(redactPii(text)));

  server.registerTool("answer_score", {
    title: "Score an agent answer deterministically",
    description: "Score an answer 0-100 from keyword F1 (55%), grounding in context (30%) and citations (15%). Pass threshold 70. No LLM call.",
    inputSchema: {
      answer: z.string(),
      expectedKeywords: z.array(z.string()).describe("Keywords a correct answer should contain"),
      context: z.string().optional().describe("Retrieved context the answer should be grounded in"),
    },
  }, async ({ answer, expectedKeywords, context }) => asText(scoreAnswer(answer, expectedKeywords, context ?? "")));

  server.registerTool("json_validate", {
    title: "Validate LLM JSON output",
    description: "Parse a JSON string (code fences stripped) and validate it against a JSON-Schema subset: type, required, properties, items, enum, minimum/maximum, minLength, pattern.",
    inputSchema: {
      json: z.string().describe("Raw JSON text, e.g. model output"),
      schema: z.record(z.string(), z.unknown()).optional().describe("JSON Schema subset to validate against"),
    },
  }, async ({ json, schema }) => asText(validateJson(json, (schema ?? {}) as never)));

  server.registerTool("cron_explain", {
    title: "Explain a cron expression",
    description: "Explain a 5-field cron expression and list the next runs in UTC (standard dom/dow OR semantics).",
    inputSchema: {
      expression: z.string().describe("e.g. '0 9 * * 1-5'"),
      count: z.number().int().min(1).max(20).optional().describe("How many upcoming runs to list (default 5)"),
    },
  }, async ({ expression, count }) => {
    try { return asText(explainCron(expression, count ?? 5)); }
    catch (e) { return { content: [{ type: "text" as const, text: `Error: ${(e as Error).message}` }], isError: true }; }
  });

  server.registerTool("diff_prompts", {
    title: "Compare two prompt versions",
    description: "Diff a before/after prompt pair: lint score delta, lint rules fixed vs introduced, and token delta. A deterministic pre-ship gate, not an eval substitute.",
    inputSchema: {
      before: z.string().describe("Current prompt version"),
      after: z.string().describe("Proposed prompt version"),
    },
  }, async ({ before, after }) => asText(diffPrompts(before, after)));

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  console.error("mcp-agent-toolkit running on stdio");
}
