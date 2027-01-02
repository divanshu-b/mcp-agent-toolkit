# MCP Agent Toolkit

A [Model Context Protocol](https://modelcontextprotocol.io) server with seven practical tools for building and evaluating LLM agents — the checks I kept re-implementing in agent projects, packaged so any MCP client (Claude, Cursor, your own agent) can call them.

![Demo snapshot](docs/demo-snapshot.svg)

## Tools

| Tool | What it does |
|---|---|
| `prompt_lint` | Heuristic prompt checks: missing output format, unbound `{{variables}}`, conflicting hard/soft constraints, injection phrases, no examples. Returns a 0–100 score + issues. |
| `token_cost_estimate` | Token estimate (~4 chars/token heuristic, CJK/code adjusted) and indicative input cost across common models. No vendor tokenizer dependency. |
| `pii_redact` | Redacts emails, phones, card numbers, API keys, IPs and credential URLs before text reaches an LLM or a log file. |
| `answer_score` | Deterministic answer scoring: keyword F1 55% + grounding in context 30% + citations 15%, pass ≥ 70. Same recipe as [AgentEval Studio](https://github.com/divanshu-b/agent-eval-studio); no LLM call, so it runs in CI. |
| `json_validate` | Parses raw LLM JSON output (code fences stripped) and validates against a JSON-Schema subset (`type`, `required`, `properties`, `items`, `enum`, `minimum/maximum`, `minLength`, `pattern`). |
| `cron_explain` | Explains a 5-field cron expression and lists next runs in UTC, with standard day-of-month/day-of-week OR semantics. |
| `diff_prompts` | Compares two prompt versions before shipping: lint score delta, rules fixed vs introduced, token delta, and an improved/regressed/mixed verdict. |

Every tool is a pure function in `src/tools/` with unit tests; `src/server.ts` is a thin registration layer over the official `@modelcontextprotocol/sdk` (stdio transport).

## Run it

```bash
npm install
npm run build
npm start          # MCP server on stdio
npm run demo       # demo client: lists tools and calls each one
npm test           # 12 unit tests
```

### Use from an MCP client

Claude Desktop / Cursor-style config:

```json
{
  "mcpServers": {
    "agent-toolkit": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-agent-toolkit/dist/server.js"]
    }
  }
}
```

Then ask the model to lint a prompt, redact a log line, or score an answer — it will call the tools.

## Architecture

```
MCP client (Claude / Cursor / agent)
        │  JSON-RPC over stdio (official MCP SDK)
        ▼
src/server.ts ── registers 7 tools with Zod input schemas
        │
        ▼
src/tools/*.ts ── pure, tested functions (no I/O, no network, no API keys)
src/cli.ts ───── demo MCP client that spawns the server and exercises every tool
```

Design choices, honestly:

- **No network, no keys.** Every tool is deterministic and local, so results are reproducible and safe to run on production text.
- **Heuristics, labelled as such.** Token counts are estimates, prompt lint is rule-based, and answer scoring is a cheap deterministic gate to pair with an LLM judge — each response says so.
- **stdio only for now.** Streamable HTTP transport is on the roadmap.

## Roadmap

- [ ] Streamable HTTP transport + Docker image
- [ ] Real tokenizer option (tiktoken) behind a flag
- [ ] Publish to npm

## License

MIT
