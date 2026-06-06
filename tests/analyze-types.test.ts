import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(import.meta.dirname, "..");
const analyzer = join(repoRoot, "skills/type-interface-organizer/scripts/analyze-types.ts");
const fixture = join(repoRoot, "tests/fixtures/basic");
const duplicateFixture = join(repoRoot, "tests/fixtures/duplicate");

function runAnalyzer(args: string[]) {
  return execFileSync("npx", ["tsx", analyzer, ...args], {
    cwd: repoRoot,
    encoding: "utf8"
  });
}

function copyFixture(): string {
  const workDir = mkdtempSync(join(tmpdir(), "type-interface-fixture-"));
  cpSync(fixture, workDir, { recursive: true });
  return workDir;
}

function copyDuplicateFixture(): string {
  const workDir = mkdtempSync(join(tmpdir(), "type-interface-duplicate-fixture-"));
  cpSync(duplicateFixture, workDir, { recursive: true });
  return workDir;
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

  it("removes conservative duplicate internal declarations and rewrites references", () => {
    const workDir = copyDuplicateFixture();
    const markdownPath = join(workDir, "report.md");

    try {
      runAnalyzer(["--repo", workDir, "--apply", "conservative", "--out", markdownPath]);

      const usage = readFileSync(join(workDir, "src/usage.ts"), "utf8");
      expect(usage).not.toContain("type DuplicateGameSummary");
      expect(usage).toContain('const duplicateSummary: GameSummary = { id: "1", sport: "NFL" };');
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });
});

describe("analyze-types apply mode", () => {
  it("applies conservative inline replacements and leaves exported APIs unchanged", () => {
    const workDir = copyFixture();
    const markdownPath = join(workDir, "report.md");

    try {
      runAnalyzer(["--repo", workDir, "--apply", "conservative", "--out", markdownPath]);

      const usage = readFileSync(join(workDir, "src/usage.ts"), "utf8");
      expect(usage).toContain('import type { GameSummary, Sport } from "./types";');
      expect(usage).toContain('const defaultSport: Sport = "NFL";');
      expect(usage).toContain("function loadGames(sport: Sport): GameSummary[]");
      expect(usage).toContain('export function exportedLoader(sport: "NFL" | "NBA" | "MLB")');
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });
});
