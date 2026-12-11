/**
 * Deterministic Tier 1-6 diagnostic error classifier aligned with Table `tab:error_taxonomy`
 * in `sections/04_mdo_format.tex` and the bundled `mdo-cli.mjs` pipeline stages.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

export const TIER_LABELS = Object.freeze({
  1: "File & envelope",
  2: "YAML lexing & indentation",
  3: "Decision & metadata schema",
  4: "Body tag syntax & nesting",
  5: "Cross-references & expression typing",
  6: "Satisfiability, viability & convergence"
});

export function resolveMdoCliPath() {
  if (process.env.MDO_CLI_PATH && fs.existsSync(process.env.MDO_CLI_PATH)) {
    return path.resolve(process.env.MDO_CLI_PATH);
  }
  const homeCandidate = path.join(
    os.homedir(),
    ".gemini",
    "config",
    "plugins",
    "mdo",
    "skills",
    "mdo",
    "scripts",
    "mdo-cli.mjs"
  );
  if (fs.existsSync(homeCandidate)) {
    return homeCandidate;
  }
  throw new Error(
    `Unable to locate mdo-cli.mjs. Set MDO_CLI_PATH or install the MDO plugin (checked: ${homeCandidate}).`
  );
}

export function getMdoCliFingerprint(cliPath = resolveMdoCliPath()) {
  const buf = fs.readFileSync(cliPath);
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  const pluginJsonPath = path.resolve(path.dirname(cliPath), "..", "..", "..", "plugin.json");
  let pluginVersion = "unknown";
  if (fs.existsSync(pluginJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(pluginJsonPath, "utf8"));
      if (parsed && typeof parsed.version === "string") {
        pluginVersion = parsed.version;
      }
    } catch {
      // ignore
    }
  }
  return {
    cliPath,
    sha256,
    sizeBytes: buf.length,
    pluginVersion,
    nodeVersion: process.version
  };
}

/**
 * Extract the primary `CRITICAL: ...` line from mdo-cli stderr/stdout.
 */
export function extractCriticalMessage(stderrOrStdout) {
  if (!stderrOrStdout || typeof stderrOrStdout !== "string") {
    return "";
  }
  const lines = stderrOrStdout.split(/\r?\n/);
  // Prefer the actual Error/TypeError message line over Node's source-code snippet preview
  for (const line of lines) {
    const m = line.match(/^(?:[A-Za-z]*Error:\s*)(CRITICAL:.*)$/);
    if (m) return m[1].trim();
  }
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("CRITICAL:")) return trimmed;
  }
  for (const line of lines) {
    const idx = line.indexOf("CRITICAL:");
    if (idx !== -1 && !line.includes("throw new ")) {
      return line.slice(idx).trim();
    }
  }
  return lines.find((l) => l.trim().length > 0)?.trim() || "";
}

/**
 * Classify a `CRITICAL:` diagnostic from `mdo-cli.mjs validate --strict` into:
 * - tier: 1..6 (matching `tab:error_taxonomy`)
 * - tierLabel: human-readable tier name
 * - subkind: granular failure category (especially for Tier 6 strict Phi checks)
 */
export function classifyDiagnostic(rawOutput) {
  const msg = extractCriticalMessage(rawOutput);
  const full = String(rawOutput || "");

  // --- Tier 6: Satisfiability, viability & convergence gates ---
  if (msg.startsWith("CRITICAL: Strict validation failed")) {
    if (/is unconditionally dead under global constraints/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_dead_option", message: msg };
    }
    if (/collapses to a single feasible value/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_singleton_numeric", message: msg };
    }
    if (/is unconditionally pinned to a single ordering/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_pinned_permutation", message: msg };
    }
    if (/unconditionally pinned to position|without an explicit 'pinned'/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_undeclared_pinned_item", message: msg };
    }
    if (/is unconditionally dead \(always false/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_dead_when", message: msg };
    }
    if (/is unconditionally tautological \(always true/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_tautological_when", message: msg };
    }
    if (/Global constraints are unsatisfiable/i.test(msg)) {
      return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "phi_unsatisfiable", message: msg };
    }
    return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "active_conflict_or_unsat", message: msg };
  }
  if (/No valid assignment satisfies all constraints|Cannot materialize|Cannot compile/i.test(msg)) {
    return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "convergence_gate", message: msg };
  }

  // --- Tier 1: File & envelope ---
  if (
    /must start with a '---' YAML frontmatter fence on line 1/i.test(msg) ||
    /frontmatter is missing its closing '---' fence/i.test(msg) ||
    /frontmatter cannot be empty/i.test(msg) ||
    /frontmatter root must be a key-value mapping/i.test(msg) ||
    /rawSource must be a non-empty string/i.test(msg) ||
    /Unsupported document file extension/i.test(msg) ||
    /Input document file does not exist/i.test(msg)
  ) {
    return { tier: 1, tierLabel: TIER_LABELS[1], subkind: "file_envelope", message: msg };
  }

  // --- Tier 2: YAML lexing & indentation ---
  if (/^CRITICAL:\s*Frontmatter line \d+:/i.test(msg)) {
    let subkind = "yaml_syntax";
    if (/Tabs are forbidden/i.test(msg)) subkind = "yaml_tabs";
    else if (/indentation/i.test(msg)) subkind = "yaml_indentation";
    else if (/has no value or nested block/i.test(msg)) subkind = "yaml_dangling_key";
    else if (/Unquoted string contains ': '/i.test(msg)) subkind = "yaml_unquoted_colon";
    else if (/Duplicate/i.test(msg)) subkind = "yaml_duplicate_key";
    else if (/quote/i.test(msg)) subkind = "yaml_quote";
    else if (/inline (array|mapping|object)/i.test(msg)) subkind = "yaml_inline_collection";
    return { tier: 2, tierLabel: TIER_LABELS[2], subkind, message: msg };
  }

  // --- Tier 4: Body tag syntax & nesting (remark-decisions) ---
  if (
    /^CRITICAL:\s*Body line \d+:/i.test(msg) &&
    /(self-closing|double-quoted|attribute|closing tag|unclosed|mismatched|nested <Permutation>|orphaned <Item>|inline <Permutation>|format=|Unsupported <Value> format|tag <|must not be self-closing|must be self-closing|unsupported attribute|invalid <Value)/i.test(
      msg
    )
  ) {
    return { tier: 4, tierLabel: TIER_LABELS[4], subkind: "body_tag_syntax", message: msg };
  }
  if (
    /(must be self-closing|must NOT be self-closing|Unclosed <(When|Permutation|Item|Value)|Unexpected closing (tag|<\/?(When|Permutation|Item|Value)>)|Nested <Permutation>|Orphaned <Item>|inline <Permutation>|Invalid <Value|must use double-quoted|Unsupported attribute|Duplicate attribute)/i.test(
      msg
    )
  ) {
    return { tier: 4, tierLabel: TIER_LABELS[4], subkind: "body_tag_syntax", message: msg };
  }

  // --- Tier 5: Cross-references & expression typing ---
  if (
    /(Constraint |<When |<Value |expression |Unknown decision|unknown decision|Unknown option|unknown option|Unknown item|unknown item|references undeclared|references unknown|missing attribute|non-numeric attribute|attribute '.*' (is missing|must be)|division by zero|straddles zero|denominator|non-linear|chained comparison|quoted option|Expected comparison|Unexpected token|Unterminated expression|Empty expression|missing <Item>|duplicate <Item>|does not match items|unindexed|out-of-range|position .* out of range|before|after|cannot be compared|is not a permutation|is not a numeric|is not a select|not declared in frontmatter|Pseudo-Boolean decimal precision)/i.test(
      msg
    )
  ) {
    let subkind = "expr_or_xref";
    if (/Pseudo-Boolean decimal precision/i.test(msg)) subkind = "pb_decimal_precision";
    else if (/attribute/i.test(msg)) subkind = "attribute_totality_or_type";
    else if (/denominator|zero/i.test(msg)) subkind = "value_zero_denominator";
    else if (/unknown|undeclared|not declared|not defined/i.test(msg)) subkind = "unknown_reference";
    else if (/<Item>|items/i.test(msg)) subkind = "permutation_item_coverage";
    else if (/non-linear|product|quotient/i.test(msg)) subkind = "nonlinear_constraint";
    else if (/token|syntax|parse|quote|chained|Expected/i.test(msg)) subkind = "expr_syntax";
    return { tier: 5, tierLabel: TIER_LABELS[5], subkind, message: msg };
  }

  // --- Tier 3: Decision & metadata schema ---
  if (
    /(Invalid decision ID|Invalid option ID|Invalid item ID|Invalid attribute|frontmatter\.|metadata\.|decisions\.|must match \/\^\[a-z\]|at least 2|at least two|single-option|status.*locked|selected.*null|confidence|permutation.*items|reserved.*pos|step|min.*max|values.*mutually exclusive|options.*forbidden|title|version|comments|pros|cons|details|summary|rationale|label)/i.test(
      msg
    )
  ) {
    let subkind = "schema_violation";
    if (/Invalid (decision|option|item|attribute) ID|must match \/\^\[a-z\]/i.test(msg)) subkind = "schema_identifier";
    else if (/locked.*selected|selected.*locked/i.test(msg)) subkind = "schema_locked_null";
    else if (/confidence/i.test(msg)) subkind = "schema_confidence";
    else if (/at least 2|at least two|single/i.test(msg)) subkind = "schema_min_domain";
    else if (/min|max|step|values/i.test(msg)) subkind = "schema_numeric_bounds";
    else if (/permutation|items|pos/i.test(msg)) subkind = "schema_permutation";
    else if (/comments/i.test(msg)) subkind = "schema_comments";
    return { tier: 3, tierLabel: TIER_LABELS[3], subkind, message: msg };
  }

  // Fallback: inspect mdo-cli.mjs stack-trace line ranges if present
  const stackMatch = full.match(/mdo-cli\.mjs:(\d+):/);
  if (stackMatch) {
    const ln = Number(stackMatch[1]);
    if (ln >= 34960 && ln < 35090) return { tier: 1, tierLabel: TIER_LABELS[1], subkind: "file_loader", message: msg };
    if (ln >= 13540 && ln < 13694) return { tier: 1, tierLabel: TIER_LABELS[1], subkind: "frontmatter_envelope", message: msg };
    if (ln >= 12981 && ln < 13540) return { tier: 2, tierLabel: TIER_LABELS[2], subkind: "yaml_lexer", message: msg };
    if (ln >= 21225 && ln < 22012) return { tier: 3, tierLabel: TIER_LABELS[3], subkind: "schema", message: msg };
    if (ln >= 20310 && ln < 21225) return { tier: 4, tierLabel: TIER_LABELS[4], subkind: "remark_decisions", message: msg };
    if ((ln >= 18552 && ln < 20310) || (ln >= 22012 && ln < 25560)) {
      return { tier: 5, tierLabel: TIER_LABELS[5], subkind: "expr_graph", message: msg };
    }
    if (ln >= 13694 && ln < 18552) {
      // Distinguish sat-solver parser/typing (Tier 5) vs viability/solve (Tier 6)
      if (ln >= 17845) {
        return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "strict_viability", message: msg };
      }
      return { tier: 5, tierLabel: TIER_LABELS[5], subkind: "sat_expr_compile", message: msg };
    }
    if (ln >= 35090) return { tier: 6, tierLabel: TIER_LABELS[6], subkind: "cli_gate", message: msg };
  }

  return { tier: 5, tierLabel: TIER_LABELS[5], subkind: "unclassified", message: msg || full.slice(0, 200) };
}

/**
 * Execute `mdo-cli.mjs` synchronously and capture timing, exit code, stdout, stderr.
 */
export function runMdoCli(args, cliPath = resolveMdoCliPath()) {
  const start = performance.now();
  const proc = spawnSync(process.execPath, [cliPath, ...args], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true
  });
  const wallMs = Math.round((performance.now() - start) * 100) / 100;
  return {
    ok: proc.status === 0,
    exitCode: proc.status ?? -1,
    stdout: (proc.stdout || "").trim(),
    stderr: (proc.stderr || "").trim(),
    wallMs
  };
}
