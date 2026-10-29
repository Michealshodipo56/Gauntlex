import { useState } from "react";
import { TypeScriptCourseHeader } from "../components/typescript-course/TypeScriptCourseHeader";
import { TypeScriptModuleRail } from "../components/typescript-course/TypeScriptModuleRail";
import { TypeScriptUnitList } from "../components/typescript-course/TypeScriptUnitList";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import { getTypeScriptUnit } from "../lib/typescriptCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function TypeScriptCurriculum() {
  const progress = useCurriculumProgress();
  const [selectedModule, setSelectedModule] = useState<number | null>(null);
  const currentModule = getTypeScriptUnit(progress.current)?.module ?? 1;
  const displayedModule = selectedModule ?? currentModule;

  if (progress.isLoading || progress.error) {
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="typescript-journey mx-auto max-w-[1480px] px-4 py-5 sm:px-7 sm:py-7">
        <TypeScriptCourseHeader progress={progress} />
        <div className="mt-5 min-w-0 space-y-5">
          <TypeScriptModuleRail
            selected={displayedModule}
            onSelect={setSelectedModule}
            progress={progress}
          />
          <TypeScriptUnitList
            moduleNumber={displayedModule}
            progress={progress}
          />
        </div>
      </main>
    </AppShell>
  );
}
