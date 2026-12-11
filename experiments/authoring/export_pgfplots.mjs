#!/usr/bin/env node
/**
 * Export verified Section 5.2 data-sheet benchmark runs (`experiments/authoring/runs_v2/results.jsonl`)
 * into tab-delimited pgfplots `.txt` files under `figures/data/`:
 *   - Per-task files (Appendix): `eval_T01.txt`, `eval_T06.txt`, `eval_T11.txt`, `eval_T16.txt`
 *   - Summary files (Fig. 9):    `summary_model_cost.txt`, `summary_validation.txt`, `summary_bounds.txt`
 *
 * Usage:
 *   node experiments/authoring/export_pgfplots.mjs
 *   node experiments/authoring/export_pgfplots.mjs --in-dir=experiments/authoring/runs_v2
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateComplexityBounds } from "./bounds.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const OUT_DIR = path.join(REPO_ROOT, "figures", "data");

const CODE_MAP = {
  decisions: "D",
  constraints: "C",
  cross_product: "$\\Omega$",
  feasible: "F",
  pruned_pct: "P",
  when_count: "Wh",
  value_count: "V",
  body_words: "W",
  primitive_contract: "Pr"
};

const MODEL_ORDER = [
  { id: "gemini-4-carbon-medium", short: "Carbon" },
  { id: "gemini-4-neon-medium", short: "Neon" },
  { id: "gemini-4-hydrogen-medium", short: "Hydrogen" },
  { id: "claude-opus-5-5-medium", short: "Opus" },
  { id: "claude-sonnet-5-5-medium", short: "Sonnet" }
];

const COND_ORDER = [
  { key: "md_baseline", label: "md" },
  { key: "low_noskill", label: "low (BASIC)" },
  { key: "low_skill", label: "low (SKILL)" },
  { key: "high_noskill", label: "high (BASIC)" },
  { key: "high_skill", label: "high (SKILL)" }
];

function fmtTexInt(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function formatTierSummary(countsObj) {
  const entries = Object.entries(countsObj).sort((a, b) => a[0].localeCompare(b[0]));
  if (entries.length === 0) return "";
  return entries.map(([t, c]) => (c > 1 ? `${c}$\\times$${t}` : t)).join(", ");
}

function formatUniqueCodes(countsObj) {
  const order = ["F", "P", "$\\Omega$", "V", "W", "D", "C", "Wh", "Pr"];
  const keys = Object.keys(countsObj).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return keys.join(",");
}

function main() {
  let inDir = path.join(__dirname, "runs_v2");
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--in-dir=")) {
      inDir = path.resolve(REPO_ROOT, arg.slice("--in-dir=".length).trim());
    }
  }

  const resultsPath = path.join(inDir, "results.jsonl");
  if (!fs.existsSync(resultsPath)) {
    throw new Error(`Missing ${resultsPath}`);
  }

  const lines = fs
    .readFileSync(resultsPath, "utf8")
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  const grouped = new Map();
  const seenTasks = new Set();
  const seenModels = new Set();
  for (const r of lines) {
    if (r.turn < 0) continue;
    seenTasks.add(r.task_id);
    seenModels.add(r.model_id);
    const k = `${r.task_id}|${r.model_id}|${r.condition}`;
    if (!grouped.has(k)) grouped.set(k, new Map());
    grouped.get(k).set(r.turn, r);
  }

  const activeModels = MODEL_ORDER.filter((m) => seenModels.has(m.id));
  const tasks = Array.from(seenTasks).sort();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // =========================================================================
  // 1. Per-task tables for Appendix Figures
  // =========================================================================
  const header = [
    "y",
    "model",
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
    "bounds_lbl",
    "repairs",
    "tier"
  ].join("\t");

  // Also collect per-model aggregates for Fig. 9 summary tables
  const agg = new Map();
  for (const m of activeModels) {
    agg.set(m.id, {
      short: m.short,
      mdTok: [],
      mdWall: [],
      basicTok: [],
      basicWall: [],
      skillTok: [],
      skillWall: [],
      basicPass1: 0,
      basicN: 0,
      skillPass1: 0,
      skillN: 0,
      basicTiers: {},
      skillTiers: {},
      lowN: 0,
      lowFailed: 0,
      lowViolRuns: 0,
      lowCodes: {},
      highN: 0,
      highFailed: 0,
      highViolRuns: 0,
      highCodes: {}
    });
  }

  for (const taskId of tasks) {
    const rows = [];
    const totalModels = activeModels.length;
    const groupSpan = COND_ORDER.length;
    const gap = 0.7;

    activeModels.forEach((m, mIdx) => {
      const topY = (totalModels - 1 - mIdx) * (groupSpan + gap) + groupSpan;
      const mAgg = agg.get(m.id);

      COND_ORDER.forEach((c, cIdx) => {
        const y = Math.round((topY - cIdx) * 100) / 100;
        const turnMap = grouped.get(`${taskId}|${m.id}|${c.key}`);
        if (!turnMap) return;
        const arr = Array.from(turnMap.values()).sort((a, b) => a.turn - b.turn);
        const t0 = arr[0];
        const t1 = arr.slice(1);
        const last = arr[arr.length - 1];

        const inK = Math.round((arr.reduce((s, x) => s + (x.prompt_tokens || 0), 0) / 1000) * 100) / 100;
        const outK = Math.round((arr.reduce((s, x) => s + (x.completion_tokens || 0), 0) / 1000) * 100) / 100;
        const totK = Math.round((arr.reduce((s, x) => s + (x.total_tokens || 0), 0) / 1000) * 100) / 100;
        const wallT0 = Math.round(((t0.api_wall_ms || 0) / 1000) * 10) / 10;
        const wallT1 = Math.round((t1.reduce((s, x) => s + (x.api_wall_ms || 0), 0) / 1000) * 10) / 10;
        const wallTot = Math.round((wallT0 + wallT1) * 10) / 10;
        const repairs = arr.length - 1;
        const tier = repairs > 0 && t0.tier ? `T${t0.tier}` : "-";

        let cpLbl = "1";
        let feasLbl = "1";
        let prunedLbl = "--";
        let boundsLbl = "--";

        if (c.key === "md_baseline") {
          mAgg.mdTok.push(totK);
          mAgg.mdWall.push(wallTot);
        } else {
          const isSkill = c.key.endsWith("_skill");
          const isHigh = c.key.startsWith("high_");
          if (isSkill) {
            mAgg.skillTok.push(totK);
            mAgg.skillWall.push(wallTot);
            mAgg.skillN += 1;
            if (t0.valid_strict) mAgg.skillPass1 += 1;
            else if (t0.tier) mAgg.skillTiers[`T${t0.tier}`] = (mAgg.skillTiers[`T${t0.tier}`] || 0) + 1;
          } else {
            mAgg.basicTok.push(totK);
            mAgg.basicWall.push(wallTot);
            mAgg.basicN += 1;
            if (t0.valid_strict) mAgg.basicPass1 += 1;
            else if (t0.tier) mAgg.basicTiers[`T${t0.tier}`] = (mAgg.basicTiers[`T${t0.tier}`] || 0) + 1;
          }

          if (last.valid_strict && last.metrics) {
            const comp = isHigh ? "high" : "low";
            if (isHigh) mAgg.highN += 1;
            else mAgg.lowN += 1;

            const ev = evaluateComplexityBounds(last.metrics, comp);
            const badKeys = new Set(Object.entries(ev.checks).filter(([, v]) => !v.ok).map(([k]) => k));

            cpLbl = fmtTexInt(last.metrics.cross_product);
            if (badKeys.has("cross_product")) cpLbl = `\\textbf{${cpLbl}}`;

            feasLbl = fmtTexInt(last.metrics.feasible);
            if (badKeys.has("feasible")) feasLbl = `\\textbf{${feasLbl}}`;

            prunedLbl = `${last.metrics.pruned_pct.toFixed(1)}\\%`;
            if (badKeys.has("pruned_pct")) prunedLbl = `\\textbf{${prunedLbl}}`;

            if (badKeys.size === 0) {
              boundsLbl = "9/9";
            } else {
              const missList = Array.from(badKeys).map((k) => CODE_MAP[k] || k);
              boundsLbl = `\\textbf{${ev.passed}/${ev.total}} (${missList.join(",")})`;
              if (isHigh) mAgg.highViolRuns += 1;
              else mAgg.lowViolRuns += 1;
              for (const code of missList) {
                if (isHigh) {
                  mAgg.highCodes[code] = (mAgg.highCodes[code] || 0) + 1;
                } else {
                  mAgg.lowCodes[code] = (mAgg.lowCodes[code] || 0) + 1;
                }
              }
            }
          } else {
            if (isHigh) mAgg.highFailed += 1;
            else mAgg.lowFailed += 1;
            cpLbl = "--";
            feasLbl = "--";
            prunedLbl = "--";
            boundsLbl = last.tier ? `\\textbf{FAIL} (T${last.tier})` : "\\textbf{FAIL}";
          }
        }

        const tokLbl = `${totK.toFixed(1)}k`;
        const wallLbl = tier !== "-" ? `${Math.round(wallTot)}s [\\textbf{${tier}}]` : `${Math.round(wallTot)}s`;

        rows.push(
          [
            y,
            m.short,
            c.label,
            inK,
            outK,
            totK,
            tokLbl,
            wallT0,
            wallT1,
            wallTot,
            wallLbl,
            cpLbl,
            feasLbl,
            prunedLbl,
            boundsLbl,
            repairs,
            tier
          ].join("\t")
        );
      });
    });

    const outPath = path.join(OUT_DIR, `eval_${taskId}.txt`);
    fs.writeFileSync(outPath, `${header}\n${rows.join("\n")}\n`, "utf8");
    console.log(`Wrote ${path.relative(REPO_ROOT, outPath)} (${rows.length} rows)`);
  }

  // =========================================================================
  // 2. Summary tables for Main Figure 9
  // =========================================================================

  // 2a. summary_model_cost.txt (grouped by model: md, BASIC, SKILL mean tokens & wall time)
  const costRows = [
    ["idx", "model", "md_tok", "basic_tok", "skill_tok", "md_wall", "basic_wall", "skill_wall"].join("\t")
  ];
  activeModels.forEach((m, i) => {
    const a = agg.get(m.id);
    costRows.push(
      [
        i + 1,
        m.short,
        mean(a.mdTok).toFixed(1),
        mean(a.basicTok).toFixed(1),
        mean(a.skillTok).toFixed(1),
        mean(a.mdWall).toFixed(1),
        mean(a.basicWall).toFixed(1),
        mean(a.skillWall).toFixed(1)
      ].join("\t")
    );
  });
  fs.writeFileSync(path.join(OUT_DIR, "summary_model_cost.txt"), costRows.join("\n") + "\n", "utf8");
  console.log("Wrote figures/data/summary_model_cost.txt");

  // 2b. summary_validation.txt (BASIC vs SKILL Pass@1 % + failed tier annotations by model)
  const valRows = [
    ["idx", "model", "basic_p1", "skill_p1", "basic_note", "skill_note"].join("\t")
  ];
  activeModels.forEach((m, i) => {
    const a = agg.get(m.id);
    const bp = a.basicN ? ((100 * a.basicPass1) / a.basicN).toFixed(1) : "0.0";
    const sp = a.skillN ? ((100 * a.skillPass1) / a.skillN).toFixed(1) : "0.0";
    const tStr = formatTierSummary(a.basicTiers);
    const bNote = tStr ? `${Math.round(Number(bp))}\\% (${tStr})` : `${Math.round(Number(bp))}\\%`;
    valRows.push([i + 1, m.short, bp, sp, bNote, "100\\%"].join("\t"));
  });
  fs.writeFileSync(path.join(OUT_DIR, "summary_validation.txt"), valRows.join("\n") + "\n", "utf8");
  console.log("Wrote figures/data/summary_validation.txt");

  // 2c. summary_bounds.txt (grouped by model, low vs high: runs with >= 1 bound violation)
  const bndRows = [
    ["idx", "model", "low_pct", "high_pct", "low_runs", "high_runs", "low_note", "high_note"].join("\t")
  ];
  activeModels.forEach((m, i) => {
    const a = agg.get(m.id);
    const lp = a.lowN ? ((100 * a.lowViolRuns) / a.lowN).toFixed(1) : "0.0";
    const hp = a.highN ? ((100 * a.highViolRuns) / a.highN).toFixed(1) : "0.0";
    const lBase =
      a.lowViolRuns > 0
        ? `${a.lowViolRuns}/${a.lowN} (${formatUniqueCodes(a.lowCodes)})`
        : `0/${a.lowN}`;
    const hBase =
      a.highViolRuns > 0
        ? `${a.highViolRuns}/${a.highN} (${formatUniqueCodes(a.highCodes)})`
        : `0/${a.highN}`;
    const lNote = a.lowFailed > 0 ? `${lBase} (\\textbf{${a.lowFailed} failed})` : lBase;
    const hNote = a.highFailed > 0 ? `${hBase} (\\textbf{${a.highFailed} failed})` : hBase;
    bndRows.push([i + 1, m.short, lp, hp, a.lowViolRuns, a.highViolRuns, lNote, hNote].join("\t"));
  });
  fs.writeFileSync(path.join(OUT_DIR, "summary_bounds.txt"), bndRows.join("\n") + "\n", "utf8");
  console.log("Wrote figures/data/summary_bounds.txt");
}

main();
