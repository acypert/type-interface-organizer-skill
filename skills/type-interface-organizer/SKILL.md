---
name: type-interface-organizer
description: Analyze, deduplicate, and conservatively organize TypeScript type and interface usage in a repository. Use when Codex needs to inventory TS types/interfaces, find duplicate or near-duplicate declarations, replace hardcoded inline annotations with existing named types, produce cleanup reports, or apply conservative type/interface consolidation edits.
---

# Type Interface Organizer

Use this skill for TypeScript-only repositories when the user asks to analyze, deduplicate, organize, or conservatively edit `type` and `interface` usage.

## Workflow

1. Confirm the repository root and locate `tsconfig.json`.
2. Run report mode before edits.
3. Read the markdown report and JSON summary.
4. Apply edits only when the user requested edits and the analyzer marks them conservative.
5. Run typecheck and focused tests after edits when commands are discoverable.
6. Summarize applied edits, skipped proposals, and verification results.

## Analyzer Commands

Prefer repo-local dependencies when available:

```bash
npx tsx /path/to/type-interface-organizer/scripts/analyze-types.ts --repo /path/to/repo --format markdown --out /tmp/type-report.md
npx tsx /path/to/type-interface-organizer/scripts/analyze-types.ts --repo /path/to/repo --format json --out /tmp/type-report.json
```

If the target repo does not have `tsx`, `typescript`, or `ts-morph`, use an ephemeral runner:

```bash
npm exec --yes --package tsx --package typescript --package ts-morph -- tsx /path/to/type-interface-organizer/scripts/analyze-types.ts --repo /path/to/repo --format markdown --out /tmp/type-report.md
```

Apply conservative edits only after reviewing report mode:

```bash
npx tsx /path/to/type-interface-organizer/scripts/analyze-types.ts --repo /path/to/repo --apply conservative --out /tmp/type-report.md
```

## Conservative Edit Rules

Automatically apply only:

- exact inline type annotations that match one clear importable named type
- exact duplicate internal declarations when references can be moved to one canonical declaration
- unused non-exported declarations when TypeScript symbol references agree they are unused
- import additions or updates required by those safe replacements

Propose instead of applying:

- public API changes
- near-duplicate merges
- broad interface splits
- generated file edits
- declaration file edits
- cross-package ownership changes
- complex mapped, conditional, indexed access, or inferred generic rewrites
- ambiguous cases where multiple named types match the same shape

## Verification

Before edits, check for existing typecheck failures when a typecheck command is discoverable. After edits, rerun the same command and focused tests. If no verification command exists, state that explicitly in the final response.
