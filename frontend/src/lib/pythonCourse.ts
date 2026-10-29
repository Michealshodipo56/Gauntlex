import { pythonModules, pythonUnits } from "../generated/pythonCurriculum";
import type { CurriculumStatus, SavedProgress } from "./curriculum";

export type PythonModule = (typeof pythonModules)[number];
export type PythonUnit = (typeof pythonUnits)[number];

export const PYTHON_COURSE_ID = "python";
export const PYTHON_COURSE_NAME = "Python";

const unitBySlug = new Map<string, PythonUnit>(
  pythonUnits.map((unit) => [unit.slug, unit] as const),
);

export function getPythonUnit(slug: string | undefined) {
  return slug ? unitBySlug.get(slug) : undefined;
}

export function getPythonModule(moduleNumber: number) {
  return pythonModules.find((module) => module.number === moduleNumber);
}

export function getPythonModuleUnits(moduleNumber: number) {
  return pythonUnits.filter((unit) => unit.module === moduleNumber);
}

export function pythonTaskHref(unit: Pick<PythonUnit, "slug">) {
  return `/courses/python/tasks/${unit.slug}`;
}

export function pythonUnitStatus(
  unit: Pick<PythonUnit, "slug">,
  progress: SavedProgress,
): CurriculumStatus {
  if (progress.completed.includes(unit.slug)) return "completed";
  if (progress.current === unit.slug || progress.unlocked.includes(unit.slug))
    return "current";
  return "locked";
}

export function pythonModuleProgress(
  moduleNumber: number,
  progress: SavedProgress,
) {
  const units = getPythonModuleUnits(moduleNumber);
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

export function nextPythonUnit(unit: Pick<PythonUnit, "order">) {
  return (pythonUnits as readonly PythonUnit[])[unit.order];
}

export { pythonModules, pythonUnits };
