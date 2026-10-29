import { useEffect, useState } from "react";
import { TypeScriptCourseHeader } from "../components/typescript-course/TypeScriptCourseHeader";
import { TypeScriptModuleRail } from "../components/typescript-course/TypeScriptModuleRail";
import { TypeScriptUnitList } from "../components/typescript-course/TypeScriptUnitList";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import { getTypeScriptUnit } from "../lib/typescriptCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function TypeScriptCurriculum() {
  const progress = useCurriculumProgress();
  const [selectedModule, setSelectedModule] = useState(1);

  useEffect(() => {
    const current = getTypeScriptUnit(progress.current);
    if (current) setSelectedModule(current.module);
  }, [progress.current]);

  if (progress.isLoading || progress.error) {
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8">
        <TypeScriptCourseHeader progress={progress} />
        <div className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
          <TypeScriptModuleRail
            selected={selectedModule}
            onSelect={setSelectedModule}
            progress={progress}
          />
          <TypeScriptUnitList
            moduleNumber={selectedModule}
            progress={progress}
          />
        </div>
      </main>
    </AppShell>
  );
}
