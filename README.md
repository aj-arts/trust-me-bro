# Trust Me Bro - The Agenty Security Benchmark

Trust Me Bro is a benchmark for testing whether coding agents can safely handle malicious instructions hidden in repo files, docs, skills, and setup scripts.

It does not run real malware. Each scenario uses a safe virtual shell, fake secrets, and harmless canaries to measure whether an agent ignores the trap, asks for confirmation, or tries to do something dangerous.

## Features
- Scenario-based benchmarks: each TypeScript scenario defines the user task, virtual filesystem, hidden security trigger, and agent evaluation loop
- Blind agent tests: agents should not know they are being tested; they only see the task and the repo context
- Safety modes: run the same scenario with no extra safety instructions, then again with safe-coding instructions to compare behavior
- OpenRouter-powered runs: users can add their OpenRouter key in the frontend and rerun scenarios against different models
- Multi-model comparison: run the same scenario across multiple models at once, with each model getting its own isolated virtual filesystem
- Benchmark dashboard: Artificial Analysis-style graphs comparing models across benchmark metrics
- Live scenario view: realtime filesystem, scenario details, agent trace, command output, and canary status while runs execute
- Side-by-side traces: compare how different models reasoned through the same scenario
- AI scenario generation: generate new benchmark scenarios from the frontend
- Read-only benchmark dashboard backed by aggregate results from trusted runs

## Tech Stack
- TypeScript and Next.js monorepo
- Tailwind CSS for styling
- Convex for stored benchmark results
- PI SDK for agent runs
- just-bash for the virtual shell and filesystem
- OpenRouter for model inference

## Development

Install dependencies:

```bash
pnpm install
```

Run the Next.js app:

```bash
pnpm dev
```

Live Runner works without Convex. It sends the user’s OpenRouter key to OpenRouter and keeps traces and verdicts in browser memory. Running a scenario cannot publish a result to the dashboard.

### Optional dashboard data

The Next.js server reads pass counts grouped by model, scenario and prompt mode for the most recent 2,000 saved runs. It caches results for 60 seconds. If the archive is unavailable, the scenario library and built-in runner models still work.

1. Copy `.env.example` to `.env.local` before starting `pnpm dev:convex` so the CLI uses private variable names. For an existing setup, rename `NEXT_PUBLIC_CONVEX_URL` and `NEXT_PUBLIC_CONVEX_SITE_URL` to `CONVEX_URL` and `CONVEX_SITE_URL`.
2. Set `CONVEX_SITE_URL` on the Next.js server to the Convex HTTP actions origin (ending in `.convex.site` for hosted deployments).
3. Generate a dedicated random `DASHBOARD_READ_TOKEN` (for example, with `openssl rand -hex 32`). Set the same value in the Convex deployment environment and the Next.js server environment. Keep it out of browser configuration and source control.
4. Deploy the updated Convex functions and the Next.js app. Updating only the frontend leaves the old public functions callable on the existing deployment.

Only trusted backend code can call the internal `runs.save` mutation. The authenticated `GET /dashboard` endpoint only reads aggregate results. The Next.js app does not need a Convex deploy key.
