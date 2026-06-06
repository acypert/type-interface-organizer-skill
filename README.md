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

