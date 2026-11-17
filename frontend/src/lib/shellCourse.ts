import { shellModules, shellUnits } from "../generated/shellCurriculum";
import type { CurriculumStatus, SavedProgress } from "./curriculum";

export type ShellModule = (typeof shellModules)[number];
export type ShellUnit = (typeof shellUnits)[number];

export const SHELL_COURSE_ID = "shell";
export const SHELL_COURSE_NAME = "Shell";

const unitBySlug = new Map<string, ShellUnit>(
  shellUnits.map((unit) => [unit.slug, unit] as const),
);

export function getShellUnit(slug: string | undefined) {
  return slug ? unitBySlug.get(slug) : undefined;
}

export function getShellModuleUnits(moduleNumber: number) {
  return shellUnits.filter((unit) => unit.module === moduleNumber);
}

export function shellTaskHref(unit: Pick<ShellUnit, "slug">) {
  return `/courses/shell/tasks/${unit.slug}`;
}

/** The reason a task is withheld, or "" when it is available. */
export function shellGateReason(
  unit: Pick<ShellUnit, "slug" | "gated" | "gateReason">,
  progress?: Pick<SavedProgress, "gated">,
) {
  const server = progress?.gated?.[unit.slug];
  if (server !== undefined) return server || "This task is not available yet.";
  return unit.gated ? unit.gateReason || "This task is not available yet." : "";
}

// Status mirrors the server: only the server decides what is unlocked. A
// withheld task is never shown as playable, whatever the local catalog says.
export function shellUnitStatus(
  unit: Pick<ShellUnit, "slug" | "gated" | "gateReason">,
  progress: SavedProgress,
): CurriculumStatus {
  if (progress.completed.includes(unit.slug)) return "completed";
  if (shellGateReason(unit, progress)) return "locked";
  if (progress.submitted.includes(unit.slug)) return "auditing";
  if (progress.current === unit.slug || progress.unlocked.includes(unit.slug))
    return "current";
  return "locked";
}

export function shellModuleProgress(moduleNumber: number, progress: SavedProgress) {
  const units = getShellModuleUnits(moduleNumber).filter(
    (unit) => !shellGateReason(unit, progress),
  );
  const completed = units.filter((unit) => progress.completed.includes(unit.slug)).length;
  const current = units.some(
    (unit) => progress.current === unit.slug || progress.unlocked.includes(unit.slug),
  );
  return {
    completed,
    total: units.length,
    status:
      units.length > 0 && completed === units.length
        ? ("completed" as const)
        : current || completed > 0
          ? ("current" as const)
          : ("locked" as const),
  };
}

/** The task after `unit` in the authored order, or undefined for the last one. */
export function nextShellUnit(unit: Pick<ShellUnit, "order">) {
  return (shellUnits as readonly ShellUnit[])[unit.order];
}

export function previousShellUnit(unit: Pick<ShellUnit, "order">) {
  return (shellUnits as readonly ShellUnit[])[unit.order - 2];
}

export type ShellBriefTab = "Description" | "Requirements" | "Tips" | "Example";

// Shell briefs use bold section labels (**Description**, **Requirements**, ...)
// rather than markdown headings. Labels inside fenced code are content.
export function shellBriefSections(markdown: string): Record<ShellBriefTab, string> {
  const sections: Record<ShellBriefTab, string[]> = {
    Description: [],
    Requirements: [],
    Tips: [],
    Example: [],
  };
  let current: ShellBriefTab = "Description";
  let fence = "";
  for (const line of markdown.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (marker) fence = fence ? "" : marker[1][0];
    if (!fence && /^# /.test(line)) continue;
    const label = !fence && line.match(/^\*\*(Description|Requirements|Tips|Examples?)\*\*\s*$/);
    if (label) {
      current = label[1].startsWith("Example") ? "Example" : (label[1] as ShellBriefTab);
      continue;
    }
    // "How to approach it" is part of the authored guidance for the Tips tab.
    if (!fence && /^\*\*How to approach it:?\*\*/.test(line)) current = "Tips";
    sections[current].push(line);
  }
  return Object.fromEntries(
    Object.entries(sections).map(([key, lines]) => [key, lines.join("\n").trim()]),
  ) as Record<ShellBriefTab, string>;
}

export { shellModules, shellUnits };
