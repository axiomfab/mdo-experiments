/**
 * Complexity-contract definitions and structural metrics evaluator for Section 5.2.
 *
 * Evaluates a validated `.mdo` document (plus its `mdo-cli.mjs stats --json` payload)
 * against the two-sided `low` and `high` complexity contracts.
 */

export const COMPLEXITY_BOUNDS = {
  low: {
    decisions: { min: 4, max: 5 },
    constraints: { min: 2, max: 4 },
    cross_product: { min: 16, max: 500 },
    feasible: { min: 8, max: 150 },
    pruned_pct: { min: 25, max: 80 },
    when_count: { min: 4, max: 8 },
    value_count: { min: 2, max: 4 },
    body_words: { min: 250, max: 500 },
    require_permutation: false,
    forbid_permutation: true,
    require_all_four_primitives: false
  },
  high: {
    decisions: { min: 7, max: 9 },
    constraints: { min: 7, max: 12 },
    cross_product: { min: 1000, max: 50000 },
    feasible: { min: 50, max: 2000 },
    pruned_pct: { min: 60, max: 95 },
    when_count: { min: 12, max: 18 },
    value_count: { min: 5, max: 9 },
    body_words: { min: 650, max: 1050 },
    require_permutation: true,
    forbid_permutation: false,
    require_all_four_primitives: true
  }
};

/**
 * Split `.mdo` source into `{ frontmatter, body }` (returns `frontmatter: null` if missing fences).
 */
export function splitMdoSource(rawSource) {
  const text = String(rawSource || "").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  if (lines[0]?.trim() !== "---") {
    return { frontmatter: null, body: text };
  }
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      return {
        frontmatter: lines.slice(1, i).join("\n"),
        body: lines.slice(i + 1).join("\n")
      };
    }
  }
  return { frontmatter: null, body: text };
}

/**
 * Strip fenced code blocks and inline backtick code spans so tag counts ignore literal code examples.
 */
function stripCodeRegions(mdBody) {
  const noFences = mdBody.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, "\n");
  return noFences.replace(/`[^`\n]+`/g, " ");
}

/**
 * Count prose words in a Markdown body (strips code fences and JSX tags).
 */
export function countBodyWords(mdBody) {
  const noTags = String(mdBody || "")
    .replace(/<\/?(?:Decision|Choice|Constraint|Value|When|Permutation|Item)\b[^>]*>/g, " ");
  const tokens = noTags.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

/**
 * Infer primitive type counts (`select`, `boolean`, `numeric`, `permutation`) from YAML frontmatter.
 */
export function inspectFrontmatterPrimitives(frontmatterText) {
  const counts = { select: 0, boolean: 0, numeric: 0, permutation: 0 };
  if (!frontmatterText) return counts;

  const lines = frontmatterText.split("\n");
  let inDecisions = false;
  let current = null;

  const flush = () => {
    if (!current) return;
    let t = current.explicitType;
    if (!t) {
      if (current.hasItems) t = "permutation";
      else if (current.hasNumericBounds) t = "numeric";
      else t = "select";
    }
    if (t === "choice" || t === "select") counts.select += 1;
    else if (t === "boolean") counts.boolean += 1;
    else if (t === "integer" || t === "number" || t === "numeric") counts.numeric += 1;
    else if (t === "permutation") counts.permutation += 1;
    current = null;
  };

  for (const rawLine of lines) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const indent = rawLine.match(/^ */)[0].length;
    const trimmed = rawLine.trim();

    if (indent === 0) {
      flush();
      inDecisions = trimmed.startsWith("decisions:");
      continue;
    }
    if (!inDecisions) continue;

    if (indent === 2 && /^[a-z][a-z0-9_]*\s*:/.test(trimmed)) {
      flush();
      current = {
        id: trimmed.split(":")[0].trim(),
        explicitType: null,
        hasItems: false,
        hasNumericBounds: false
      };
    } else if (indent === 4 && current) {
      const m = trimmed.match(/^([a-z_]+)\s*:\s*(.*)$/);
      if (!m) continue;
      const [, key, rawVal] = m;
      const val = rawVal.replace(/^["']|["']$/g, "").trim();
      if (key === "type") current.explicitType = val;
      if (key === "items") current.hasItems = true;
      if (key === "min" || key === "max" || key === "values") current.hasNumericBounds = true;
    }
  }
  flush();
  return counts;
}

/**
 * Measure all structural metrics of an `.mdo` document combined with `mdo-cli.mjs stats --json`.
 */
export function measureMdoMetrics(rawSource, statsObj) {
  const { frontmatter, body } = splitMdoSource(rawSource);
  const cleanBody = stripCodeRegions(body);

  const whenMatches = cleanBody.match(/<When\b[^>]*>/g) || [];
  const valueMatches = cleanBody.match(/<Value\b[^>]*>/g) || [];
  const decisionTagMatches = cleanBody.match(/<Decision\b[^>]*\/>/g) || [];
  const choiceTagMatches = cleanBody.match(/<Choice\b[^>]*\/>/g) || [];
  const permutationTagMatches = cleanBody.match(/<Permutation\b[^>]*>/g) || [];

  const primitives = inspectFrontmatterPrimitives(frontmatter);
  const crossProduct =
    typeof statsObj?.crossProductSize === "number"
      ? statsObj.crossProductSize
      : Number(statsObj?.crossProductSizeExact ?? NaN);
  const feasible = typeof statsObj?.feasibleCount?.count === "number" ? statsObj.feasibleCount.count : NaN;
  const prunedPct =
    Number.isFinite(crossProduct) && crossProduct > 0 && Number.isFinite(feasible)
      ? Math.round((1 - feasible / crossProduct) * 10000) / 100
      : NaN;

  return {
    decisions: statsObj?.decisionCount ?? null,
    constraints: statsObj?.constraintCount ?? null,
    cross_product: Number.isFinite(crossProduct) ? crossProduct : null,
    feasible: Number.isFinite(feasible) ? feasible : null,
    feasible_exact: statsObj?.feasibleCount?.exact ?? null,
    pruned_pct: Number.isFinite(prunedPct) ? prunedPct : null,
    when_count: whenMatches.length,
    value_count: valueMatches.length,
    decision_tag_count: decisionTagMatches.length,
    choice_tag_count: choiceTagMatches.length,
    permutation_tag_count: permutationTagMatches.length,
    body_words: countBodyWords(body),
    primitives
  };
}

/**
 * Check measured metrics against `COMPLEXITY_BOUNDS[level]` ("low" | "high").
 */
export function evaluateComplexityBounds(metrics, level) {
  const spec = COMPLEXITY_BOUNDS[level];
  if (!spec) {
    throw new Error(`Unknown complexity level '${level}'. Expected 'low' or 'high'.`);
  }

  const numericKeys = [
    "decisions",
    "constraints",
    "cross_product",
    "feasible",
    "pruned_pct",
    "when_count",
    "value_count",
    "body_words"
  ];

  const checks = {};
  let passed = 0;
  let total = 0;

  for (const key of numericKeys) {
    const { min, max } = spec[key];
    const actual = metrics[key];
    const ok = typeof actual === "number" && Number.isFinite(actual) && actual >= min && actual <= max;
    checks[key] = { actual, min, max, ok };
    total += 1;
    if (ok) passed += 1;
  }

  if (spec.forbid_permutation) {
    const ok = (metrics.primitives?.permutation ?? 0) === 0;
    checks.primitive_contract = {
      rule: "no_permutation",
      actual: metrics.primitives,
      ok
    };
    total += 1;
    if (ok) passed += 1;
  } else if (spec.require_all_four_primitives) {
    const p = metrics.primitives || {};
    const ok = p.select >= 1 && p.boolean >= 1 && p.numeric >= 1 && p.permutation >= 1;
    checks.primitive_contract = {
      rule: "all_four_primitives",
      actual: p,
      ok
    };
    total += 1;
    if (ok) passed += 1;
  }

  return {
    level,
    passed,
    total,
    all_passed: passed === total,
    checks
  };
}
