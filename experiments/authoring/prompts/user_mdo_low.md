Author a **compact (low-complexity)** `.mdo` specification grounded strictly in the following Data Sheet.
Select the highest-leverage core forks and binding rules from the Data Sheet while fixing secondary details cleanly in prose so the resulting design space stays within the **two-sided complexity contract** below.

### Complexity Contract (`low`)
Your `.mdo` document must satisfy **all** lower and upper bounds below (in addition to `mdo-cli.mjs validate --strict`):
- **Decisions:** `4` to `5` decisions (`select` and `boolean`, plus at most `1` `integer`/`number`; **do not** include a `permutation` decision).
- **Formal constraints:** `2` to `4` constraints (combining at least `1` Boolean compatibility/implication rule and at least `1` quantitative budget/threshold constraint using attributes from the Data Sheet).
- **Cross-product cardinality** ($|\Omega_\times|$): `16` to `500`.
- **Feasible solutions** ($|S(\Phi)|$): `8` to `150`.
- **Constraint pruning ratio**: `25%` to `80%` pruned (neither trivial nor over-constrained).
- **Conditional prose blocks (`<When>`)**: `4` to `8` blocks.
- **Derived numeric summaries (`<Value>`)**: `2` to `4` tags.
- **Body word count** (prose outside YAML frontmatter): `250` to `500` words.
- **Grounding:** Use the exact numeric attribute values and hard constraint thresholds from the Data Sheet (do not invent conflicting numbers).

---

{{datasheet}}
