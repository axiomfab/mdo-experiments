#!/usr/bin/env node
/**
 * Zero-API offline verification and summary generator for Section 5.3 (64-run steering study).
 *
 * Re-validates every `.mdo` artifact in `<in-dir>/artifacts/` directly through
 * `mdo-cli.mjs validate --strict` and `stats --json --max-count=500000`,
 * cross-checks against `<in-dir>/results.jsonl`, computes cardinality steering,
 * monotonicity, primitive composition, and per-stratum summaries, and writes
 * `<in-dir>/summary.json`.
 *
 * Usage:
 *   node experiments/steering/analyze.mjs
 *   node experiments/steering/analyze.mjs --strict-check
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
} from "../authoring/classifier.mjs";
import { measureMdoMetrics } from "../authoring/bounds.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

const CONDITIONS = ["unsteered", "target_25", "target_500", "target_10000"];
const STEERED_CONDITIONS = ["target_25", "target_500", "target_10000"];
const TARGET_MAP = { unsteered: null, target_25: 25, target_500: 500, target_10000: 10000 };
const STRATA = ["software_requirements", "hardware_bom", "constrained_planning", "wildbench_prompts"];

function parseArgs(argv) {
  const opts = {
    inDir: __dirname,
    maxCount: 500000,
    strictCheck: false
  };
  for (const arg of argv) {
    if (arg.startsWith("--in-dir=")) {
      opts.inDir = path.resolve(REPO_ROOT, arg.slice("--in-dir=".length).trim());
    } else if (arg.startsWith("--max-count=")) {
      opts.maxCount = Number(arg.slice("--max-count=".length));
    } else if (arg === "--strict-check") {
      opts.strictCheck = true;
    }
  }
  return opts;
}

function mean(nums) {
  const valid = nums.filter((x) => typeof x === "number" && Number.isFinite(x));
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function quantile(nums, q) {
  const valid = nums.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!valid.length) return null;
  const pos = (valid.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return valid[lo];
  return valid[lo] + (valid[hi] - valid[lo]) * (pos - lo);
}

function median(nums) {
  return quantile(nums, 0.5);
}

function geomMean(nums) {
  const valid = nums.filter((x) => typeof x === "number" && Number.isFinite(x) && x > 0);
  if (!valid.length) return null;
  const avgLog = valid.reduce((acc, x) => acc + Math.log(x), 0) / valid.length;
  return Math.exp(avgLog);
}

function round(n, digits = 2) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

function rankArray(arr) {
  const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}

function spearmanRho(xs, ys) {
  if (xs.length < 2 || xs.length !== ys.length) return null;
  const rx = rankArray(xs);
  const ry = rankArray(ys);
  const mx = mean(rx);
  const my = mean(ry);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < rx.length; i++) {
    const a = rx[i] - mx;
    const b = ry[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

function summarizeRuns(runs, targetFeasible = null) {
  const evaluated = runs.length;
  const pass1 = runs.filter((r) => r.pass_t0).length;
  const passLoop = runs.filter((r) => r.pass_any).length;
  const converged = runs.filter((r) => r.pass_any && r.final_metrics);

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

  const feasVals = converged.map((r) => r.final_metrics.feasible).filter((x) => x !== null && x > 0);
  const cpVals = converged.map((r) => r.final_metrics.cross_product).filter((x) => x !== null && x > 0);
  const prunedVals = converged.map((r) => r.final_metrics.pruned_pct).filter((x) => x !== null);
  const exactCountRuns = converged.filter((r) => r.final_metrics.feasible_exact !== false).length;

  const primSelect = converged.map((r) => r.final_metrics.primitives?.select ?? 0);
  const primBool = converged.map((r) => r.final_metrics.primitives?.boolean ?? 0);
  const primNum = converged.map((r) => r.final_metrics.primitives?.numeric ?? 0);
  const primPerm = converged.map((r) => r.final_metrics.primitives?.permutation ?? 0);

  let calibration = null;
  if (targetFeasible && converged.length > 0) {
    const feasRatios = feasVals.map((v) => v / targetFeasible);
    const cpRatios = cpVals.map((v) => v / targetFeasible);
    const feasAbsLog10 = feasVals.map((v) => Math.abs(Math.log10(v / targetFeasible)));
    const cpAbsLog10 = cpVals.map((v) => Math.abs(Math.log10(v / targetFeasible)));
    const within2xFeas = feasVals.filter((v) => v >= targetFeasible / 2 && v <= targetFeasible * 2).length;
    const within5xFeas = feasVals.filter((v) => v >= targetFeasible / 5 && v <= targetFeasible * 5).length;
    const within2xCp = cpVals.filter((v) => v >= targetFeasible / 2 && v <= targetFeasible * 2).length;
    const within5xCp = cpVals.filter((v) => v >= targetFeasible / 5 && v <= targetFeasible * 5).length;
    calibration = {
      target_feasible: targetFeasible,
      median_feasible_ratio: round(median(feasRatios), 3),
      geom_mean_feasible_ratio: round(geomMean(feasRatios), 3),
      median_cross_product_ratio: round(median(cpRatios), 3),
      geom_mean_cross_product_ratio: round(geomMean(cpRatios), 3),
      median_abs_log10_err_feasible: round(median(feasAbsLog10), 3),
      mean_abs_log10_err_feasible: round(mean(feasAbsLog10), 3),
      median_abs_log10_err_cross_product: round(median(cpAbsLog10), 3),
      mean_abs_log10_err_cross_product: round(mean(cpAbsLog10), 3),
      within_2x_feasible: within2xFeas,
      within_5x_feasible: within5xFeas,
      within_2x_cross_product: within2xCp,
      within_5x_cross_product: within5xCp
    };
  }

  return {
    evaluated,
    pass1,
    pass1_rate_pct: evaluated ? round((100 * pass1) / evaluated, 1) : 0,
    pass_loop: passLoop,
    pass_loop_rate_pct: evaluated ? round((100 * passLoop) / evaluated, 1) : 0,
    mean_repairs_converged: converged.length ? round(mean(converged.map((r) => r.repairs_to_pass)), 2) : null,
    mean_total_turns: evaluated ? round(mean(runs.map((r) => r.turns.length)), 2) : 0,
    exact_count_runs: exactCountRuns,
    cross_product: {
      median: round(median(cpVals), 1),
      q25: round(quantile(cpVals, 0.25), 1),
      q75: round(quantile(cpVals, 0.75), 1),
      geom_mean: round(geomMean(cpVals), 1),
      min: cpVals.length ? Math.min(...cpVals) : null,
      max: cpVals.length ? Math.max(...cpVals) : null
    },
    feasible: {
      median: round(median(feasVals), 1),
      q25: round(quantile(feasVals, 0.25), 1),
      q75: round(quantile(feasVals, 0.75), 1),
      geom_mean: round(geomMean(feasVals), 1),
      min: feasVals.length ? Math.min(...feasVals) : null,
      max: feasVals.length ? Math.max(...feasVals) : null
    },
    pruned_pct: {
      mean: round(mean(prunedVals), 1),
      median: round(median(prunedVals), 1),
      q25: round(quantile(prunedVals, 0.25), 1),
      q75: round(quantile(prunedVals, 0.75), 1)
    },
    calibration,
    structure: {
      mean_decisions: round(mean(converged.map((r) => r.final_metrics.decisions)), 2),
      mean_constraints: round(mean(converged.map((r) => r.final_metrics.constraints)), 2),
      mean_when: round(mean(converged.map((r) => r.final_metrics.when_count)), 2),
      mean_value: round(mean(converged.map((r) => r.final_metrics.value_count)), 2),
      mean_body_words: round(mean(converged.map((r) => r.final_metrics.body_words)), 0),
      primitives_mean: {
        select: round(mean(primSelect), 2),
        boolean: round(mean(primBool), 2),
        numeric: round(mean(primNum), 2),
        permutation: round(mean(primPerm), 2)
      },
      primitives_presence_pct: {
        select: converged.length ? round((100 * primSelect.filter((x) => x > 0).length) / converged.length, 1) : 0,
        boolean: converged.length ? round((100 * primBool.filter((x) => x > 0).length) / converged.length, 1) : 0,
        numeric: converged.length ? round((100 * primNum.filter((x) => x > 0).length) / converged.length, 1) : 0,
        permutation: converged.length ? round((100 * primPerm.filter((x) => x > 0).length) / converged.length, 1) : 0
      }
    },
    cost: {
      mean_prompt_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_prompt_tokens))) : 0,
      mean_completion_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_completion_tokens))) : 0,
      mean_thought_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_thought_tokens))) : 0,
      mean_total_tokens: evaluated ? Math.round(mean(runs.map((r) => r.total_tokens))) : 0,
      mean_wall_sec: evaluated ? round(mean(runs.map((r) => r.total_wall_ms)) / 1000, 1) : 0,
      median_wall_sec: evaluated ? round(median(runs.map((r) => r.total_wall_ms)) / 1000, 1) : 0,
      mean_validator_ms: evaluated ? round(mean(runs.map((r) => r.total_validator_ms)), 1) : 0
    },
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
    console.error(`No results found at ${resultsPath}. Run 'node experiments/steering/run.mjs' first.`);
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
  for (const r of records) {
    if (r.turn < 0) continue;
    const key = `${r.model_slug}|${r.task_id}|${r.condition}|${r.turn}`;
    latestMap.set(key, r);
  }

  const runGroups = new Map();
  for (const r of latestMap.values()) {
    const runKey = `${r.model_slug}|${r.task_id}|${r.condition}`;
    if (!runGroups.has(runKey)) {
      runGroups.set(runKey, {
        model_slug: r.model_slug,
        model_id: r.model_id,
        provider: r.provider,
        task_id: r.task_id,
        stratum: r.stratum,
        upstream_dataset: r.upstream_dataset,
        condition: r.condition,
        target_feasible: r.target_feasible ?? TARGET_MAP[r.condition] ?? null,
        turns: []
      });
    }
    runGroups.get(runKey).turns.push(r);
  }

  let mismatches = 0;
  let totalArtifactsChecked = 0;
  const allRuns = [];

  for (const run of runGroups.values()) {
    run.turns.sort((a, b) => a.turn - b.turn);
    let passT0 = false;
    let passAny = false;
    let repairsToPass = null;
    let t0Tier = null;
    let finalMetrics = null;

    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalThoughtTokens = 0;
    let totalTokens = 0;
    let totalWallMs = 0;
    let totalValidatorMs = 0;

    for (const t of run.turns) {
      totalPromptTokens += t.prompt_tokens || 0;
      totalCompletionTokens += t.completion_tokens || 0;
      totalThoughtTokens += t.thought_tokens || 0;
      totalTokens += t.total_tokens || 0;
      totalWallMs += t.api_wall_ms || 0;
      totalValidatorMs += t.validator_wall_ms || 0;

      const absPath = path.join(REPO_ROOT, t.artifact_path);
      if (!fs.existsSync(absPath)) {
        mismatches += 1;
        console.error(`MISSING ARTIFACT: ${t.artifact_path}`);
        continue;
      }
      totalArtifactsChecked += 1;
      const rawSource = fs.readFileSync(absPath, "utf8");
      const val = runMdoCli(["validate", absPath, "--strict"], cliPath);
      const diag = val.ok ? null : classifyDiagnostic(val.stderr || val.stdout);
      t.reverified_valid = val.ok;
      t.reverified_tier = diag ? diag.tier : null;
      t.reverified_subkind = diag ? diag.subkind : null;

      if (val.ok !== Boolean(t.valid_strict)) {
        mismatches += 1;
        console.error(`MISMATCH on ${t.artifact_path}: logged=${t.valid_strict}, reverified=${val.ok}`);
      }

      if (t.turn === 0) {
        passT0 = val.ok;
        t0Tier = diag ? diag.tier : null;
      }

      if (val.ok && !passAny) {
        passAny = true;
        repairsToPass = t.turn;
        const statsRes = runMdoCli(["stats", absPath, "--json", `--max-count=${opts.maxCount}`], cliPath);
        if (statsRes.ok) {
          const statsObj = JSON.parse(statsRes.stdout);
          finalMetrics = measureMdoMetrics(rawSource, statsObj);
        }
      }
    }

    allRuns.push({
      model_slug: run.model_slug,
      model_id: run.model_id,
      task_id: run.task_id,
      stratum: run.stratum,
      upstream_dataset: run.upstream_dataset,
      condition: run.condition,
      target_feasible: run.target_feasible,
      pass_t0: passT0,
      pass_any: passAny,
      repairs_to_pass: repairsToPass,
      t0_tier: t0Tier,
      final_metrics: finalMetrics,
      total_prompt_tokens: totalPromptTokens,
      total_completion_tokens: totalCompletionTokens,
      total_thought_tokens: totalThoughtTokens,
      total_tokens: totalTokens,
      total_wall_ms: totalWallMs,
      total_validator_ms: totalValidatorMs,
      turns: run.turns
    });
  }

  allRuns.sort((a, b) => a.task_id.localeCompare(b.task_id) || CONDITIONS.indexOf(a.condition) - CONDITIONS.indexOf(b.condition));

  const byCondition = {};
  for (const c of CONDITIONS) {
    byCondition[c] = summarizeRuns(
      allRuns.filter((r) => r.condition === c),
      TARGET_MAP[c]
    );
  }

  const byStratumAll = {};
  const byStratumUnsteered = {};
  for (const s of STRATA) {
    byStratumAll[s] = summarizeRuns(allRuns.filter((r) => r.stratum === s));
    byStratumUnsteered[s] = summarizeRuns(allRuns.filter((r) => r.stratum === s && r.condition === "unsteered"));
  }

  // Monotonicity and step-ratio analysis across target_25 -> target_500 -> target_10000
  const taskIds = Array.from(new Set(allRuns.map((r) => r.task_id))).sort();
  const perTask = {};
  let strictMonoFeas = 0;
  let weakMonoFeas = 0;
  let strictMonoCp = 0;
  let completeSteeredTasks = 0;
  const step1Feas = [];
  const step2Feas = [];
  const step1Cp = [];
  const step2Cp = [];
  const spearmanTarget = [];
  const spearmanFeas = [];
  const spearmanCp = [];

  for (const tid of taskIds) {
    const row = {};
    for (const c of CONDITIONS) {
      const r = allRuns.find((x) => x.task_id === tid && x.condition === c);
      if (r) {
        row[c] = {
          pass_t0: r.pass_t0,
          pass_any: r.pass_any,
          repairs: r.repairs_to_pass,
          t0_tier: r.t0_tier,
          decisions: r.final_metrics?.decisions ?? null,
          constraints: r.final_metrics?.constraints ?? null,
          cross_product: r.final_metrics?.cross_product ?? null,
          feasible: r.final_metrics?.feasible ?? null,
          feasible_exact: r.final_metrics?.feasible_exact ?? null,
          pruned_pct: r.final_metrics?.pruned_pct ?? null,
          primitives: r.final_metrics?.primitives ?? null,
          total_tokens: r.total_tokens,
          wall_sec: round(r.total_wall_ms / 1000, 1)
        };
        if (TARGET_MAP[c] && r.pass_any && r.final_metrics?.feasible > 0) {
          spearmanTarget.push(TARGET_MAP[c]);
          spearmanFeas.push(r.final_metrics.feasible);
          spearmanCp.push(r.final_metrics.cross_product);
        }
      }
    }
    const r25 = row.target_25;
    const r500 = row.target_500;
    const r10k = row.target_10000;
    if (r25?.feasible && r500?.feasible && r10k?.feasible) {
      completeSteeredTasks += 1;
      const monoF = r25.feasible < r500.feasible && r500.feasible < r10k.feasible;
      const weakF = r25.feasible <= r500.feasible && r500.feasible <= r10k.feasible && r25.feasible < r10k.feasible;
      const monoC = r25.cross_product < r500.cross_product && r500.cross_product < r10k.cross_product;
      if (monoF) strictMonoFeas += 1;
      if (weakF) weakMonoFeas += 1;
      if (monoC) strictMonoCp += 1;
      step1Feas.push(r500.feasible / r25.feasible);
      step2Feas.push(r10k.feasible / r500.feasible);
      step1Cp.push(r500.cross_product / r25.cross_product);
      step2Cp.push(r10k.cross_product / r500.cross_product);
      row.monotonic_feasible = monoF;
      row.monotonic_cross_product = monoC;
    }
    perTask[tid] = row;
  }

  const summary = {
    generated_at: new Date().toISOString(),
    mdo_cli: {
      pluginVersion: cliFingerprint.pluginVersion,
      sha256: cliFingerprint.sha256,
      nodeVersion: cliFingerprint.nodeVersion
    },
    max_count: opts.maxCount,
    total_runs: allRuns.length,
    total_artifacts_reverified: totalArtifactsChecked,
    mismatches,
    tier_labels: TIER_LABELS,
    overall: summarizeRuns(allRuns),
    by_condition: byCondition,
    by_stratum_all: byStratumAll,
    by_stratum_unsteered: byStratumUnsteered,
    steering_ladder: {
      complete_tasks: completeSteeredTasks,
      strict_monotonic_feasible: strictMonoFeas,
      weak_monotonic_feasible: weakMonoFeas,
      strict_monotonic_cross_product: strictMonoCp,
      spearman_rho_feasible: round(spearmanRho(spearmanTarget, spearmanFeas), 4),
      spearman_rho_cross_product: round(spearmanRho(spearmanTarget, spearmanCp), 4),
      median_step_25_to_500_feasible: round(median(step1Feas), 2),
      median_step_500_to_10000_feasible: round(median(step2Feas), 2),
      median_step_25_to_500_cross_product: round(median(step1Cp), 2),
      median_step_500_to_10000_cross_product: round(median(step2Cp), 2)
    },
    per_task: perTask,
    run_meta_count: runMeta.runs?.length ?? 0
  };

  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  console.log(`Offline verification complete: ${totalArtifactsChecked} artifacts checked, ${mismatches} mismatches.`);
  console.log(`Overall (${summary.overall.evaluated} runs): Pass@1=${summary.overall.pass1}/${summary.overall.evaluated} (${summary.overall.pass1_rate_pct}%), Pass@<=2=${summary.overall.pass_loop}/${summary.overall.evaluated} (${summary.overall.pass_loop_rate_pct}%)`);
  for (const c of CONDITIONS) {
    const g = byCondition[c];
    console.log(
      `  ${c.padEnd(12)} | Pass@1=${g.pass1}/${g.evaluated} Pass@<=2=${g.pass_loop}/${g.evaluated} | med |Ox|=${g.cross_product.median} med |S|=${g.feasible.median} | pruned=${g.pruned_pct.median}% | |V|=${g.structure.mean_decisions}`
    );
  }
  console.log(
    `Ladder monotonicity: feasible=${strictMonoFeas}/${completeSteeredTasks} (rho=${summary.steering_ladder.spearman_rho_feasible}), cross_product=${strictMonoCp}/${completeSteeredTasks} (rho=${summary.steering_ladder.spearman_rho_cross_product})`
  );
  console.log(`Wrote ${path.relative(REPO_ROOT, summaryPath)}`);

  if (opts.strictCheck && mismatches > 0) {
    process.exit(1);
  }
}

main();
