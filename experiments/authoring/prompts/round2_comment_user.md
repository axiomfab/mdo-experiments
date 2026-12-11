A human reviewer inspected your `.mdo` document in MDO Explorer, locked one settled decision (`status: locked`), and left an unresolved review comment (`resolved: false`) in the frontmatter `comments:` array.

Current `.mdo` document:
{{document}}

Revision instructions:
1. Preserve EVERY `status: locked` decision strictly unchanged (keep `status: locked` and keep its exact `selected` value untouched).
2. Address the unresolved comment in `comments:` thoroughly in the `.mdo` frontmatter and body (while keeping the entire design space strictly valid and non-degenerate under `mdo-cli.mjs validate --strict`: every option satisfiable, every numeric decision with >= 2 feasible values, no pre-pinned permutation, no dead or tautological `<When>` guard, and zero conflicts).
3. Keep the comment object in frontmatter `comments:` (with the same `id` and `target`) and mark it `resolved: true`.
4. Return ONLY the complete updated raw `.mdo` document starting with `---` on line 1 (no surrounding Markdown code fences or commentary).
