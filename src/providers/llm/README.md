# src/providers/llm

"Brain" providers. Each file sends the user's sentence and the enabled skills (as tools) to one
provider with `fetch` and reads back at most one tool call. They never return commands to execute:
the answer is untrusted and goes through the skill engine.

| File           | Provider               | API                                | Model                   |
| -------------- | ---------------------- | ---------------------------------- | ----------------------- |
| `openai.ts`    | OpenAI                 | Responses API, `store: false`      | `gpt-6-luna`            |
| `anthropic.ts` | Anthropic              | Messages API, effort low           | `claude-opus-5-5`       |
| `gemini.ts`    | Google Gemini          | `generateContent`, key in a header | `gemini-3.5-flash-lite` |
| `ollama.ts`    | Ollama (this computer) | `/api/chat` on 127.0.0.1:11434     | `qwen3:4b`              |

`http.ts` posts JSON and reports failures as a kind only (`auth`, `busy`, `missing-model`,
`unreachable`, `failed`); response bodies and headers are never logged, since some providers echo
part of the key.
