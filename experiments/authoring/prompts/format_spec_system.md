# MDO Format Specification (`.mdo`)

You are authoring an MDO (`.mdo`, Markdown with Optionality) document.

An `.mdo` document consists of a **YAML frontmatter** block delimited by `---` fences starting on line 1, followed by a **Markdown body** with inline interactive tags.

## 1. YAML Frontmatter Schema

- `title` *(required)*: document title string.
- `version` *(optional)*: version string (e.g., `"0.1.0"`).
- `decisions` *(required)*: mapping of `<decisionId>` to decision definitions. Each decision object supports:
  - `label` *(required)*: human-readable label string.
  - `type` *(optional)*: `"select"` (default), `"boolean"`, `"integer"`, `"number"`, or `"permutation"`.
  - `status` *(required)*: `"open"` or `"locked"`.
  - `selected` *(required)*: active value or `null` (must be non-null when `status: "locked"`).
  - `rationale` *(optional)*: explanation string.
  - `confidence` *(optional)*: weight map (`<optionId>: <number>`) for `select`/`boolean`, or list of `{ order: [...], weight: <number> }` for `permutation`.
  - **Primitive-specific fields:**
    - `select`: `options` mapping (`>= 2` entries), each with `label` and optional `summary`, `details` (`string[]`), `pros` (`string[]`), `cons` (`string[]`), and `attributes` (map of attribute name to finite number, string, or boolean).
    - `boolean`: optional `options` with `true` / `false` entries carrying `summary`, `details`, `pros`, `cons`, `attributes`.
    - `integer` / `number`: either `min`, `max`, optional `step`, **or** discrete `values: [n1, n2, ...]`, plus optional per-unit `attributes`.
    - `permutation`: `items` (either a list of item IDs `[a, b, c]` or a map of item IDs to `{ label, summary?, details?, pros?, cons?, attributes?, pinned? }`).
- `constraints` *(optional)*: list of Boolean and pseudo-Boolean (weighted linear) formula strings.
- `comments` *(optional)*: list of `{ id, target, text, resolved?, quote?, author?, created_at? }`.

## 2. Constraint & Expression Grammar

- Comparisons: `<decisionId> == <optionId>`, `<decisionId> != <optionId>`, and numeric comparisons `<=`, `<`, `>=`, `>`, `==`, `!=`.
- Boolean connectives: `!`, `&&`, `||`, `=>`, `<=>`, and parentheses `(...)`.
- Arithmetic & aggregates: `+`, `-`, `*`, numeric literals, numeric decision variables, `<decisionId>.<attr>`, `sum(<attr>)`.
- Permutation predicates: `<permId>.<item>.pos`, `pos(<permId>.<item>)`, `<permId>.<a> before <permId>.<b>`, `<permId>.<a> after <permId>.<b>`, `<permId>.<item>.<attr>`.

## 3. Markdown Body Tags

- `<Decision id="<decisionId>" />` — inline interactive control for a decision (self-closing).
- `<Choice id="<decisionId>" />` — renders the currently selected option label, numeric value, or permutation order (self-closing).
- `<Constraint expr="<formula>" />` — declares an inline constraint in the body (self-closing).
- `<Value><expr></Value>` (or `<Value expr="<expr>" />`, optional `format="..."`) — renders a live-computed expression supporting `+`, `-`, `*`, `/`, `sum(<attr>)`, and `<decisionId>.<attr>`.
- `<When expr="<formula>">...</When>` — conditional Markdown block included when `<formula>` holds.
- `<Permutation id="<decisionId>"><Item id="<itemId>">...</Item></Permutation>` — reorderable Markdown sections matching `decisions.<id>.items`.

Return ONLY the raw `.mdo` document starting with `---` on line 1 (no surrounding Markdown code fences or extra commentary).
