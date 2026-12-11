Author a **rich, tightly coupled (high-complexity)** `.mdo` specification grounded strictly in the following Data Sheet.
Model the full coupled optionality — including architectural/category choices, toggles, numeric sizing, sequencing, and cross-cutting rules from the Data Sheet — within the **two-sided complexity contract** below.

### Complexity Contract (`high`)
Your `.mdo` document must satisfy **all** lower and upper bounds below (in addition to `mdo-cli.mjs validate --strict`):
- **Decisions:** `7` to `9` decisions covering **all 4 primitive types**: `select`, `boolean`, `integer`/`number`, and `1` `permutation` (`3` to `4` items).
- **Formal constraints:** `7` to `12` constraints combining Boolean compatibility/implication rules, quantitative pseudo-Boolean budgets/thresholds from the Data Sheet, and permutation precedence (`before`/`after`) rules.
- **Cross-product cardinality** ($|\Omega_\times|$): `1,000` to `50,000`.
- **Feasible solutions** ($|S(\Phi)|$): `50` to `2,000`.
- **Constraint pruning ratio**: `60%` to `95%` pruned (richly constrained while keeping every option and `<When>` block viable under `--strict`).
- **Conditional prose blocks (`<When>`)**: `12` to `18` blocks.
- **Derived numeric summaries (`<Value>`)**: `5` to `9` tags.
- **Body word count** (prose outside YAML frontmatter): `650` to `1,050` words.
- **Grounding:** Use the exact numeric attribute values and hard constraint thresholds from the Data Sheet (do not invent conflicting numbers).

---

{{datasheet}}
