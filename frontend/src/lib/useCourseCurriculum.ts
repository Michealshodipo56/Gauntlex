import { curriculum, curriculumTracks, getCurriculumStages, specialTasks, type CurriculumSubject } from "./curriculum";
import { pythonModules, pythonUnits } from "../generated/pythonCurriculum";
import { shellModules, shellUnits } from "../generated/shellCurriculum";
import { useLearningPaths } from "./useLearningPaths";

export const pythonSubjects: CurriculumSubject[] = pythonUnits.map(unit => ({
  slug: unit.slug, title: unit.title, description: unit.objective,
  language: "python", track: "Python", group: unit.moduleTitle,
  hasAudit: true, hasAutomatedTests: true, sourcePath: unit.instructionPath,
}));

const pythonStages = pythonModules.map(module => ({
  id: module.number, title: module.title, description: module.entry_requirements,
  tasks: pythonSubjects.filter(subject => subject.group === module.title),
}));
const pythonCatalog = { curriculum: pythonSubjects, curriculumTracks: ["Python"], specialTasks: [], getCurriculumStages: () => pythonStages };

// The Shell course is its own authored catalog, in the authored order. It is
// separate from the optional shell special tasks in Gauntlex Core.
export const shellSubjects: CurriculumSubject[] = shellUnits.map(unit => ({
  slug: unit.slug, title: unit.title, description: unit.objective,
  language: "shell", track: "Shell", group: unit.moduleTitle,
  hasAudit: true, hasAutomatedTests: true, sourcePath: unit.instructionPath,
}));

const shellStages = shellModules.map(module => ({
  id: module.number, title: module.title, description: module.entry_requirements,
  tasks: shellSubjects.filter(subject => subject.group === module.title),
}));
const shellCatalog = { curriculum: shellSubjects, curriculumTracks: ["Shell"], specialTasks: [], getCurriculumStages: () => shellStages };

export { taskHref } from "./taskHref";

export function useCourseCurriculum() {
  const { activePath } = useLearningPaths();
  if (activePath === "python") return pythonCatalog;
  if (activePath === "shell") return shellCatalog;
  return { curriculum, curriculumTracks, specialTasks, getCurriculumStages };
}
