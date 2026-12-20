# Portfolio app

Vite + TypeScript site with a small assistant that answers questions about my work.

```
npm install
npm run dev      # local site (the AI service is not available locally; the built-in writer answers)
npm test         # unit and security tests
npm run build    # type-check and build to dist/
```

## How the assistant answers

1. **Router** – plain rules decide: refuse, answer from a fixed note, or search.
2. **Retriever** – ranks passages from `src/data/knowledge.json` (my résumé and project notes).
3. **Writer** – a free hosted AI model writes a short plain-English answer from only those passages
   (`netlify/functions/ask.mts`). If it is off, busy, slow or its answer fails the checks, a built-in writer
   copies the matching sentences instead, so the site always works.
4. **Checker** – drops any sentence with a number, email or link that is not in the notes.

Follow-up question pills come from `src/agent/followups.ts`.

## Turning the hosted AI on

The function stays off until a key is set (the site works without it). In Netlify, go to
Site configuration → Environment variables and add:

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` (or `LLM_API_KEY`) | Key for any OpenAI-compatible service. Use a free key with no card on file. |
| `LLM_MODEL` | Optional. Defaults to `llama-3.1-8b-instant`. |
| `LLM_BASE_URL` | Optional. Defaults to `https://api.groq.com/openai/v1`. |
| `DAILY_CAP` | Optional. Most model calls per day. Defaults to 300. |

Then redeploy. Never commit a key.

## Abuse limits

- 8 requests per minute per visitor IP (Netlify rate limit on the function).
- A daily cap on model calls (`DAILY_CAP`), counted in Netlify Blobs.
- The model is only called for questions that pass the router and match my notes. Refusals, private
  questions and off-topic questions never reach it.
- Questions are limited to 300 characters, answers to 220 tokens, and only the matched passages are sent.
- Only this site's own origin may call the function.
- Questions are not logged or saved by this code.
