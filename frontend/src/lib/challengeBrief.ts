export type ChallengeTab = "Description" | "Examples" | "Requirements" | "Tips";

// Keep complete authored sections, including examples and project deliverables.
// Headings inside fenced examples are content, not section boundaries.
export function challengeBriefSections(markdown: string): Record<ChallengeTab, string> {
  const sections: Record<ChallengeTab, string[]> = { Description: [], Examples: [], Requirements: [], Tips: [] };
  let current: ChallengeTab = "Description";
  let fence = "";
  for (const line of markdown.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (marker) fence = fence ? "" : marker[1][0];
    if (!fence && /^# /.test(line)) continue;
    const heading = !fence && line.match(/^## (.+)$/);
    if (heading) {
      const title = heading[1];
      current = /^Example/i.test(title) ? "Examples"
        : /^(Tips|Guide and Auditor)$/i.test(title) ? "Tips"
        : title === "Description" ? "Description" : "Requirements";
      if (title !== current && !(title === "Example Behavior" && !sections.Examples.length)) sections[current].push(`### ${title}`, "");
    } else {
      sections[current].push(line);
    }
  }
  return Object.fromEntries(Object.entries(sections).map(([key, lines]) => [key, lines.join("\n").trim()])) as Record<ChallengeTab, string>;
}

// The terminal is an execution interface, not a shell. Parse only Python file
// arguments and the fixed check command; nothing here is evaluated as shell code.
export function parsePythonCommand(command: string, filename: string) {
  const tokens: string[] = [];
  let token = "";
  let quote = "";
  let started = false;
  for (const char of command.trim()) {
    if (quote) {
      if (char === quote) quote = "";
      else token += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started) { tokens.push(token); token = ""; started = false; }
    } else { token += char; started = true; }
  }
  if (quote) throw new Error("Close the quoted argument before running the command.");
  if (started) tokens.push(token);
  if (tokens[0] === "pytest" || (/^python3?$/.test(tokens[0] || "") && tokens[1] === "-m" && tokens[2] === "pytest")) return { check: true, args: [] as string[] };
  if (!/^python3?$/.test(tokens[0] || "") || tokens[1] !== filename) throw new Error(`Use python ${filename} or run the challenge checks.`);
  return { check: false, args: tokens.slice(2) };
}
