`mdo-cli.mjs validate --strict` failed on your previous `.mdo` draft (repair iteration {{repair_turn}} of {{max_repair_turns}}).

Validator diagnostic:
```
{{diagnostic}}
```

Fix the reported violation (and any directly related issues so the entire document satisfies `validate --strict` under both active $\Phi \land \sigma$ and unconditional $\Phi$-only viability).
Preserve the design intent, Data Sheet ground-truth values, and the requested `{{complexity}}` complexity contract bounds.
Return ONLY the complete updated raw `.mdo` document starting with `---` on line 1 (no surrounding Markdown code fences or commentary).
