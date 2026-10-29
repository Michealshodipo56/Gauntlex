import {
  typescriptModules,
  typescriptUnits,
} from "../generated/typescriptCurriculum";
import type { CurriculumStatus, SavedProgress } from "./curriculum";

export type TypeScriptModule = (typeof typescriptModules)[number];
export type TypeScriptUnit = (typeof typescriptUnits)[number];

export const TYPESCRIPT_COURSE_ID = "typescript";
export const TYPESCRIPT_COURSE_NAME = "TypeScript";

const unitBySlug = new Map<string, TypeScriptUnit>(
  typescriptUnits.map((unit) => [unit.slug, unit] as const),
);

export function getTypeScriptUnit(slug: string | undefined) {
  return slug ? unitBySlug.get(slug) : undefined;
}

export function getTypeScriptModule(moduleNumber: number) {
  return typescriptModules.find((module) => module.number === moduleNumber);
}

export function getTypeScriptModuleUnits(moduleNumber: number) {
  return typescriptUnits.filter((unit) => unit.module === moduleNumber);
}

export function typeScriptTaskHref(unit: Pick<TypeScriptUnit, "slug">) {
  return `/courses/typescript/tasks/${unit.slug}`;
}

export function typeScriptUnitStatus(
  unit: Pick<TypeScriptUnit, "slug">,
  progress: SavedProgress,
): CurriculumStatus {
  if (progress.completed.includes(unit.slug)) return "completed";
  if (progress.current === unit.slug || progress.unlocked.includes(unit.slug))
    return "current";
  return "locked";
}

export function typeScriptModuleProgress(
  moduleNumber: number,
  progress: SavedProgress,
) {
  const units = getTypeScriptModuleUnits(moduleNumber);
  const completed = units.filter((unit) =>
    progress.completed.includes(unit.slug),
  ).length;
  const current = units.some(
    (unit) =>
      progress.current === unit.slug || progress.unlocked.includes(unit.slug),
  );
  return {
    completed,
    total: units.length,
    status:
      completed === units.length
        ? ("completed" as const)
        : current || completed > 0
          ? ("current" as const)
          : ("locked" as const),
  };
}

export function nextTypeScriptUnit(unit: Pick<TypeScriptUnit, "order">) {
  return (typescriptUnits as readonly TypeScriptUnit[])[unit.order];
}

export { typescriptModules, typescriptUnits };
