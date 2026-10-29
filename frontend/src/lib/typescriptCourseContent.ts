import type { TypeScriptUnit } from "./typescriptCourse";

const curriculumFiles = import.meta.glob(
  [
    "../../../typescript-curriculum/sources/typescript-training/exercises/**/*.ts",
    "../../../typescript-curriculum/sources/typescript-exercises/src/exercises/*/index.ts",
    "../../../typescript-curriculum/sources/type-challenges/questions/*/README.md",
    "../../../typescript-curriculum/sources/type-challenges/questions/*/template.ts",
  ],
  { query: "?raw", import: "default" },
) as Record<string, () => Promise<string>>;

export interface TypeScriptUnitContent {
  instructions: string;
  starterCode: string;
  sourceUrl: string;
}

const fallbackStarter = `// Work through the authored exercise here.
// Run: npx tsx main.ts

export {};
`;

function loaderFor(relativePath: string | null) {
  if (!relativePath) return undefined;
  return Object.entries(curriculumFiles).find(([path]) =>
    path.endsWith(`/typescript-curriculum/${relativePath}`),
  )?.[1];
}

function githubSourceUrl(path: string | null, instructionUrl: string) {
  if (/^https:\/\//.test(instructionUrl)) return instructionUrl;
  const target = instructionUrl || path || "CURRICULUM.md";
  return `https://github.com/Michealshodipo56/typescript-curriculum/blob/main/${target}`;
}

export async function loadTypeScriptUnitContent(
  unit: TypeScriptUnit,
): Promise<TypeScriptUnitContent> {
  const instructionLoader = loaderFor(unit.instructionPath);
  const editableLoader = loaderFor(unit.editablePath);
  const [instructions, starterCode] = await Promise.all([
    instructionLoader?.() || Promise.resolve(""),
    editableLoader?.() || Promise.resolve(fallbackStarter),
  ]);

  return {
    instructions: instructions || unit.objective,
    starterCode,
    sourceUrl: githubSourceUrl(unit.instructionPath, unit.instructionUrl),
  };
}
