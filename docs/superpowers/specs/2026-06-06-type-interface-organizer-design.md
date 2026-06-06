# Type Interface Organizer Skill Design

Date: 2026-06-06

## Goal

Create a lightweight Codex skill named `type-interface-organizer` for TypeScript repositories. The skill analyzes `type` and `interface` definitions, finds duplicates and hardcoded inline type annotations, organizes the findings into a refactor plan, and can apply conservative edits when explicitly requested.

The default posture is analysis-first. Edits are allowed, but only when they are mechanically safe and preserve existing public contracts.

## Scope

In scope:

- TypeScript repositories using `.ts` and `.tsx` files.
- Type and interface declaration inventory.
- Exact duplicate declaration detection.
- Near-duplicate declaration reporting.
- Unused internal type and interface detection.
- Public versus internal type classification.
- Inline hardcoded type detection where an existing named type can be reused.
- Conservative edit application after an analysis pass.
- Import updates needed by conservative replacements.
- Post-edit typecheck or test verification when discoverable.

Out of scope for v1:

- Non-TypeScript languages.
- GraphQL, OpenAPI, Zod, Prisma, JSON Schema, or generated schema ecosystems as first-class inputs.
- Automated public API redesign.
- Automated broad interface splitting.
- Automated cross-package type consolidation unless the target repo structure makes it mechanically safe.
- Automated rewrites of complex mapped, conditional, indexed access, or inferred generic types.

## Skill Shape

The skill should be concise and script-assisted:

```text
type-interface-organizer/
├── SKILL.md
├── package.json
├── agents/
│   └── openai.yaml
└── scripts/
    └── analyze-types.ts
```

`SKILL.md` contains the workflow, edit policy, verification requirements, and report interpretation guidance.

`scripts/analyze-types.ts` performs deterministic TypeScript AST analysis and emits both markdown and JSON artifacts. The script should use a TypeScript-aware parser, preferably `ts-morph`, and should respect the repository `tsconfig.json` when available.

## Trigger Wording

The skill description should trigger for requests like:

- Analyze TypeScript types and interfaces.
- Deduplicate interfaces in this repo.
- Organize repeated TypeScript type definitions.
- Replace hardcoded union types with existing named types.
- Clean up duplicated TS type/interface declarations.
- Apply conservative type/interface consolidation edits.

## Analyzer Responsibilities

The analyzer should collect:

- `type` declarations.
- `interface` declarations.
- Export status and public API indicators.
- File path and package or workspace boundary if discoverable.
- Imports and references.
- Inline annotations in function parameters, return types, variables, class members, React props, callbacks, overloads, and generic constraints.
- Structural signatures for exact matching.
- Normalized literal unions, primitive unions, object type literals, array forms, and callback shapes.

The analyzer should ignore common generated and vendor paths by default, including:

- `node_modules/`
- `dist/`
- `build/`
- `.next/`
- `coverage/`
- generated files with clear generated-file markers
- `.d.ts` files unless the user explicitly includes them

## Inline Hardcoded Type Normalization

The skill must identify repeated inline type annotations that duplicate an existing named type.

Example:

```ts
type Sport = "NFL" | "NBA" | "MLB";

function loadGames(sport: "NFL" | "NBA" | "MLB") {}
const selected: "NFL" | "NBA" | "MLB" = "NFL";
```

Conservative replacement:

```ts
function loadGames(sport: Sport) {}
const selected: Sport = "NFL";
```

Automatic replacement is allowed when:

- The inline type is an exact normalized match for one clear existing named type.
- The named type is importable from the edited file.
- Replacing the inline annotation does not require changing public API ownership.
- The target type is not generated and is not in an ignored path.
- The replacement does not conflict with an existing local symbol.

The analyzer must propose, not apply, when:

- Multiple named types match the same inline shape.
- The inline shape is a near-match rather than an exact match.
- The inline shape is intentionally narrower than the named type.
- The named type is not exported but would need to cross a file boundary.
- The edit touches an exported API surface and the repo does not clearly treat that named type as public.
- The type expression uses complex mapped, conditional, indexed access, or inferred generic behavior.

## Edit Policy

The default edit policy is conservative.

Allowed conservative edits:

- Replace exact duplicate internal inline annotations with a single existing named type.
- Remove exact duplicate internal declarations after updating references to the canonical declaration.
- Remove unused non-exported declarations when diagnostics and reference analysis agree they are unused.
- Consolidate obvious duplicate aliases or interfaces when one canonical internal type exists.
- Add or update imports required by the above edits.

Proposal-only edits:

- Near-duplicate consolidation.
- Public API changes.
- Broad interface splitting.
- Cross-package ownership changes.
- Generated or declaration-file changes.
- Renames that affect external consumers.
- Rewrites that require domain judgment.

Before applying edits, Codex must run the analyzer in report mode and review the planned changes. After applying edits, Codex must run repo typecheck and tests when discoverable, or clearly state why verification was not available.

## Script Interface

Initial CLI:

```bash
scripts/analyze-types.ts --repo <path> --format markdown --out <path>
scripts/analyze-types.ts --repo <path> --format json --out <path>
scripts/analyze-types.ts --repo <path> --apply conservative --out <path>
```

Optional useful flags:

```bash
--tsconfig <path>
--include-dts
--include-generated
--dry-run
--changed-files-only
--max-proposals <number>
```

Report artifacts should be written under a caller-provided output path. The skill should prefer repo-local durable output only when the user asks for it; otherwise use temporary or working files.

## Report Format

The markdown report should include:

- Executive summary.
- Repo and tsconfig used.
- Exact duplicate declarations.
- Inline type normalization opportunities.
- Unused internal declarations.
- Near-duplicate declarations.
- Broad or overloaded interfaces.
- Public API types that need caution.
- Conservative edits that can be applied.
- Proposal-only edits needing user review.
- Verification commands discovered.

Inline normalization section example:

```md
## Inline Type Normalization

### Exact Matches
- `"NFL" | "NBA" | "MLB"` appears in 7 places and matches `Sport`.
  - Apply: replace 5 internal annotations.
  - Propose: 2 exported API annotations need review.

### Near Matches
- `"NFL" | "NBA"` resembles `Sport` but omits `"MLB"`.
  - Proposal: decide whether this is intentionally narrower or should use `Sport`.
```

The JSON report should include stable machine-readable fields for declarations, inline matches, proposed edits, skipped edits, changed files, and verification hints.

## Error Handling

The skill should stop before edits when:

- No TypeScript config or source files can be found.
- The TypeScript project cannot be parsed enough to build a useful declaration inventory.
- The analyzer finds ambiguous canonical type choices for all requested edits.
- Existing typecheck failures make safe before/after comparison impossible, unless the user explicitly accepts that limitation.

The skill may still produce a report when parsing is partial, but it must clearly label incomplete analysis and avoid applying edits based on incomplete symbol data.

## Verification

Before edits:

- Discover package manager and scripts from repo files.
- Prefer existing typecheck commands.
- Capture whether the repo has baseline type errors.

After edits:

- Run TypeScript diagnostics or the repo typecheck script when available.
- Run focused tests when changed files map to obvious tests.
- Run broader tests only when the blast radius justifies it.
- Summarize changed files, applied edits, skipped proposals, and remaining verification risk.

## Implementation Plan Preview

Implementation should proceed in small steps:

1. Scaffold `type-interface-organizer` with `SKILL.md`, `agents/openai.yaml`, and `scripts/`.
2. Implement analyzer report mode for declarations and inline literal unions.
3. Add conservative apply mode for exact inline type replacements and import updates.
4. Add exact duplicate declaration consolidation.
5. Add unused internal declaration reporting and conservative removal.
6. Validate the skill folder and test the analyzer on a small fixture repo.

## Implementation Decisions

- Default install target: user-local `~/.agents/skills/type-interface-organizer`, because this is a generic user-authored skill. Use `~/.codex/skills` only when the user explicitly asks for a Codex-home install.
- Runner strategy: keep the repository lightweight and do not commit `node_modules`. Include a small runtime `package.json` inside the skill, and let `install.sh` install `tsx`, `typescript`, and `ts-morph` into the target skill directory so installed copies can resolve their dependencies.
- Validation fixtures: do not ship bulky fixtures inside the skill. Create a small temporary TypeScript fixture repo during validation, then remove or leave it only under the current workspace `work/` directory.
