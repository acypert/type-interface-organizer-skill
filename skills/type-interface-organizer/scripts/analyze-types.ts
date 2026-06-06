#!/usr/bin/env tsx
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import {
  type InterfaceDeclaration,
  Node,
  Project,
  type SourceFile,
  SyntaxKind,
  type TypeAliasDeclaration,
  type TypeNode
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
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!options.repo) throw new Error("Missing required --repo <path>");
  if (!options.out) throw new Error("Missing required --out <path>");
  if (options.format !== "json" && options.format !== "markdown") throw new Error("--format must be json or markdown");
  if (options.apply && options.apply !== "conservative") throw new Error("--apply only supports conservative");

  return options as CliOptions;
}

function projectTsconfig(options: CliOptions): string | undefined {
  const configured = options.tsconfig ?? resolve(options.repo, "tsconfig.json");
  return existsSync(configured) ? configured : undefined;
}

function createProject(options: CliOptions): Project {
  const tsconfig = projectTsconfig(options);
  const project = tsconfig
    ? new Project({ tsConfigFilePath: tsconfig, skipAddingFilesFromTsConfig: false })
    : new Project({ compilerOptions: { strict: true, allowJs: false } });

  if (!tsconfig) {
    project.addSourceFilesAtPaths(`${options.repo.replace(/\\/g, "/")}/**/*.{ts,tsx}`);
  }

  return project;
}

function isIgnoredSourceFile(sourceFile: SourceFile, options: CliOptions): boolean {
  const filePath = sourceFile.getFilePath();
  if (!options.includeDts && filePath.endsWith(".d.ts")) return true;
  if (!options.includeGenerated && /(^|\/)(node_modules|dist|build|coverage|\.next|__generated__)(\/|$)/.test(filePath)) return true;
  if (!options.includeGenerated && /generated/i.test(filePath)) return true;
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

  if (Node.isParenthesizedTypeNode(node)) {
    return normalizeTypeNode(node.getTypeNode());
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
  const isTypeAlias = Node.isTypeAliasDeclaration(node);
  const kind = isTypeAlias ? "type" : "interface";
  const normalized = isTypeAlias ? normalizeTypeNode(node.getTypeNode()) : normalizeInterface(node);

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
  for (const ancestor of node.getAncestors()) {
    if (
      (Node.isFunctionDeclaration(ancestor) ||
        Node.isVariableStatement(ancestor) ||
        Node.isClassDeclaration(ancestor) ||
        Node.isInterfaceDeclaration(ancestor) ||
        Node.isTypeAliasDeclaration(ancestor)) &&
      ancestor.isExported()
    ) {
      return true;
    }
  }

  return false;
}

function position(node: Node): { line: number; column: number } {
  const start = node.getStart();
  const pos = node.getSourceFile().getLineAndColumnAtPos(start);
  return { line: pos.line, column: pos.column };
}

function candidateInlineTypeNodes(sourceFile: SourceFile): TypeNode[] {
  const candidates = new Set<TypeNode>();
  for (const node of sourceFile.getDescendants()) {
    if (!Node.isTypeNode(node)) continue;
    if (
      !Node.isUnionTypeNode(node) &&
      !Node.isArrayTypeNode(node) &&
      !Node.isTypeLiteral(node) &&
      !Node.isParenthesizedTypeNode(node)
    ) {
      continue;
    }
    if (node.getFirstAncestorByKind(SyntaxKind.TypeAliasDeclaration)) continue;
    if (node.getFirstAncestorByKind(SyntaxKind.InterfaceDeclaration)) continue;
    candidates.add(node);
  }

  return [...candidates];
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
    for (const typeNode of candidateInlineTypeNodes(sourceFile)) {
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
      tsconfig: projectTsconfig(options),
      declarationCount: declarations.length,
      inlineExactMatchCount: inlineMatches.exact.length,
      safeInlineEditCount: inlineMatches.exact.filter((match) => match.safeToApply).length
    },
    declarations,
    duplicateDeclarations: findDuplicates(declarations),
    inlineMatches
  };
}

function importPath(fromFile: SourceFile, toFilePath: string): string {
  let path = relative(dirname(fromFile.getFilePath()), toFilePath).replace(/\\/g, "/");
  path = path.replace(/\.(tsx?|jsx?)$/, "");
  return path.startsWith(".") ? path : `./${path}`;
}

function ensureTypeImport(sourceFile: SourceFile, typeName: string, targetFilePath: string): void {
  if (sourceFile.getFilePath() === targetFilePath) return;

  const moduleSpecifier = importPath(sourceFile, targetFilePath);
  const existing = sourceFile.getImportDeclaration(
    (declaration) => declaration.getModuleSpecifierValue() === moduleSpecifier
  );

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

function findTypeNodeForMatch(sourceFile: SourceFile, match: InlineMatchRecord): TypeNode | undefined {
  return candidateInlineTypeNodes(sourceFile).find((node) => {
    const pos = position(node);
    return pos.line === match.line && pos.column === match.column && compact(node.getText()) === match.inlineText;
  });
}

function applyConservativeInlineEdits(project: Project, report: AnalyzerReport): number {
  const safeMatches = report.inlineMatches.exact.filter((match) => match.safeToApply);
  let edits = 0;

  const byFile = new Map<string, InlineMatchRecord[]>();
  for (const match of safeMatches) {
    const matches = byFile.get(match.filePath) ?? [];
    matches.push(match);
    byFile.set(match.filePath, matches);
  }

  for (const [filePath, matches] of byFile.entries()) {
    const sourceFile = project.getSourceFileOrThrow(filePath);
    const importsToAdd = new Map<string, Set<string>>();
    const sortedMatches = [...matches].sort((left, right) => right.line - left.line || right.column - left.column);

    for (const match of sortedMatches) {
      const node = findTypeNodeForMatch(sourceFile, match);
      if (!node) continue;

      node.replaceWithText(match.canonicalName);
      edits += 1;

      const typeNames = importsToAdd.get(match.canonicalFilePath) ?? new Set<string>();
      typeNames.add(match.canonicalName);
      importsToAdd.set(match.canonicalFilePath, typeNames);
    }

    for (const [targetFilePath, typeNames] of importsToAdd.entries()) {
      for (const typeName of typeNames) {
        ensureTypeImport(sourceFile, typeName, targetFilePath);
      }
    }
  }

  if (edits > 0) {
    project.saveSync();
  }

  return edits;
}

function declarationNodeForRecord(
  project: Project,
  declaration: NamedTypeRecord
): TypeAliasDeclaration | InterfaceDeclaration | undefined {
  const sourceFile = project.getSourceFileOrThrow(declaration.filePath);
  return declaration.kind === "type"
    ? sourceFile.getTypeAlias(declaration.name)
    : sourceFile.getInterface(declaration.name);
}

function replaceDuplicateReferences(
  duplicateNode: TypeAliasDeclaration | InterfaceDeclaration,
  canonical: NamedTypeRecord
): void {
  for (const reference of duplicateNode.findReferencesAsNodes()) {
    if (reference.getFirstAncestor((ancestor) => ancestor === duplicateNode)) continue;

    const referenceFile = reference.getSourceFile();
    reference.replaceWithText(canonical.name);
    ensureTypeImport(referenceFile, canonical.name, canonical.filePath);
  }
}

function applyConservativeDuplicateDeclarationEdits(project: Project, report: AnalyzerReport): number {
  let edits = 0;

  for (const group of report.duplicateDeclarations) {
    const exportedCanonicals = group.declarations.filter((declaration) => declaration.exported);
    if (exportedCanonicals.length !== 1) continue;

    const [canonical] = exportedCanonicals;
    for (const duplicate of group.declarations) {
      if (duplicate.id === canonical.id || duplicate.exported) continue;

      const duplicateNode = declarationNodeForRecord(project, duplicate);
      if (!duplicateNode) continue;

      replaceDuplicateReferences(duplicateNode, canonical);
      duplicateNode.remove();
      edits += 1;
    }
  }

  if (edits > 0) {
    project.saveSync();
  }

  return edits;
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

  if (report.inlineMatches.ambiguous.length > 0) {
    lines.push("### Ambiguous Matches", "");
    for (const match of report.inlineMatches.ambiguous) {
      lines.push(`- \`${match.inlineText}\` at ${match.filePath}:${match.line} matches multiple declarations: ${match.canonicalName}.`);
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
  const project = createProject(options);
  const declarations = collectDeclarations(project, options);
  const inlineMatches = collectInlineMatches(project, options, declarations);
  const report: AnalyzerReport = {
    summary: {
      repo: options.repo,
      tsconfig: projectTsconfig(options),
      declarationCount: declarations.length,
      inlineExactMatchCount: inlineMatches.exact.length,
      safeInlineEditCount: inlineMatches.exact.filter((match) => match.safeToApply).length
    },
    declarations,
    duplicateDeclarations: findDuplicates(declarations),
    inlineMatches
  };

  if (options.apply === "conservative") {
    applyConservativeInlineEdits(project, report);
    applyConservativeDuplicateDeclarationEdits(project, report);
  }

  writeReport(options, report);
}

main();
