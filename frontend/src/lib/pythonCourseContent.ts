import type { PythonUnit } from "./pythonCourse";

const curriculumFiles = import.meta.glob(
  [
    "../../../python-curriculum/30-Days-Of-Python/**/*.md",
    "../../../python-curriculum/30-Days-Of-Python/**/*.py",
    "../../../python-curriculum/C1-Code-Crunch-Convos/curriculum/**/*.md",
    "../../../python-curriculum/C1-Code-Crunch-Convos/curriculum/**/*.py",
    "../../../python-curriculum/learn.python/projects/**/README.md",
    "../../../python-curriculum/learn.python/projects/**/exercise.py",
    "../../../python-curriculum/learn.python/practice/challenges/**/*.py",
    "../../../python-curriculum/python-curriculum/exercises/**/.docs/instructions.md",
    "../../../python-curriculum/python-curriculum/exercises/**/*.py",
  ],
  { query: "?raw", import: "default" },
) as Record<string, () => Promise<string>>;

export interface PythonUnitContent {
  instructions: string;
  starterCode: string;
  sourceUrl: string;
}

const fallbackStarter = `"""Work through the authored Python exercise here."""

# Run: python main.py

`;

function loaderFor(relativePath: string | null) {
  if (!relativePath) return undefined;
  return Object.entries(curriculumFiles).find(([path]) =>
    path.endsWith(`/python-curriculum/${relativePath}`),
  )?.[1];
}

export async function loadPythonUnitContent(
  unit: PythonUnit,
): Promise<PythonUnitContent> {
  const instructionLoader = loaderFor(unit.instructionPath);
  const editableLoader = loaderFor(unit.editablePath);
  const [instructions, starterCode] = await Promise.all([
    instructionLoader?.() || Promise.resolve(""),
    editableLoader?.() || Promise.resolve(fallbackStarter),
  ]);

  return {
    instructions: instructions || unit.objective,
    starterCode: starterCode || fallbackStarter,
    sourceUrl: unit.instructionUrl,
  };
}
