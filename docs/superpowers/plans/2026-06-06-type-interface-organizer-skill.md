# Type Interface Organizer Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and validate a lightweight Codex skill that analyzes TypeScript type/interface usage, reports duplicates and hardcoded inline types, and applies conservative safe edits.

**Architecture:** Package the skill under `skills/type-interface-organizer/` and keep deterministic AST work in one bundled analyzer script. Use repo-level Node tooling only for tests and validation; the installed skill remains a small `SKILL.md`, `agents/openai.yaml`, and script bundle.

**Tech Stack:** Codex skill metadata, TypeScript, `ts-morph`, `tsx`, Vitest, Bash install script.

---

## File Structure

- Create `package.json`: repo-level scripts and dev dependencies for analyzer tests.
- Create `.gitignore`: ignore local dependencies, build outputs, temporary reports, and validation fixtures.
- Create `install.sh`: copy `skills/type-interface-organizer` into the target skill root.
- Create `skills/type-interface-organizer/SKILL.md`: workflow, analyzer usage, conservative edit policy, and verification rules.
- Create `skills/type-interface-organizer/package.json`: runtime dependencies for installed skill copies.
- Create `skills/type-interface-organizer/agents/openai.yaml`: UI metadata for the skill.
- Create `skills/type-interface-organizer/scripts/analyze-types.ts`: TypeScript AST analyzer and conservative apply engine.
- Create `tests/analyze-types.test.ts`: regression tests for report mode and conservative inline replacement.
- Create `tests/fixtures/basic/tsconfig.json`: fixture TypeScript config.
- Create `tests/fixtures/basic/src/types.ts`: fixture canonical named types.
- Create `tests/fixtures/basic/src/usage.ts`: fixture hardcoded inline type usage.

### Task 1: Repository Tooling and Skill Scaffold

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `install.sh`
- Create: `skills/type-interface-organizer/SKILL.md`
- Create: `skills/type-interface-organizer/agents/openai.yaml`

- [ ] **Step 1: Run the system skill initializer**

Run:

```bash
/Users/cypera/.codex/skills/.system/skill-creator/scripts/init_skill.py type-interface-organizer \
  --path skills \
  --resources scripts \
  --interface display_name="Type Interface Organizer" \
  --interface short_description="Analyze and conservatively organize TypeScript types and interfaces." \
  --interface default_prompt="Analyze this TypeScript repo for duplicated type/interface declarations and hardcoded inline types, then propose conservative cleanup edits."
```

Expected: `skills/type-interface-organizer/SKILL.md`, `skills/type-interface-organizer/agents/openai.yaml`, and `skills/type-interface-organizer/scripts/` exist.

- [ ] **Step 2: Create repo tooling**

Write `package.json`:

```json
{
  "name": "type-interface-organizer-skill",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "validate:skill": "/Users/cypera/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/type-interface-organizer"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "ts-morph": "^25.0.0",
    "tsx": "^4.20.0",
    "typescript": "^5.8.0",
    "vitest": "^3.2.0"
  }
}
```

Write `.gitignore`:

```gitignore
node_modules/
coverage/
dist/
*.log
.DS_Store
work/
tmp/
*.type-report.json
*.type-report.md
```

Write `install.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
target_root="${1:-${CODEX_SKILLS_HOME:-$HOME/.agents/skills}}"
target_dir="$target_root/type-interface-organizer"

mkdir -p "$target_root"
rm -rf "$target_dir"
cp -R "$repo_root/skills/type-interface-organizer" "$target_dir"

if command -v npm >/dev/null 2>&1; then
  npm install --omit=dev --prefix "$target_dir" --silent
else
  echo "npm was not found; install runtime dependencies in $target_dir before running the analyzer."
fi

echo "Installed type-interface-organizer to $target_dir"
echo "Start a new Codex session to make the skill visible."
```

Run:

```bash
chmod +x install.sh
npm install
```

Expected: dependencies install and `package-lock.json` is created.

- [ ] **Step 3: Replace the generated skill body**

Write `skills/type-interface-organizer/SKILL.md`:

```markdown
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

From an installed skill directory:

```bash
cd /path/to/type-interface-organizer
npx tsx scripts/analyze-types.ts --repo /path/to/repo --format markdown --out /tmp/type-report.md
npx tsx scripts/analyze-types.ts --repo /path/to/repo --format json --out /tmp/type-report.json
```

If the skill was copied without `install.sh`, install its runtime dependencies first:

```bash
cd /path/to/type-interface-organizer
npm install --omit=dev
```

Apply conservative edits only after reviewing report mode:

```bash
cd /path/to/type-interface-organizer
npx tsx scripts/analyze-types.ts --repo /path/to/repo --apply conservative --out /tmp/type-report.md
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
```

- [ ] **Step 4: Validate and commit scaffold**

Run:

```bash
npm run validate:skill
git add package.json package-lock.json .gitignore install.sh skills/type-interface-organizer
git commit -m "feat: scaffold type interface organizer skill"
```

Expected: skill validation passes and the scaffold commit is created.

### Task 2: Analyzer Report Mode for Declarations and Inline Types

**Files:**
- Create: `tests/fixtures/basic/tsconfig.json`
- Create: `tests/fixtures/basic/src/types.ts`
- Create: `tests/fixtures/basic/src/usage.ts`
- Create: `tests/analyze-types.test.ts`
- Modify: `skills/type-interface-organizer/scripts/analyze-types.ts`

- [ ] **Step 1: Add fixture files**

Write `tests/fixtures/basic/tsconfig.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx"]
}
```

Write `tests/fixtures/basic/src/types.ts`:

```ts
export type Sport = "NFL" | "NBA" | "MLB";

export interface GameSummary {
  id: string;
  sport: Sport;
}

interface InternalDuplicate {
  id: string;
  sport: Sport;
}
```

Write `tests/fixtures/basic/src/usage.ts`:

```ts
import type { GameSummary } from "./types";

const defaultSport: "NFL" | "NBA" | "MLB" = "NFL";

function loadGames(sport: "MLB" | "NBA" | "NFL"): GameSummary[] {
  return [{ id: "1", sport }];
}

export function exportedLoader(sport: "NFL" | "NBA" | "MLB"): GameSummary[] {
  return loadGames(sport);
}

type LocalGame = {
  id: string;
  sport: "NFL" | "NBA" | "MLB";
};

export const first: LocalGame = { id: "1", sport: defaultSport };
```

- [ ] **Step 2: Add failing report tests**

Write `tests/analyze-types.test.ts`:

```ts
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(import.meta.dirname, "..");
const analyzer = join(repoRoot, "skills/type-interface-organizer/scripts/analyze-types.ts");
const fixture = join(repoRoot, "tests/fixtures/basic");

function runAnalyzer(args: string[]) {
  return execFileSync("npx", ["tsx", analyzer, ...args], {
    cwd: repoRoot,
    encoding: "utf8"
  });
}

describe("analyze-types report mode", () => {
  it("reports named declarations and inline exact matches", () => {
    const outDir = mkdtempSync(join(tmpdir(), "type-interface-report-"));
    const jsonPath = join(outDir, "report.json");

    try {
      runAnalyzer(["--repo", fixture, "--format", "json", "--out", jsonPath]);
      const report = JSON.parse(readFileSync(jsonPath, "utf8"));

      expect(report.summary.declarationCount).toBeGreaterThanOrEqual(3);
      expect(report.inlineMatches.exact).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            canonicalName: "Sport",
            inlineText: expect.stringContaining("NFL")
          })
        ])
      );
      expect(report.inlineMatches.exact.some((match: { safeToApply: boolean }) => match.safeToApply)).toBe(true);
      expect(report.inlineMatches.exact.some((match: { reason: string }) => match.reason.includes("exported API"))).toBe(true);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });

  it("writes a markdown report with inline normalization guidance", () => {
    const outDir = mkdtempSync(join(tmpdir(), "type-interface-report-"));
    const markdownPath = join(outDir, "report.md");

    try {
      runAnalyzer(["--repo", fixture, "--format", "markdown", "--out", markdownPath]);
      const report = readFileSync(markdownPath, "utf8");

      expect(report).toContain("# Type Interface Organizer Report");
      expect(report).toContain("## Inline Type Normalization");
      expect(report).toContain("Sport");
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
```

Run:

```bash
npm test
```

Expected: tests fail because the analyzer is still the generated template.

- [ ] **Step 3: Implement report mode**

Write `skills/type-interface-organizer/scripts/analyze-types.ts` with these exported responsibilities:

```ts
#!/usr/bin/env tsx
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import {
  InterfaceDeclaration,
  Node,
  Project,
  SourceFile,
  SyntaxKind,
  TypeAliasDeclaration,
  TypeNode
} from "ts-morph";

type OutputFormat = "json" | "markdown";
type ApplyMode = "conservative";

interface CliOptions {
  repo: string;
  tsconfig?: string;
  format: OutputFormat;
  out: string;
  apply?: ApplyMode;
  includeDts: boolean;
  includeGenerated: boolean;
}

interface NamedTypeRecord {
  id: string;
  name: string;
  kind: "type" | "interface";
  filePath: string;
  exported: boolean;
  normalized: string;
  text: string;
}

interface InlineMatchRecord {
  filePath: string;
  line: number;
  column: number;
  inlineText: string;
  normalized: string;
  canonicalName: string;
  canonicalFilePath: string;
  safeToApply: boolean;
  reason: string;
}

interface AnalyzerReport {
  summary: {
    repo: string;
    tsconfig?: string;
    declarationCount: number;
    inlineExactMatchCount: number;
    safeInlineEditCount: number;
  };
  declarations: NamedTypeRecord[];
  duplicateDeclarations: Array<{ normalized: string; declarations: NamedTypeRecord[] }>;
  inlineMatches: {
    exact: InlineMatchRecord[];
    ambiguous: InlineMatchRecord[];
  };
}

function parseArgs(argv: string[]): CliOptions {
  const options: Partial<CliOptions> = {
    format: "markdown",
    includeDts: false,
    includeGenerated: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = argv[index + 1];

    if (arg === "--repo") {
      options.repo = resolve(value);
      index += 1;
    } else if (arg === "--tsconfig") {
      options.tsconfig = resolve(value);
      index += 1;
    } else if (arg === "--format") {
      options.format = value as OutputFormat;
      index += 1;
    } else if (arg === "--out") {
      options.out = resolve(value);
      index += 1;
    } else if (arg === "--apply") {
      options.apply = value as ApplyMode;
      index += 1;
    } else if (arg === "--include-dts") {
      options.includeDts = true;
    } else if (arg === "--include-generated") {
      options.includeGenerated = true;
    }
  }

  if (!options.repo) throw new Error("Missing required --repo <path>");
  if (!options.out) throw new Error("Missing required --out <path>");
  if (options.format !== "json" && options.format !== "markdown") throw new Error("--format must be json or markdown");
  if (options.apply && options.apply !== "conservative") throw new Error("--apply only supports conservative");

  return options as CliOptions;
}

function createProject(options: CliOptions): Project {
  const tsconfig = options.tsconfig ?? resolve(options.repo, "tsconfig.json");
  return new Project({
    tsConfigFilePath: tsconfig,
    skipAddingFilesFromTsConfig: false
  });
}

function isIgnoredSourceFile(sourceFile: SourceFile, options: CliOptions): boolean {
  const filePath = sourceFile.getFilePath();
  if (!options.includeDts && filePath.endsWith(".d.ts")) return true;
  if (!options.includeGenerated && /generated|__generated__|node_modules|dist|build|coverage|\.next/.test(filePath)) return true;
  return false;
}

function compact(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function normalizeTypeNode(node: TypeNode | undefined): string {
  if (!node) return "";

  if (Node.isUnionTypeNode(node)) {
    return node.getTypeNodes().map(normalizeTypeNode).sort().join(" | ");
  }

  if (Node.isArrayTypeNode(node)) {
    return `${normalizeTypeNode(node.getElementTypeNode())}[]`;
  }

  if (Node.isTypeLiteral(node)) {
    return node.getMembers().map((member) => compact(member.getText())).sort().join("; ");
  }

  return compact(node.getText());
}

function normalizeInterface(node: InterfaceDeclaration): string {
  return node.getMembers().map((member) => compact(member.getText())).sort().join("; ");
}

function declarationRecord(node: TypeAliasDeclaration | InterfaceDeclaration): NamedTypeRecord {
  const sourceFile = node.getSourceFile();
  const kind = Node.isTypeAliasDeclaration(node) ? "type" : "interface";
  const normalized = kind === "type" ? normalizeTypeNode(node.getTypeNode()) : normalizeInterface(node);

  return {
    id: `${sourceFile.getFilePath()}#${node.getName()}`,
    name: node.getName(),
    kind,
    filePath: sourceFile.getFilePath(),
    exported: node.isExported(),
    normalized,
    text: compact(node.getText())
  };
}

function collectDeclarations(project: Project, options: CliOptions): NamedTypeRecord[] {
  return project
    .getSourceFiles()
    .filter((sourceFile) => !isIgnoredSourceFile(sourceFile, options))
    .flatMap((sourceFile) => [
      ...sourceFile.getTypeAliases().map(declarationRecord),
      ...sourceFile.getInterfaces().map(declarationRecord)
    ])
    .filter((record) => record.normalized.length > 0);
}

function isExportedApiNode(node: Node): boolean {
  const statement = node.getFirstAncestor((ancestor) => Node.isStatement(ancestor));
  return Boolean(statement && "isExported" in statement && typeof statement.isExported === "function" && statement.isExported());
}

function position(node: Node): { line: number; column: number } {
  const start = node.getStart();
  const pos = node.getSourceFile().getLineAndColumnAtPos(start);
  return { line: pos.line, column: pos.column };
}

function collectInlineMatches(project: Project, options: CliOptions, declarations: NamedTypeRecord[]): AnalyzerReport["inlineMatches"] {
  const byNormalized = new Map<string, NamedTypeRecord[]>();
  for (const declaration of declarations) {
    const current = byNormalized.get(declaration.normalized) ?? [];
    current.push(declaration);
    byNormalized.set(declaration.normalized, current);
  }

  const exact: InlineMatchRecord[] = [];
  const ambiguous: InlineMatchRecord[] = [];

  for (const sourceFile of project.getSourceFiles().filter((file) => !isIgnoredSourceFile(file, options))) {
    const typeNodes = sourceFile.getDescendantsOfKind(SyntaxKind.TypeLiteral)
      .concat(sourceFile.getDescendantsOfKind(SyntaxKind.UnionType))
      .concat(sourceFile.getDescendantsOfKind(SyntaxKind.ArrayType));

    for (const typeNode of typeNodes) {
      if (typeNode.getFirstAncestorByKind(SyntaxKind.TypeAliasDeclaration)) continue;
      if (typeNode.getFirstAncestorByKind(SyntaxKind.InterfaceDeclaration)) continue;

      const normalized = normalizeTypeNode(typeNode);
      const matches = byNormalized.get(normalized) ?? [];
      if (matches.length === 0) continue;

      const pos = position(typeNode);
      const base = {
        filePath: sourceFile.getFilePath(),
        line: pos.line,
        column: pos.column,
        inlineText: compact(typeNode.getText()),
        normalized
      };

      if (matches.length > 1) {
        ambiguous.push({
          ...base,
          canonicalName: matches.map((match) => match.name).join(", "),
          canonicalFilePath: matches.map((match) => match.filePath).join(", "),
          safeToApply: false,
          reason: "multiple named types match this inline shape"
        });
        continue;
      }

      const [match] = matches;
      const sameFile = match.filePath === sourceFile.getFilePath();
      const exportSafe = sameFile || match.exported;
      const publicApi = isExportedApiNode(typeNode);
      exact.push({
        ...base,
        canonicalName: match.name,
        canonicalFilePath: match.filePath,
        safeToApply: exportSafe && !publicApi,
        reason: !exportSafe
          ? "canonical type is not exported"
          : publicApi
            ? "exported API annotation requires review"
            : "exact match can use canonical named type"
      });
    }
  }

  return { exact, ambiguous };
}

function findDuplicates(declarations: NamedTypeRecord[]): AnalyzerReport["duplicateDeclarations"] {
  const byNormalized = new Map<string, NamedTypeRecord[]>();
  for (const declaration of declarations) {
    const current = byNormalized.get(declaration.normalized) ?? [];
    current.push(declaration);
    byNormalized.set(declaration.normalized, current);
  }

  return Array.from(byNormalized.entries())
    .filter(([, records]) => records.length > 1)
    .map(([normalized, records]) => ({ normalized, declarations: records }));
}

function analyze(options: CliOptions): AnalyzerReport {
  const project = createProject(options);
  const declarations = collectDeclarations(project, options);
  const inlineMatches = collectInlineMatches(project, options, declarations);

  return {
    summary: {
      repo: options.repo,
      tsconfig: options.tsconfig ?? resolve(options.repo, "tsconfig.json"),
      declarationCount: declarations.length,
      inlineExactMatchCount: inlineMatches.exact.length,
      safeInlineEditCount: inlineMatches.exact.filter((match) => match.safeToApply).length
    },
    declarations,
    duplicateDeclarations: findDuplicates(declarations),
    inlineMatches
  };
}

function renderMarkdown(report: AnalyzerReport): string {
  const lines = [
    "# Type Interface Organizer Report",
    "",
    "## Summary",
    "",
    `- Repo: ${report.summary.repo}`,
    `- TypeScript config: ${report.summary.tsconfig ?? "not found"}`,
    `- Declarations: ${report.summary.declarationCount}`,
    `- Inline exact matches: ${report.summary.inlineExactMatchCount}`,
    `- Conservative inline edits: ${report.summary.safeInlineEditCount}`,
    "",
    "## Inline Type Normalization",
    ""
  ];

  if (report.inlineMatches.exact.length === 0) {
    lines.push("No exact inline matches found.", "");
  } else {
    for (const match of report.inlineMatches.exact) {
      lines.push(`- \`${match.inlineText}\` at ${match.filePath}:${match.line} matches \`${match.canonicalName}\`.`);
      lines.push(`  - ${match.safeToApply ? "Apply" : "Propose"}: ${match.reason}`);
    }
    lines.push("");
  }

  lines.push("## Exact Duplicate Declarations", "");
  if (report.duplicateDeclarations.length === 0) {
    lines.push("No exact duplicate declarations found.", "");
  } else {
    for (const duplicate of report.duplicateDeclarations) {
      lines.push(`- \`${duplicate.normalized}\``);
      for (const declaration of duplicate.declarations) {
        lines.push(`  - \`${declaration.name}\` in ${declaration.filePath}`);
      }
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}

function writeReport(options: CliOptions, report: AnalyzerReport): void {
  mkdirSync(dirname(options.out), { recursive: true });
  const output = options.format === "json" ? JSON.stringify(report, null, 2) : renderMarkdown(report);
  writeFileSync(options.out, output);
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const report = analyze(options);
  writeReport(options, report);
}

main();
```

- [ ] **Step 4: Run report tests and commit**

Run:

```bash
npm test
npm run typecheck
git add skills/type-interface-organizer/scripts/analyze-types.ts tests package.json package-lock.json
git commit -m "feat: report duplicate and inline TypeScript types"
```

Expected: report tests and typecheck pass, then commit succeeds.

### Task 3: Conservative Inline Type Apply Mode

**Files:**
- Modify: `skills/type-interface-organizer/scripts/analyze-types.ts`
- Modify: `tests/analyze-types.test.ts`

- [ ] **Step 1: Add failing apply test**

Append this test to `tests/analyze-types.test.ts`:

```ts
it("applies conservative inline replacements and leaves exported APIs unchanged", () => {
  const workDir = mkdtempSync(join(tmpdir(), "type-interface-apply-"));

  try {
    execFileSync("cp", ["-R", `${fixture}/.`, workDir]);
    const markdownPath = join(workDir, "report.md");

    runAnalyzer(["--repo", workDir, "--apply", "conservative", "--out", markdownPath]);

    const usage = readFileSync(join(workDir, "src/usage.ts"), "utf8");
    expect(usage).toContain('import type { GameSummary, Sport } from "./types";');
    expect(usage).toContain("const defaultSport: Sport = \"NFL\";");
    expect(usage).toContain("function loadGames(sport: Sport): GameSummary[]");
    expect(usage).toContain('export function exportedLoader(sport: "NFL" | "NBA" | "MLB")');
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});
```

Run:

```bash
npm test
```

Expected: the new apply test fails because apply mode does not edit files yet.

- [ ] **Step 2: Implement conservative inline replacements**

Modify `skills/type-interface-organizer/scripts/analyze-types.ts`:

```ts
function importPath(fromFile: SourceFile, toFilePath: string): string {
  let path = relative(dirname(fromFile.getFilePath()), toFilePath).replace(/\\/g, "/");
  path = path.replace(/\.(tsx?|jsx?)$/, "");
  return path.startsWith(".") ? path : `./${path}`;
}

function ensureTypeImport(sourceFile: SourceFile, typeName: string, targetFilePath: string): void {
  if (sourceFile.getFilePath() === targetFilePath) return;
  const moduleSpecifier = importPath(sourceFile, targetFilePath);
  const existing = sourceFile.getImportDeclaration((declaration) => declaration.getModuleSpecifierValue() === moduleSpecifier);

  if (existing) {
    const names = existing.getNamedImports().map((named) => named.getName());
    if (!names.includes(typeName)) {
      existing.addNamedImport(typeName);
    }
    existing.setIsTypeOnly(true);
    return;
  }

  sourceFile.addImportDeclaration({
    isTypeOnly: true,
    moduleSpecifier,
    namedImports: [typeName]
  });
}

function applyConservativeInlineEdits(project: Project, options: CliOptions, report: AnalyzerReport): number {
  let edits = 0;
  const safeMatches = report.inlineMatches.exact.filter((match) => match.safeToApply);

  for (const match of safeMatches) {
    const sourceFile = project.getSourceFileOrThrow(match.filePath);
    const nodes = sourceFile
      .getDescendants()
      .filter((node): node is TypeNode => Node.isTypeNode(node))
      .filter((node) => node.getStartLineNumber() === match.line)
      .filter((node) => compact(node.getText()) === match.inlineText);

    const node = nodes[0];
    if (!node) continue;

    ensureTypeImport(sourceFile, match.canonicalName, match.canonicalFilePath);
    node.replaceWithText(match.canonicalName);
    edits += 1;
  }

  if (edits > 0) {
    project.saveSync();
  }

  return edits;
}
```

Then update `main()` so apply mode runs after analysis and before the final report write:

```ts
function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const project = createProject(options);
  const declarations = collectDeclarations(project, options);
  const inlineMatches = collectInlineMatches(project, options, declarations);
  const report: AnalyzerReport = {
    summary: {
      repo: options.repo,
      tsconfig: options.tsconfig ?? resolve(options.repo, "tsconfig.json"),
      declarationCount: declarations.length,
      inlineExactMatchCount: inlineMatches.exact.length,
      safeInlineEditCount: inlineMatches.exact.filter((match) => match.safeToApply).length
    },
    declarations,
    duplicateDeclarations: findDuplicates(declarations),
    inlineMatches
  };

  if (options.apply === "conservative") {
    applyConservativeInlineEdits(project, options, report);
  }

  writeReport(options, report);
}
```

- [ ] **Step 3: Run tests and commit**

Run:

```bash
npm test
npm run typecheck
git add skills/type-interface-organizer/scripts/analyze-types.ts tests/analyze-types.test.ts
git commit -m "feat: apply conservative inline type replacements"
```

Expected: report and apply tests pass, typecheck passes, then commit succeeds.

### Task 4: Exact Duplicate Declaration Reporting and Conservative Removal

**Files:**
- Modify: `tests/fixtures/basic/src/usage.ts`
- Modify: `tests/analyze-types.test.ts`
- Modify: `skills/type-interface-organizer/scripts/analyze-types.ts`

- [ ] **Step 1: Extend fixture with an internal duplicate declaration**

Append to `tests/fixtures/basic/src/usage.ts`:

```ts
type DuplicateGameSummary = {
  id: string;
  sport: Sport;
};

const duplicateSummary: DuplicateGameSummary = first;
```

- [ ] **Step 2: Add failing duplicate-removal assertion**

Extend the apply test in `tests/analyze-types.test.ts`:

```ts
expect(usage).not.toContain("type DuplicateGameSummary");
expect(usage).toContain("const duplicateSummary: GameSummary = first;");
```

Run:

```bash
npm test
```

Expected: test fails because duplicate declarations are only reported.

- [ ] **Step 3: Implement same-file safe duplicate removal**

Modify `skills/type-interface-organizer/scripts/analyze-types.ts` to add:

```ts
function applySameFileDuplicateRemoval(project: Project, report: AnalyzerReport): number {
  let edits = 0;

  for (const group of report.duplicateDeclarations) {
    const exportedCanonical = group.declarations.find((declaration) => declaration.exported);
    if (!exportedCanonical) continue;

    for (const duplicate of group.declarations) {
      if (duplicate.id === exportedCanonical.id || duplicate.exported) continue;
      const sourceFile = project.getSourceFileOrThrow(duplicate.filePath);
      const declaration =
        sourceFile.getTypeAlias(duplicate.name) ??
        sourceFile.getInterface(duplicate.name);
      if (!declaration) continue;

      const references = declaration.findReferencesAsNodes();
      for (const reference of references) {
        if (reference.getSourceFile().getFilePath() !== sourceFile.getFilePath()) continue;
        reference.replaceWithText(exportedCanonical.name);
      }

      if (sourceFile.getFilePath() !== exportedCanonical.filePath) {
        ensureTypeImport(sourceFile, exportedCanonical.name, exportedCanonical.filePath);
      }

      declaration.remove();
      edits += 1;
    }
  }

  if (edits > 0) {
    project.saveSync();
  }

  return edits;
}
```

Update apply mode to call `applySameFileDuplicateRemoval(project, report)` after inline edits.

- [ ] **Step 4: Run tests and commit**

Run:

```bash
npm test
npm run typecheck
git add skills/type-interface-organizer/scripts/analyze-types.ts tests
git commit -m "feat: remove conservative duplicate type declarations"
```

Expected: tests and typecheck pass, then commit succeeds.

### Task 5: Skill Validation, Install Verification, and Public Push

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-06-06-type-interface-organizer-design.md`

- [ ] **Step 1: Add usage and install notes to README**

Append to `README.md`:

```markdown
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
```

- [ ] **Step 2: Run full validation**

Run:

```bash
npm test
npm run typecheck
npm run validate:skill
./install.sh /tmp/type-interface-organizer-skill-test
test -f /tmp/type-interface-organizer-skill-test/type-interface-organizer/SKILL.md
```

Expected: tests, typecheck, skill validation, and temporary install check all pass.

- [ ] **Step 3: Commit final docs and validation polish**

Run:

```bash
git add README.md docs/superpowers/specs/2026-06-06-type-interface-organizer-design.md
git commit -m "docs: document type interface organizer usage"
```

Expected: docs commit succeeds, or Git reports no changes if README already contained the usage section.

- [ ] **Step 4: Push public repository**

Run:

```bash
gh repo create acypert/type-interface-organizer-skill --public --source=. --remote=origin --push
git remote -v
```

Expected: public repo exists at `https://github.com/acypert/type-interface-organizer-skill`, `origin` is configured, and `main` is pushed.

## Self-Review Checklist

- The plan covers skill scaffold, analyzer report mode, inline hardcoded type normalization, conservative apply mode, duplicate declaration handling, validation, install, and public push.
- No generated, declaration-file, public API, near-duplicate, or ambiguous edit is auto-applied.
- The first analyzer test proves report mode finds `Sport` from hardcoded inline unions.
- The apply test proves internal annotations are replaced and exported API annotations are left unchanged.
- The final validation runs tests, typecheck, skill validation, and a temporary install check.
