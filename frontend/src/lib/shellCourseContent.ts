import type { ShellUnit } from "./shellCourse";

export interface ShellUnitContent {
  brief: string;
  contract: string;
  deliverables: string[];
  starter: {
    files: Array<{ path: string; mode: string; content: string }>;
    dirs: string[];
  };
  sourceUrl: string;
}

// The authored briefs and starter files are public and loaded lazily; the
// acceptance checks never leave the server.
export async function loadShellUnitContent(unit: ShellUnit): Promise<ShellUnitContent> {
  const { shellContent } = await import("../generated/shellCurriculumContent");
  const entry = (shellContent as Record<string, Omit<ShellUnitContent, "sourceUrl">>)[unit.slug];
  if (!entry) throw new Error("This task's instructions or starter files could not be loaded.");
  return { ...entry, sourceUrl: unit.instructionUrl };
}
