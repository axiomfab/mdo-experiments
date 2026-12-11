#!/usr/bin/env node
/**
 * Export verified Section 5.3 steering runs (`experiments/steering/results.jsonl`)
 * into tab-delimited pgfplots `.txt` files under `figures/data/`:
 *   - Per-stratum appendix matrices:
 *       `steering_stratum_pure.txt` (T01-T04)
 *       `steering_stratum_clafermoo.txt` (T05-T08)
 *       `steering_stratum_planning.txt` (T09-T12)
 *       `steering_stratum_wildbench.txt` (T13-T16)
 *
 * Usage:
 *   node experiments/steering/export_pgfplots.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyDiagnostic } from "../authoring/classifier.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const OUT_DIR = path.join(REPO_ROOT, "figures", "data");

const COND_ORDER = [
  { key: "unsteered", label: "unsteered", target: null },
  { key: "target_25", label: "target 25", target: 25 },
  { key: "target_500", label: "target 500", target: 500 },
  { key: "target_10000", label: "target 10k", target: 10000 }
];

const STRATUM_GROUPS = [
  { slug: "pure", title: "PURE", tasks: ["T01", "T02", "T03", "T04"] },
  { slug: "clafermoo", title: "ClaferMoo", tasks: ["T05", "T06", "T07", "T08"] },
  { slug: "planning", title: "Planning", tasks: ["T09", "T10", "T11", "T12"] },
  { slug: "wildbench", title: "WildBench", tasks: ["T13", "T14", "T15", "T16"] }
];

// 4 tasks x 4 conditions = 16 rows with 0.65 gap between task groups (top to bottom)
const Y_POSITIONS = [
  17.95, 16.95, 15.95, 14.95,
  13.30, 12.30, 11.30, 10.30,
  8.65,  7.65,  6.65,  5.65,
  4.00,  3.00,  2.00,  1.00
];

function fmtTexInt(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
}

function main() {
  const resultsPath = path.join(__dirname, "results.jsonl");
  if (!fs.existsSync(resultsPath)) {
    throw new Error(`Missing ${resultsPath}`);
  }

  const lines = fs
    .readFileSync(resultsPath, "utf8")
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  // Group by (task_id, condition) -> Map(turn -> latest record)
  const grouped = new Map();
  for (const r of lines) {
    if (r.turn < 0) continue;
    const k = `${r.task_id}|${r.condition}`;
    if (!grouped.has(k)) grouped.set(k, new Map());
    grouped.get(k).set(r.turn, r);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const header = [
    "y",
    "task",
    "cond",
    "in_k",
    "out_k",
    "tot_k",
    "tok_lbl",
    "wall_t0",
    "wall_t1",
    "wall_tot",
    "wall_lbl",
    "cp_lbl",
    "feas_lbl",
    "pruned_lbl",
    "ratio_lbl",
    "vc_lbl",
    "repairs",
    "tier"
  ].join("\t");

  for (const group of STRATUM_GROUPS) {
    const hasAny = group.tasks.some((tid) =>
      COND_ORDER.some((c) => grouped.has(`${tid}|${c.key}`))
    );
    if (!hasAny) continue;

    const rows = [header];
    let rowIdx = 0;

    for (const tid of group.tasks) {
      for (const c of COND_ORDER) {
        const y = Y_POSITIONS[rowIdx++];
        const turnMap = grouped.get(`${tid}|${c.key}`);
        if (!turnMap) {
          rows.push([y, tid, c.label, 0, 0, 0, "--", 0, 0, 0, "--", "--", "--", "--", "--", "--", 0, "-"].join("\t"));
          continue;
        }

        const turns = Array.from(turnMap.values()).sort((a, b) => a.turn - b.turn);
        const t0 = turns[0];
        const passTurn = turns.find((t) => t.valid_strict) || turns[turns.length - 1];
        const repairs = passTurn.valid_strict ? passTurn.turn : turns.length - 1;
        const failDiag = !t0.valid_strict ? classifyDiagnostic(t0.stderr || t0.diagnostic || t0.stdout) : null;
        const failTier = failDiag ? `T${failDiag.tier}` : "-";

        const inTok = turns.reduce((acc, t) => acc + (t.prompt_tokens || 0), 0);
        const outTok = turns.reduce((acc, t) => acc + (t.completion_tokens || 0), 0);
        const totTok = turns.reduce((acc, t) => acc + (t.total_tokens || 0), 0);
        const inK = Math.round((inTok / 1000) * 100) / 100;
        const outK = Math.round((outTok / 1000) * 100) / 100;
        const totK = Math.round((totTok / 1000) * 100) / 100;
        const tokLbl = `${(totTok / 1000).toFixed(1)}k`;

        const wallT0 = Math.round(((t0.api_wall_ms || 0) / 1000) * 10) / 10;
        const wallRepair =
          Math.round(
            (turns.slice(1).reduce((acc, t) => acc + (t.api_wall_ms || 0), 0) / 1000) * 10
          ) / 10;
        const wallTot = Math.round((wallT0 + wallRepair) * 10) / 10;
        const wallLbl =
          failTier !== "-"
            ? `${Math.round(wallTot)}s [\\textbf{${failTier}}]`
            : `${Math.round(wallTot)}s`;

        const m = passTurn.metrics;
        const cpLbl = m?.cross_product != null ? fmtTexInt(m.cross_product) : "--";
        const feasLbl =
          m?.feasible != null
            ? `${fmtTexInt(m.feasible)}${m.feasible_exact === false ? "+" : ""}`
            : "--";
        const prunedLbl = m?.pruned_pct != null ? `${m.pruned_pct.toFixed(1)}\\%` : "--";
        const ratioLbl =
          c.target && m?.feasible != null
            ? `${(m.feasible / c.target).toFixed(2)}$\\times$`
            : "--";
        const vcLbl =
          m?.decisions != null && m?.constraints != null ? `${m.decisions}/${m.constraints}` : "--";

        rows.push(
          [
            y,
            tid,
            c.label,
            inK,
            outK,
            totK,
            tokLbl,
            wallT0,
            wallRepair,
            wallTot,
            wallLbl,
            cpLbl,
            feasLbl,
            prunedLbl,
            ratioLbl,
            vcLbl,
            repairs,
            failTier
          ].join("\t")
        );
      }
    }

    const outPath = path.join(OUT_DIR, `steering_stratum_${group.slug}.txt`);
    fs.writeFileSync(outPath, rows.join("\n") + "\n", "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, outPath)} (${rows.length - 1} rows)`);
  }

  // =========================================================================
  // 2. Main-text Figure 10 summary files (reading summary.json)
  // =========================================================================
  const summaryPath = path.join(__dirname, "summary.json");
  if (fs.existsSync(summaryPath)) {
    const summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));

    // 2a. Ladder summary (medians + IQR for |S(Phi)| and |Omega_x|)
    const ladderRows = [
      "idx\tcond\ttarget\ts_med\ts_q25\ts_q75\ts_err_lo\ts_err_hi\tox_med\tox_q25\tox_q75\tox_err_lo\tox_err_hi\tpruned_med"
    ];
    COND_ORDER.forEach((c, i) => {
      const g = summary.by_condition?.[c.key];
      if (!g || g.feasible?.median == null) return;
      const sMed = g.feasible.median;
      const sQ25 = g.feasible.q25;
      const sQ75 = g.feasible.q75;
      const oxMed = g.cross_product.median;
      const oxQ25 = g.cross_product.q25;
      const oxQ75 = g.cross_product.q75;
      ladderRows.push(
        [
          i + 1,
          c.label,
          c.target ?? 0,
          sMed,
          sQ25,
          sQ75,
          Math.round((sMed - sQ25) * 10) / 10,
          Math.round((sQ75 - sMed) * 10) / 10,
          oxMed,
          oxQ25,
          oxQ75,
          Math.round((oxMed - oxQ25) * 10) / 10,
          Math.round((oxQ75 - oxMed) * 10) / 10,
          g.pruned_pct.median
        ].join("\t")
      );
    });
    const ladderPath = path.join(OUT_DIR, "steering_summary_ladder.txt");
    fs.writeFileSync(ladderPath, ladderRows.join("\n") + "\n", "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, ladderPath)} (${ladderRows.length - 1} rows)`);

    // 2b. Per-run scatter points (64 converged runs, jittered slightly in y for horizontal log axis)
    const scatterRows = ["y_s\ty_ox\ttask\tcond\tfeasible\tcross_product"];
    const taskIds = Object.keys(summary.per_task || {}).sort();
    COND_ORDER.forEach((c, ci) => {
      taskIds.forEach((tid, ti) => {
        const rec = summary.per_task[tid]?.[c.key];
        if (!rec || !rec.feasible || !rec.cross_product) return;
        const jitter = ((ti % 4) - 1.5) * 0.045;
        const yS = Math.round((ci + 1 - 0.16 + jitter) * 1000) / 1000;
        const yOx = Math.round((ci + 1 + 0.16 + jitter) * 1000) / 1000;
        scatterRows.push([yS, yOx, tid, c.key, rec.feasible, rec.cross_product].join("\t"));
      });
    });
    const scatterPath = path.join(OUT_DIR, "steering_scatter.txt");
    fs.writeFileSync(scatterPath, scatterRows.join("\n") + "\n", "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, scatterPath)} (${scatterRows.length - 1} rows)`);

    // 2c. Cost summary (mean input/output tokens and mean t0/repair wall time per condition)
    const costRows = ["idx\tcond\tin_k\tout_k\ttot_k\ttok_lbl\twall_t0\twall_t1\twall_tot\twall_lbl"];
    COND_ORDER.forEach((c, i) => {
      const condRuns = [];
      for (const tid of taskIds) {
        const tm = grouped.get(`${tid}|${c.key}`);
        if (!tm) continue;
        const turns = Array.from(tm.values()).sort((a, b) => a.turn - b.turn);
        const inTok = turns.reduce((acc, t) => acc + (t.prompt_tokens || 0), 0);
        const outTok = turns.reduce((acc, t) => acc + (t.completion_tokens || 0), 0);
        const totTok = turns.reduce((acc, t) => acc + (t.total_tokens || 0), 0);
        const w0 = (turns[0].api_wall_ms || 0) / 1000;
        const w1 = turns.slice(1).reduce((acc, t) => acc + (t.api_wall_ms || 0), 0) / 1000;
        condRuns.push({ inTok, outTok, totTok, w0, w1 });
      }
      if (!condRuns.length) return;
      const n = condRuns.length;
      const inK = Math.round((condRuns.reduce((a, r) => a + r.inTok, 0) / n / 1000) * 100) / 100;
      const outK = Math.round((condRuns.reduce((a, r) => a + r.outTok, 0) / n / 1000) * 100) / 100;
      const totK = Math.round((condRuns.reduce((a, r) => a + r.totTok, 0) / n / 1000) * 100) / 100;
      const w0Mean = Math.round((condRuns.reduce((a, r) => a + r.w0, 0) / n) * 10) / 10;
      const w1Mean = Math.round((condRuns.reduce((a, r) => a + r.w1, 0) / n) * 10) / 10;
      const wTot = Math.round((w0Mean + w1Mean) * 10) / 10;
      costRows.push(
        [
          i + 1,
          c.label,
          inK,
          outK,
          totK,
          `${totK.toFixed(1)}k`,
          w0Mean,
          w1Mean,
          wTot,
          `${Math.round(wTot)}s`
        ].join("\t")
      );
    });
    const costPath = path.join(OUT_DIR, "steering_summary_cost.txt");
    fs.writeFileSync(costPath, costRows.join("\n") + "\n", "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, costPath)} (${costRows.length - 1} rows)`);

    // 2d. Primitive composition & reliability across conditions
    const primRows = ["idx\tcond\tselect\tboolean\tnumeric\tpermutation\ttotal_v\tv_lbl\tpass1_pct\tpass1_lbl"];
    COND_ORDER.forEach((c, i) => {
      const g = summary.by_condition?.[c.key];
      if (!g || !g.structure) return;
      const p = g.structure.primitives_mean;
      const totV = Math.round((p.select + p.boolean + p.numeric + p.permutation) * 100) / 100;
      const vLbl = `${g.structure.mean_decisions.toFixed(1)} (${g.pass1}/${g.evaluated})`;
      primRows.push(
        [
          i + 1,
          c.label,
          p.select,
          p.boolean,
          p.numeric,
          p.permutation,
          totV,
          vLbl,
          g.pass1_rate_pct,
          `${g.pass1}/${g.evaluated}`
        ].join("\t")
      );
    });
    const primPath = path.join(OUT_DIR, "steering_summary_primitives.txt");
    fs.writeFileSync(primPath, primRows.join("\n") + "\n", "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, primPath)} (${primRows.length - 1} rows)`);
  }
}

main();
