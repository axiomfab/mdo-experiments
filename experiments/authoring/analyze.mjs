#!/usr/bin/env node
/**
 * Zero-API offline verification and summary generator for Section 5.2 v2 (100-run data-sheet protocol).
 *
 * Re-validates every `.mdo` artifact in `<in-dir>/artifacts/` directly through
 * `mdo-cli.mjs validate --strict` and `stats --json`, verifies complexity-contract
 * compliance via `bounds.mjs`, audits plain-`.md` baseline artifacts, cross-checks
 * against `<in-dir>/results.jsonl`, and writes `<in-dir>/summary.json`.
 *
 * Usage:
 *   node experiments/authoring/analyze.mjs
 *   node experiments/authoring/analyze.mjs --in-dir=experiments/authoring/runs_v2 --strict-check
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  TIER_LABELS,
  classifyDiagnostic,
  getMdoCliFingerprint,
  resolveMdoCliPath,
  runMdoCli
} from "./classifier.mjs";
import { countBodyWords, evaluateComplexityBounds, measureMdoMetrics } from "./bounds.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

const MDO_CONDITIONS = ["low_noskill", "low_skill", "high_noskill", "high_skill"];
const ALL_CONDITIONS = ["md_baseline", ...MDO_CONDITIONS];

function parseArgs(argv) {
  const opts = {
    inDir: path.join(__dirname, "runs_v2"),
    strictCheck: false
  };
  for (const arg of argv) {
    if (arg.startsWith("--in-dir=")) {
      opts.inDir = path.resolve(REPO_ROOT, arg.slice("--in-dir=".length).trim());
    } else if (arg === "--strict-check") {
      opts.strictCheck = true;
    }
  }
  return opts;
}

function mean(nums) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function median(nums) {
  if (!nums.length) return 0;
  const s = nums.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function round(n, digits = 2) {
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

function summarizeMdoGroup(runs) {
  const evaluated = runs.length;
  const pass1 = runs.filter((r) => r.pass_t0).length;
  const passLoop = runs.filter((r) => r.pass_any).length;
  const converged = runs.filter((r) => r.pass_any);

  const tierT0 = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const tierAll = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const tier6Subkinds = {};

  for (const run of runs) {
    if (!run.pass_t0 && run.t0_tier) {
      tierT0[run.t0_tier] = (tierT0[run.t0_tier] || 0) + 1;
    }
    for (const t of run.turns) {
      if (!t.reverified_valid && t.reverified_tier) {
        tierAll[t.reverified_tier] = (tierAll[t.reverified_tier] || 0) + 1;
        if (t.reverified_tier === 6 && t.reverified_subkind) {
          tier6Subkinds[t.reverified_subkind] = (tier6Subkinds[t.reverified_subkind] || 0) + 1;
        }
      }
    }
  }

  const boundsRates = converged
    .filter((r) => r.final_bounds)
    .map((r) => r.final_bounds.passed / r.final_bounds.total);
  const allBoundsPassed = converged.filter((r) => r.final_bounds?.all_passed).length;

  return {
    evaluated,
    pass1,
    pass1_rate_pct: evaluated ? round((100 * pass1) / evaluated, 1) : 0,
    pass_loop: passLoop,
    pass_loop_rate_pct: evaluated ? round((100 * passLoop) / evaluated, 1) : 0,
    mean_repairs_converged: converged.length ? round(mean(converged.map((r) => r.repairs_to_pass)), 2) : null,
    mean_total_turns: evaluated ? round(mean(runs.map((r) => r.turns.length)), 2) : 0,
    mean_bounds_adherence_pct: boundsRates.length ? round(mean(boundsRates) * 100, 1) : null,
    all_bounds_passed: allBoundsPassed,
    mean_decisions: converged.length
      ? round(mean(converged.map((r) => r.final_metrics?.decisions ?? 0)), 1)
      : null,
    mean_constraints: converged.length
      ? round(mean(converged.map((r) => r.final_metrics?.constraints ?? 0)), 1)
      : null,
    mean_pruned_pct: converged.length
      ? round(mean(converged.map((r) => r.final_metrics?.pruned_pct ?? 0)), 1)
      : null,
    mean_body_words: converged.length
      ? round(mean(converged.map((r) => r.final_metrics?.body_words ?? 0)), 0)
      : null,
    mean_prompt_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_prompt_tokens))) : 0,
    mean_completion_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_completion_tokens))) : 0,
    mean_thought_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_thought_tokens))) : 0,
    mean_total_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_tokens))) : 0,
    mean_wall_sec: evaluated ? round(mean(runs.map((r) => r.total_wall_ms)) / 1000, 1) : 0,
    median_wall_sec: evaluated ? round(median(runs.map((r) => r.total_wall_ms)) / 1000, 1) : 0,
    tier_failures_t0: tierT0,
    tier_failures_all: tierAll,
    tier6_subkinds: tier6Subkinds
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const resultsPath = path.join(opts.inDir, "results.jsonl");
  const metaPath = path.join(opts.inDir, "run_meta.json");
  const summaryPath = path.join(opts.inDir, "summary.json");

  const cliPath = resolveMdoCliPath();
  const cliFingerprint = getMdoCliFingerprint(cliPath);

  if (!fs.existsSync(resultsPath)) {
    console.error(`No results found at ${resultsPath}. Run 'node experiments/authoring/run.mjs' first.`);
    process.exit(1);
  }

  const runMeta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
  const records = fs
    .readFileSync(resultsPath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l));

  // Deduplicate by (model_slug, task_id, condition, turn) keeping latest record
  const latestMap = new Map();
  const errorRecords = [];
  for (const r of records) {
    if (r.turn === -1 && r.error) {
      errorRecords.push(r);
      continue;
    }
    const key = `${r.model_slug}|${r.task_id}|${r.condition}|${r.turn}`;
    latestMap.set(key, r);
  }
  const deduped = Array.from(latestMap.values());

  let discrepancies = 0;
  let totalRevalidated = 0;
  let maxToolCallsDetected = 0;

  // Group turns into logical runs: (model_slug, task_id, condition)
  const runMap = new Map();
  for (const rec of deduped) {
    if (typeof rec.tool_calls_detected === "number") {
      maxToolCallsDetected = Math.max(maxToolCallsDetected, rec.tool_calls_detected);
    }
    const absPath = rec.artifact_path ? path.join(REPO_ROOT, rec.artifact_path) : null;
    if (!absPath || !fs.existsSync(absPath)) {
      console.error(`MISSING ARTIFACT: ${rec.artifact_path}`);
      discrepancies += 1;
      continue;
    }

    const rawText = fs.readFileSync(absPath, "utf8");
    let verifiedTurn;

    if (rec.condition === "md_baseline") {
      verifiedTurn = {
        ...rec,
        reverified_body_words: countBodyWords(rawText)
      };
    } else {
      const val = runMdoCli(["validate", absPath, "--strict"], cliPath);
      totalRevalidated += 1;
      const diag = val.ok ? null : classifyDiagnostic(val.stderr || val.stdout);
      if (Boolean(rec.valid_strict) !== val.ok) {
        console.error(
          `DISCREPANCY: ${rec.artifact_path} logged valid_strict=${rec.valid_strict}, re-check=${val.ok}`
        );
        discrepancies += 1;
      }

      let metrics = null;
      let bounds = null;
      if (val.ok) {
        const statsRes = runMdoCli(["stats", absPath, "--json", "--max-count=100000"], cliPath);
        if (statsRes.ok) {
          const statsObj = JSON.parse(statsRes.stdout);
          metrics = measureMdoMetrics(rawText, statsObj);
          const complexity = rec.complexity || rec.condition.split("_")[0];
          bounds = evaluateComplexityBounds(metrics, complexity);
        }
      }

      verifiedTurn = {
        ...rec,
        reverified_valid: val.ok,
        reverified_tier: diag ? diag.tier : null,
        reverified_subkind: diag ? diag.subkind : null,
        reverified_message: diag ? diag.message : val.stdout,
        reverified_metrics: metrics,
        reverified_bounds: bounds
      };
    }

    const runKey = `${rec.model_slug}|${rec.task_id}|${rec.condition}`;
    if (!runMap.has(runKey)) {
      runMap.set(runKey, {
        model_slug: rec.model_slug,
        model_id: rec.model_id,
        provider: rec.provider,
        tier_group: rec.tier_group,
        task_id: rec.task_id,
        stratum: rec.stratum,
        condition: rec.condition,
        complexity: rec.complexity || (rec.condition === "md_baseline" ? "baseline" : rec.condition.split("_")[0]),
        uses_skill: Boolean(rec.uses_skill),
        turns: []
      });
    }
    runMap.get(runKey).turns.push(verifiedTurn);
  }

  // Finalize per-run aggregates
  const allRuns = [];
  for (const run of runMap.values()) {
    run.turns.sort((a, b) => a.turn - b.turn);
    run.total_prompt_tokens = run.turns.reduce((s, t) => s + (t.prompt_tokens || 0), 0);
    run.total_completion_tokens = run.turns.reduce((s, t) => s + (t.completion_tokens || 0), 0);
    run.total_thought_tokens = run.turns.reduce((s, t) => s + (t.thought_tokens || 0), 0);
    run.total_tokens = run.turns.reduce((s, t) => s + (t.total_tokens || 0), 0);
    run.total_wall_ms = run.turns.reduce((s, t) => s + (t.api_wall_ms || 0), 0);

    if (run.condition === "md_baseline") {
      run.body_words = run.turns[0]?.reverified_body_words ?? 0;
    } else {
      const t0 = run.turns.find((t) => t.turn === 0);
      const firstValid = run.turns.find((t) => t.reverified_valid);
      run.pass_t0 = Boolean(t0?.reverified_valid);
      run.t0_tier = t0?.reverified_tier ?? null;
      run.pass_any = Boolean(firstValid);
      run.repairs_to_pass = firstValid ? firstValid.turn : null;
      run.final_metrics = firstValid?.reverified_metrics ?? null;
      run.final_bounds = firstValid?.reverified_bounds ?? null;
    }
    allRuns.push(run);
  }

  const models = Array.from(new Set(allRuns.map((r) => r.model_slug))).sort();
  const tasks = Array.from(new Set(allRuns.map((r) => r.task_id))).sort();

  const byCondition = {};
  for (const cond of MDO_CONDITIONS) {
    byCondition[cond] = summarizeMdoGroup(allRuns.filter((r) => r.condition === cond));
  }
  const mdRuns = allRuns.filter((r) => r.condition === "md_baseline");
  byCondition.md_baseline = {
    evaluated: mdRuns.length,
    mean_body_words: mdRuns.length ? round(mean(mdRuns.map((r) => r.body_words)), 0) : 0,
    mean_prompt_tokens: mdRuns.length ? Math.round(mean(mdRuns.map((r) => r.total_prompt_tokens))) : 0,
    mean_completion_tokens: mdRuns.length ? Math.round(mean(mdRuns.map((r) => r.total_completion_tokens))) : 0,
    mean_total_tokens: mdRuns.length ? Math.round(mean(mdRuns.map((r) => r.total_tokens))) : 0,
    mean_wall_sec: mdRuns.length ? round(mean(mdRuns.map((r) => r.total_wall_ms)) / 1000, 1) : 0
  };

  const skillVsNoSkill = {
    noskill_all: summarizeMdoGroup(allRuns.filter((r) => r.condition === "low_noskill" || r.condition === "high_noskill")),
    skill_all: summarizeMdoGroup(allRuns.filter((r) => r.condition === "low_skill" || r.condition === "high_skill")),
    low_noskill: byCondition.low_noskill,
    low_skill: byCondition.low_skill,
    high_noskill: byCondition.high_noskill,
    high_skill: byCondition.high_skill
  };

  const perModel = {};
  for (const slug of models) {
    const mRuns = allRuns.filter((r) => r.model_slug === slug);
    const mMd = mRuns.filter((r) => r.condition === "md_baseline");
    const sample = mRuns[0] || {};
    perModel[slug] = {
      model_slug: slug,
      model_id: sample.model_id || slug,
      provider: sample.provider || "unknown",
      tier_group: sample.tier_group || "unknown",
      md_baseline: {
        evaluated: mMd.length,
        mean_body_words: mMd.length ? round(mean(mMd.map((r) => r.body_words)), 0) : 0,
        mean_total_tokens: mMd.length ? Math.round(mean(mMd.map((r) => r.total_tokens))) : 0,
        mean_wall_sec: mMd.length ? round(mean(mMd.map((r) => r.total_wall_ms)) / 1000, 1) : 0
      },
      low_noskill: summarizeMdoGroup(mRuns.filter((r) => r.condition === "low_noskill")),
      low_skill: summarizeMdoGroup(mRuns.filter((r) => r.condition === "low_skill")),
      high_noskill: summarizeMdoGroup(mRuns.filter((r) => r.condition === "high_noskill")),
      high_skill: summarizeMdoGroup(mRuns.filter((r) => r.condition === "high_skill")),
      noskill_combined: summarizeMdoGroup(
        mRuns.filter((r) => r.condition === "low_noskill" || r.condition === "high_noskill")
      ),
      skill_combined: summarizeMdoGroup(
        mRuns.filter((r) => r.condition === "low_skill" || r.condition === "high_skill")
      )
    };
  }

  const summary = {
    generated_at: new Date().toISOString(),
    schema_version: 2,
    in_dir: path.relative(REPO_ROOT, opts.inDir).replace(/\\/g, "/"),
    mdo_cli: cliFingerprint,
    tier_labels: TIER_LABELS,
    verification: {
      total_mdo_artifacts_revalidated: totalRevalidated,
      total_logical_runs: allRuns.length,
      discrepancies,
      max_tool_calls_detected: maxToolCallsDetected,
      provider_errors_logged: errorRecords.length
    },
    tasks,
    models,
    skill_vs_noskill: skillVsNoSkill,
    by_condition: byCondition,
    per_model: perModel,
    run_meta: runMeta
  };

  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  console.log(`\nOffline verification complete: ${totalRevalidated} .mdo artifacts re-checked, ${discrepancies} discrepancies, maxToolCalls=${maxToolCallsDetected}.`);
  console.log("\n=== SKILL vs. no-SKILL Summary ===");
  for (const key of ["low_noskill", "low_skill", "high_noskill", "high_skill"]) {
    const g = byCondition[key];
    console.log(
      `  ${key.padEnd(13)} | n=${String(g.evaluated).padStart(2)} | Pass@1=${g.pass1}/${g.evaluated} (${g.pass1_rate_pct}%) | Pass@Loop=${g.pass_loop}/${g.evaluated} (${g.pass_loop_rate_pct}%) | meanRepairs=${g.mean_repairs_converged ?? "n/a"} | bounds=${g.mean_bounds_adherence_pct ?? "n/a"}% | wall=${g.mean_wall_sec}s`
    );
  }
  console.log(
    `  md_baseline   | n=${String(byCondition.md_baseline.evaluated).padStart(2)} | words=${byCondition.md_baseline.mean_body_words} | tokens=${byCondition.md_baseline.mean_total_tokens} | wall=${byCondition.md_baseline.mean_wall_sec}s`
  );
  console.log(`\nWrote ${path.relative(REPO_ROOT, summaryPath)}`);

  if (opts.strictCheck && discrepancies > 0) {
    process.exit(1);
  }
}

main();
