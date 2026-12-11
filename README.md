# mdo-experiments

Experiment data, prompts, raw model outputs, and analysis scripts for the paper
**"mdo: A File Format for Teaching LLMs to Define a Design Space"** (Section 5).

## Layout

| Path | Contents | Paper section |
|---|---|---|
| `benchmarks/tasks.json`, `benchmarks/select_tasks.mjs` | 16-task benchmark suite (T01–T16) and deterministic fixed-seed task selection | 5.1 |
| `benchmarks/datasheets/` | Plain-Markdown data sheets for the four controlled tasks (T01, T06, T11, T16) | 5.1, 5.2 |
| `experiments/authoring/` | Multi-model closed-loop authoring and BASIC vs. SKILL ablation (100 runs); final data in `runs_v2/` | 5.2, Appendix A |
| `experiments/steering/` | Open-ended generalization and cardinality steering with Gemini 4 Neon (64 runs) | 5.3, Appendix B |

Each experiment directory has its own `README.md`, prompt templates (`prompts/`), raw per-turn
`.mdo` / `.md` artifacts (`artifacts/`), per-turn logs (`results.jsonl`, `run_meta.json`), and the
regenerated metrics (`summary.json`) behind the paper's figures.

## Models

Gemini 4 (Carbon, Neon, Hydrogen) and Claude 5.5 (Opus, Sonnet), all at Medium reasoning effort.

## Offline re-verification

Requires Node.js 24 and the `mdo-cli.mjs` validator (set `MDO_CLI_PATH` to its location).
`run_meta.json` records the SHA-256 of the validator used for each run.

```bash
node experiments/authoring/analyze.mjs --in-dir=experiments/authoring/runs_v2 --strict-check
node experiments/steering/analyze.mjs
```
