import { curriculum, curriculumTracks, getCurriculumStages, specialTasks, type CurriculumSubject } from "./curriculum";
import { pythonModules, pythonUnits } from "../generated/pythonCurriculum";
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

export function taskHref(slug: string) {
  return slug.startsWith("python-") ? `/courses/python/tasks/${slug}` : `/tasks/${slug}`;
}

export function useCourseCurriculum() {
  const { activePath } = useLearningPaths();
  return activePath === "python"
    ? pythonCatalog
    : { curriculum, curriculumTracks, specialTasks, getCurriculumStages };
}
