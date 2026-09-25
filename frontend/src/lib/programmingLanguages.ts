export const PROGRAMMING_LANGUAGES = [
  { value: "javascript", label: "JavaScript", extension: "js", monaco: "javascript" },
  { value: "typescript", label: "TypeScript", extension: "ts", monaco: "typescript" },
  { value: "python", label: "Python", extension: "py", monaco: "python" },
  { value: "go", label: "Go", extension: "go", monaco: "go" },
  { value: "rust", label: "Rust", extension: "rs", monaco: "rust" },
  { value: "c", label: "C (GCC)", extension: "c", monaco: "c" },
  { value: "cpp", label: "C++", extension: "cpp", monaco: "cpp" },
  { value: "java", label: "Java", extension: "java", monaco: "java" },
  { value: "dart", label: "Dart / Flutter", extension: "dart", monaco: "dart" },
  { value: "solidity", label: "Solidity", extension: "sol", monaco: "sol" },
  { value: "html", label: "HTML", extension: "html", monaco: "html" },
  { value: "css", label: "CSS", extension: "css", monaco: "css" },
  { value: "sql", label: "SQL", extension: "sql", monaco: "sql" },
  { value: "ruby", label: "Ruby", extension: "rb", monaco: "ruby" },
  { value: "php", label: "PHP", extension: "php", monaco: "php" },
  { value: "lua", label: "Lua", extension: "lua", monaco: "lua" },
  { value: "perl", label: "Perl", extension: "pl", monaco: "perl" },
  { value: "shell", label: "Shell", extension: "sh", monaco: "shell" },
] as const;

export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number]["value"];

const CURRICULUM_LANGUAGE_VALUES = new Set<ProgrammingLanguage>([
  "go", "javascript", "python", "rust", "shell", "c", "cpp", "java",
  "dart", "solidity", "ruby", "php", "html", "css", "sql",
]);

/** Languages learners use in required curriculum work. Playground-only extras stay out of task workspaces. */
export const CURRICULUM_LANGUAGES = PROGRAMMING_LANGUAGES.filter(option => CURRICULUM_LANGUAGE_VALUES.has(option.value));

export function languageOption(value: string) {
  return PROGRAMMING_LANGUAGES.find(option => option.value === value);
}

export function languageFromExtension(fileName: string): ProgrammingLanguage {
  const extension = fileName.split(".").pop()?.toLowerCase();
  return PROGRAMMING_LANGUAGES.find(option => option.extension === extension)?.value || "javascript";
}
