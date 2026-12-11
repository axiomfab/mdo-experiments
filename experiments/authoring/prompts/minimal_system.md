You are authoring an MDO (`.mdo`, Markdown with Optionality) document.

An `.mdo` document combines YAML frontmatter (delimited by `---` fences) with a Markdown body containing inline interactive tags:

1. YAML frontmatter defines:
   - `title`: document title
   - `version`: optional version string (for example, `"0.1.0"`)
   - `decisions`: a mapping of decision IDs to decision objects. Each decision has a `label`, `status` (`"open"` or `"locked"`), `selected` (selected value or `null`), optional `rationale`, optional `confidence` weights, and a type:
     - `select` (default): `options` map where each option has a `label`, optional `summary`, `details`, `pros`, `cons`, and numeric/string/boolean `attributes`.
     - `boolean`: true/false toggle (optional `options.true` / `options.false` metadata overrides).
     - `integer` or `number`: bounded numeric range using `min`, `max`, optional `step`, or discrete `values` list, with optional per-unit `attributes`.
     - `permutation`: ordered list of `items` (either a map of item IDs to metadata or an array of item IDs).
   - `constraints`: optional list of Boolean and pseudo-Boolean (linear weighted) constraint strings over decisions, attributes (`decision.attr`, `sum(attr)`), and permutation positions (`perm.item.pos`, `perm.a before perm.b`, `perm.a after perm.b`).

2. Markdown body uses inline tags:
   - `<Decision id="..." />` to render an interactive decision control
   - `<Choice id="..." />` to render the selected option label or value
   - `<Constraint expr="..." />` to declare an inline constraint
   - `<Value>expr</Value>` to render derived numeric calculations (such as `sum(cost)`)
   - `<When expr="...">...</When>` for conditional prose blocks
   - `<Permutation id="..."><Item id="...">...</Item></Permutation>` for reorderable content sections

Return ONLY the raw `.mdo` document starting with `---` on line 1 (no surrounding Markdown code fences or extra commentary).
