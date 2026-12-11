# Section 5.2 — Multi-Model Closed-Loop Authoring & Ablation (`experiments/authoring/`)

This directory contains the reproducible evaluation harness, prompt templates, raw per-turn `.mdo` artifacts, diagnostic logs, and zero-API offline verification script backing **Subsection 5.2** (`sections/05_2_authoring.tex`).

## Evaluated Model Roster (`--preset=agy-5`, uniform Medium reasoning effort)

| Model ID | Family | Capability Tier | Provider Backend |
|---|---|---|---|
| `gemini-4-carbon-medium` | Gemini 4 | Frontier | `agy` CLI |
| `gemini-4-neon-medium` | Gemini 4 | Mid | `agy` CLI |
| `gemini-4-hydrogen-medium` | Gemini 4 | Light | `agy` CLI |
| `claude-opus-5-5-medium` | Claude 5.5 | Frontier | `agy` CLI |
| `claude-sonnet-5-5-medium` | Claude 5.5 | Mid | `agy` CLI |

## Directory Contents

- `prompts/` — Pinned system and turn templates:
  - `minimal_system.md` (Condition 1: minimal `.mdo` syntax overview without `SKILL.md` anti-patterns or verified template)
  - `skill_system.md` (Conditions 2 & 3: full `SKILL.md` authoring contract)
  - `repair_user.md` (Condition 3: automated `mdo-cli.mjs validate --strict` repair prompt)
  - `round2_comment_user.md` (Round-2 human--AI review comment + lock preservation prompt)
- `classifier.mjs` — Deterministic Tier 1--6 error classifier aligned with `tab:error_taxonomy` (`sections/04_mdo_format.tex`).
- `run.mjs` — Multi-provider live experiment runner (zero npm dependencies; Node.js 24; supports `agy` subscription CLI as well as `gemini`, `openai`, `anthropic`, and `openrouter` REST APIs via environment variables or gitignored `.env`).
- `analyze.mjs` — Zero-API offline verifier that re-validates every committed `.mdo` artifact in `artifacts/` with `mdo-cli.mjs validate --strict`, verifies Round-2 lock preservation and comment resolution directly from disk, and regenerates `summary.json`.
- `artifacts/<model_slug>/<task_id>/` — Raw `.mdo` outputs for every turn (`minimal_t0.mdo`, `skill_t0.mdo`..`skill_t5.mdo`, `round2_input.mdo`, `round2_t0.mdo`..).
- `results.jsonl` & `run_meta.json` — Per-turn token usage, latency, exit codes, diagnostics, and pinned `mdo-cli.mjs` SHA-256 metadata.
- `summary.json` — Deterministically regenerated metrics matching `sections/05_2_authoring.tex` and `figures/fig_eval_authoring.tex`.

## Instant Offline Verification (Zero API Calls)

Re-validate all committed artifacts locally against `mdo-cli.mjs validate --strict` and regenerate `summary.json`:

```bash
node experiments/authoring/analyze.mjs --strict-check
```

## Full Live Re-Execution

### Option A: Antigravity Subscription (`agy` CLI, zero API keys)

```bash
node experiments/authoring/run.mjs --preset=agy-5 --max-repair-turns=5 --concurrency=4 --resume
node experiments/authoring/analyze.mjs --strict-check
```

### Option B: Direct Provider REST APIs (`.env` or environment variables)

Configure `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `OPENROUTER_API_KEY` in a gitignored `.env` at the repository root, then run:

```bash
node experiments/authoring/run.mjs --models=<provider:model_id:tier,...> --temperature=0 --max-repair-turns=5 --resume
node experiments/authoring/analyze.mjs --strict-check
```
