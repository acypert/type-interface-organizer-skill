# Type Interface Organizer Skill

Codex skill for analyzing, deduplicating, and conservatively organizing TypeScript `type` and `interface` usage across a repository.

The planned skill will:

- inventory TypeScript type and interface declarations
- detect exact and near-duplicate declarations
- find hardcoded inline types that duplicate existing named types
- propose safe consolidation plans
- apply conservative edits when explicitly requested
- verify changes with available typecheck and test commands

Design and implementation planning live under `docs/superpowers/`.

## Install

```bash
./install.sh
```

Default install target is `~/.agents/skills/type-interface-organizer`. Pass a path to install elsewhere:

```bash
./install.sh ~/.codex/skills
```

Start a new Codex session after installation so the skill metadata is reloaded.

## Validate

```bash
npm test
npm run typecheck
npm run validate:skill
```

## Analyzer

Report mode:

```bash
cd skills/type-interface-organizer
npm install --omit=dev
npx tsx scripts/analyze-types.ts --repo /path/to/typescript-repo --format markdown --out /tmp/type-report.md
```

Conservative apply mode:

```bash
cd skills/type-interface-organizer
npx tsx scripts/analyze-types.ts --repo /path/to/typescript-repo --apply conservative --out /tmp/type-report.md
```
