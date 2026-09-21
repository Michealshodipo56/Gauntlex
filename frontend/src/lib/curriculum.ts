export type CurriculumStatus = "completed" | "current" | "submitted" | "auditing" | "locked";

import manifest from "virtual:curriculum-manifest";

export interface CurriculumSubject {
  slug: string;
  title: string;
  description: string;
  language: "go" | "javascript" | "rust" | "shell" | "web" | "general";
  track: string;
  group: string;
  hasAudit: boolean;
  hasAutomatedTests: boolean;
  sourcePath: string;
}

const subjectReadmes = import.meta.glob("../../../01/subjects/**/README.md", {
  query: "?raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

const auditReadmes = import.meta.glob("../../../01/subjects/**/audit/README.md", {
  query: "?raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

const PRIORITY = [
  "cl", "cl-camp1", "cl-camp2", "cl-camp3", "cl-camp5", "cl-camp6", "cl-camp7", "cl-camp8", "cl-camp4",
  "explain", "to-git-or-not-to-git", "who-are-you", "now-get-to-work",
  "hello", "displayp", "displays", "only1", "onlya", "onlyb", "onlyf", "onlyz", "printalphabet", "printreversealphabet",
  "printnbr", "printstr", "strlen", "swap", "divmod", "iterativefactorial", "recursivefactorial", "fibonacci", "isprime",
  "go-reloaded", "ascii-art", "ascii-art-web", "groupie-tracker", "lem-in", "forum",
];

function buildCurriculum(): CurriculumSubject[] {
  const items = [...manifest] as CurriculumSubject[];

  return items.sort((a, b) => {
    const aPriority = PRIORITY.indexOf(a.slug);
    const bPriority = PRIORITY.indexOf(b.slug);
    if (aPriority >= 0 || bPriority >= 0) {
      if (aPriority < 0) return 1;
      if (bPriority < 0) return -1;
      return aPriority - bPriority;
    }
    return a.track.localeCompare(b.track) || a.slug.localeCompare(b.slug);
  });
}

export const curriculum = buildCurriculum();
export const curriculumTracks = Array.from(new Set(curriculum.map(subject => subject.track)));

export function getSubject(slug: string | undefined) {
  return curriculum.find(subject => subject.slug === slug) || curriculum[0];
}

export async function loadSubjectDetails(subject: CurriculumSubject) {
  const relative = subject.sourcePath.replace(/^01\/subjects\//, "");
  const readmePath = Object.keys(subjectReadmes).find(path => path.endsWith(`/subjects/${relative}`));
  const auditPath = readmePath?.replace(/\/README\.md$/, "/audit/README.md");
  const [content, auditContent] = await Promise.all([
    readmePath ? subjectReadmes[readmePath]() : Promise.resolve(""),
    auditPath && auditReadmes[auditPath] ? auditReadmes[auditPath]() : Promise.resolve(""),
  ]);
  return { content, auditContent };
}

const STORAGE_KEY = "gauntlex-curriculum-progress-v1";
export interface SavedProgress {
  completed: string[];
  submitted: string[];
  attempts: Record<string, number>;
  auditPassed: string[];
  completedAt: Record<string, string>;
  codingSeconds: number;
  updatedAt: string;
}

const emptyProgress = (): SavedProgress => ({
  completed: [], submitted: [], attempts: {}, auditPassed: [], completedAt: {},
  codingSeconds: 0, updatedAt: new Date().toISOString(),
});

export function readProgress(): SavedProgress {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as SavedProgress | null;
    if (value) return { ...emptyProgress(), ...value, completedAt: value.completedAt || {} };
  } catch { /* reset malformed local state */ }
  return emptyProgress();
}

export function writeProgress(next: SavedProgress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, updatedAt: new Date().toISOString() }));
  window.dispatchEvent(new CustomEvent("gauntlex-progress"));
}

export function subjectStatus(subject: CurriculumSubject, progress = readProgress()): CurriculumStatus {
  if (progress.completed.includes(subject.slug)) return "completed";
  if (progress.auditPassed.includes(subject.slug)) return "completed";
  if (progress.submitted.includes(subject.slug)) return "auditing";
  const currentIndex = curriculum.findIndex(item => !progress.completed.includes(item.slug));
  return curriculum[currentIndex]?.slug === subject.slug ? "current" : "locked";
}

export function markSubmitted(slug: string) {
  const progress = readProgress();
  if (!progress.submitted.includes(slug)) progress.submitted.push(slug);
  progress.attempts[slug] = (progress.attempts[slug] || 0) + 1;
  writeProgress(progress);
}

export function markAttempt(slug: string) {
  const progress = readProgress();
  progress.attempts[slug] = (progress.attempts[slug] || 0) + 1;
  writeProgress(progress);
}

export function markAuditPassed(slug: string) {
  const progress = readProgress();
  if (!progress.auditPassed.includes(slug)) progress.auditPassed.push(slug);
  if (!progress.completed.includes(slug)) {
    progress.completed.push(slug);
    progress.completedAt[slug] = new Date().toISOString();
  } else if (!progress.completedAt[slug]) {
    progress.completedAt[slug] = new Date().toISOString();
  }
  progress.submitted = progress.submitted.filter(item => item !== slug);
  writeProgress(progress);
}

export function addCodingSeconds(seconds: number) {
  if (seconds <= 0) return;
  const progress = readProgress();
  progress.codingSeconds += Math.floor(seconds);
  writeProgress(progress);
}

function localDayKey(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function calculateStreak(progress: SavedProgress) {
  const activeDays = new Set(Object.values(progress.completedAt).map(localDayKey).filter(Boolean));
  if (!activeDays.size) return 0;

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(localDayKey(cursor))) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;
  while (activeDays.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function formatCodingTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}
