import type { PythonUnit } from "./pythonCourse";

// Briefs and incomplete starters are public; acceptance checks stay on the server.
const curriculumFiles = import.meta.glob(
  [
    "../../../python-curriculum/gauntlex/*/*/README.md",
    "../../../python-curriculum/gauntlex/*/*/starter/**/*.py",
  ],
  { query: "?raw", import: "default" },
) as Record<string, () => Promise<string>>;

export interface PythonUnitContent {
  instructions: string;
  starterCode: string;
  sourceUrl: string;
}

export async function loadPythonUnitContent(unit: PythonUnit): Promise<PythonUnitContent> {
  const instructionLoader = curriculumFiles[`../../../python-curriculum/${unit.instructionPath}`];
  const editableLoader = curriculumFiles[`../../../python-curriculum/${unit.editablePath}`];
  if (!instructionLoader || !editableLoader) throw new Error("This challenge's instructions or starter could not be loaded.");
  const [instructions, starterCode] = await Promise.all([instructionLoader(), editableLoader()]);
  return { instructions, starterCode, sourceUrl: unit.instructionUrl };
}
