#!/usr/bin/env node
/** Demo client: spawns the MCP server over stdio, lists tools, calls each once. */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "npx",
  args: ["tsx", new URL("./server.ts", import.meta.url).pathname],
});
const client = new Client({ name: "mcp-agent-toolkit-demo", version: "0.1.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log(`Connected. ${tools.length} tools:`);
for (const t of tools) console.log(`  - ${t.name}: ${t.description}`);

const demos: [string, Record<string, unknown>][] = [
  ["prompt_lint", { prompt: "Summarize the document for the user" }],
  ["token_cost_estimate", { text: "The quick brown fox jumps over the lazy dog. ".repeat(20) }],
  ["pii_redact", { text: "Mail divanshu@example.com or call +91 98765 43210, key sk-1234567890abcdefghij" }],
  ["answer_score", { answer: "Refunds are issued within 5 days [1].", expectedKeywords: ["refund", "5 days"], context: "Refunds are issued within 5 days of approval." }],
  ["json_validate", { json: "```json\n{\"score\": 9}\n```", schema: { type: "object", required: ["score"], properties: { score: { type: "number", minimum: 0, maximum: 10 } } } }],
  ["cron_explain", { expression: "0 9 * * 1-5", count: 3 }],
  ["diff_prompts", { before: "Summarize the document for the user", after: "You are a summariser. Summarize {{document}} in JSON format. Example: {\"summary\": \"...\"}." }],
];
for (const [name, args] of demos) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { type: string; text?: string }[]).find((c) => c.type === "text")?.text;
  console.log(`\n== ${name} ==\n${text}`);
}
await client.close();
