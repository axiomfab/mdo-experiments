# Section 5.3 — Open-Ended Generalization & Cardinality Steering (`experiments/steering/`)

This directory contains the reproducible evaluation harness, pinned prompts, raw per-turn `.mdo` artifacts, diagnostic logs, and zero-API offline verification scripts backing **Subsection 5.3** (`sections/05_3_steering.tex`), **Figure 10** (`figures/fig_eval_steering.tex`), and **Appendix B** (`figures/fig_eval_steering_bars.tex`).

## Experimental Protocol (`4 × 16 = 64` Runs)

- **Model:** Gemini 4 Neon (`gemini-4-neon-medium`) via `agy` CLI (`--agent mdo_bench`, isolated zero-tool session) with the full authoring guide (`prompts/skill_system.md`) and `mdo-cli.mjs validate --strict` ($r \le 2$ repair turns).
- **Tasks:** All 16 raw benchmark tasks (`T01`–`T16` in `benchmarks/tasks.json`, no pre-built data sheets) across four public corpora: PURE (`T01`–`T04`), ClaferMoo (`T05`–`T08`), NATURAL PLAN / TravelPlanner (`T09`–`T12`), and WildBench (`T13`–`T16`).
- **Conditions:**
  1. `unsteered` — raw task prompt + authoring guide (no target size).
  2. `target_25` — + 1-sentence target of `~25` feasible configurations.
  3. `target_500` — + 1-sentence target of `~500` feasible configurations.
  4. `target_10000` — + 1-sentence target of `~10,000` feasible configurations.

## Directory Contents

- `prompts/skill_system.md` & `prompts/repair_user.md` — Pinned system and validator-repair templates.
- `run.mjs` — Deterministic CLI runner reading `benchmarks/tasks.json`, executing `mdo-cli.mjs validate --strict` and `stats --json --max-count=500000`, and recording per-turn metrics in `results.jsonl`.
- `analyze.mjs` — Zero-API offline verifier re-validating all 70 committed `.mdo` artifacts (`64` initial + `6` repair turns) from disk and regenerating `summary.json`.
- `export_pgfplots.mjs` — Generates all monochrome `figures/data/steering_*.txt` files for Figure 10 and Appendix B.
- `artifacts/agy_gemini-4-neon-medium/<T01..T16>/` — All 70 raw `.mdo` drafts (`<condition>_t0.mdo` and any `_t1.mdo` repair turns).
- `results.jsonl`, `run_meta.json`, & `summary.json` — Raw per-turn logs, pinned `mdo-cli.mjs` SHA-256 fingerprint, and aggregated statistics.

## Instant Offline Verification (Zero API Calls)

Re-validate all 70 committed `.mdo` artifacts against `mdo-cli.mjs validate --strict`, regenerate `summary.json`, and re-export all pgfplots data tables:

```bash
node experiments/steering/analyze.mjs --strict-check
node experiments/steering/export_pgfplots.mjs
```

## Full Live Re-Execution

```bash
node experiments/steering/run.mjs --concurrency=8 --resume
node experiments/steering/analyze.mjs --strict-check
node experiments/steering/export_pgfplots.mjs
```
