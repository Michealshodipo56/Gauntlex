export type CurriculumStatus = "completed" | "current" | "submitted" | "auditing" | "locked";

import manifest from "virtual:curriculum-manifest";

export interface CurriculumSubject {
  slug: string;
  title: string;
  description: string;
  language: "go" | "javascript" | "typescript" | "python" | "rust" | "shell" | "c" | "cpp" | "java" | "dart" | "solidity" | "html" | "css" | "sql" | "ruby" | "php" | "lua" | "perl" | "web" | "general";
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
  "hello", "displayp", "displays", "only1", "onlya", "onlyb", "onlyf", "onlyz", "printalphabet", "printreversealphabet",
  "printnbr", "printstr", "strlen", "swap", "divmod", "iterativefactorial", "recursivefactorial", "fibonacci", "isprime",
  "go-reloaded", "ascii-art", "ascii-art-web", "groupie-tracker", "lem-in", "forum",
];

/** Product learning order. The confirmed Go path flows directly into JavaScript. */
const CURRICULUM_TRACK_ORDER = [
  "Go Piscine",
  "JavaScript Piscine",
  "DOM",
  "Rust Piscine",
  "Core Projects",
  "AdminSys & DevOps",
  "Artificial Intelligence",
  "Blockchain",
  "Cybersecurity",
  "Game Development",
  "Java",
  "Mobile Development",
];

function trackRank(track: string) {
  const index = CURRICULUM_TRACK_ORDER.indexOf(track);
  return index < 0 ? CURRICULUM_TRACK_ORDER.length : index;
}

const SHELL_TASK_PRIORITY = [
  "cl", "cl-camp1", "cl-camp2", "cl-camp3", "cl-camp4", "cl-camp5", "cl-camp6", "cl-camp7", "cl-camp8",
  "explain", "who-are-you", "to-git-or-not-to-git", "now-get-to-work",
  "0-shell", "0-shell--job-control", "0-shell--scripting",
];

const GO_FOUNDATION_TASKS = new Set([
  "hello", "displayp", "displays", "only1", "onlya", "onlyb", "onlyf", "onlyz", "displayfirstparam",
  "displaylastparam", "printparams", "printprogramname", "printstr", "printnbr", "printif", "printifnot",
  "frontback", "tabmult", "stringtobool", "alphamirror", "jumpover", "thirdtimeisacharm", "loafofbread",
  "repeatalpha", "rostring", "rotargn", "argrot1", "rot13", "rot14", "returna", "union", "inter",
  "wdmatch", "weareunique", "zipstring", "balancedstring", "comcheck", "cleanstr", "expandstr",
  "nbrconvertalpha", "printrot", "isalpha", "isnumeric", "isprintable", "sumthemall", "boolean",
  "alphaposition", "disclaimer", "printalphabet", "printreversealphabet",
]);

const GO_ALGORITHM_TASKS = new Set([
  "addprimesum", "advancedsortwordarr", "bezero", "chunk", "compact", "descendcomb", "printcomb",
  "printcomb2", "printcombn", "printrevcomb", "fibonacci", "findnextprime", "findprevprime", "fprime",
  "gcd", "lcm", "isprime", "iterativefactorial", "recursivefactorial", "recursivepower", "pointone",
  "ultimatepointone", "reduceint", "searchreplace", "shoppinglistsort", "sortintegertable", "sortparams",
  "sortwordarr", "twosum",
]);

const GO_DATA_STRUCTURE_TASKS = new Set([
  "listlast", "listpushback", "listpushfront", "listpushpara", "listpushparams", "listreverse", "listsize",
  "sortlist", "sortll", "reverse", "btreeapplybylevel", "btreeapplyinorder", "btreeapplypostorder",
  "btreeapplypreorder", "btreedeletenode", "btreeisbinary", "btreelevelcount", "btreemax", "btreemin",
  "btreeprintroot", "btreetransplant", "activebits", "reversebits", "swapbits", "printbits", "printmemory",
  "collatzcountdown", "dealapackofcards", "eightqueens", "sudoku",
]);

const GO_PROJECTS = [
  { key: "go-reloaded", title: "Go Reloaded", description: "Apply Go fundamentals in a complete text-processing project.", children: [] },
  { key: "ascii-art", title: "ASCII Art", description: "Build the renderer, then complete its related feature tasks.", children: ["color", "fs", "justify", "output", "reverse", "examples"] },
  { key: "ascii-art-web", title: "ASCII Art Web", description: "Take ASCII Art to the web and complete its extensions.", children: ["dockerize", "export-file", "stylize"] },
  { key: "groupie-tracker", title: "Groupie Tracker", description: "Work with APIs, data relationships, search, and visualization.", children: ["filters", "geolocalization", "search-bar", "visualizations"] },
  { key: "lem-in", title: "Lem-in", description: "Solve pathfinding and graph-flow problems in a larger Go system.", children: ["examples"] },
  { key: "forum", title: "Forum", description: "Complete the Go path with a production-style community application.", children: ["advanced-features", "authentication", "image-upload", "moderation", "security"] },
] as const;

function projectKey(subject: CurriculumSubject) {
  const relative = subject.sourcePath.replace("01/subjects/", "");
  return GO_PROJECTS.find(project => relative === `${project.key}/README.md` || relative.startsWith(`${project.key}/`))?.key;
}

function goStageRank(subject: CurriculumSubject) {
  const project = projectKey(subject);
  if (project) return 4 + GO_PROJECTS.findIndex(item => item.key === project);
  if (GO_FOUNDATION_TASKS.has(subject.slug)) return 0;
  if (GO_ALGORITHM_TASKS.has(subject.slug)) return 2;
  if (GO_DATA_STRUCTURE_TASKS.has(subject.slug)) return 3;
  return 1;
}

function projectTaskRank(subject: CurriculumSubject) {
  const key = projectKey(subject);
  const project = GO_PROJECTS.find(item => item.key === key);
  if (!project) return 0;
  if (subject.sourcePath === `01/subjects/${project.key}/README.md`) return 0;
  const relative = subject.sourcePath.replace(`01/subjects/${project.key}/`, "").replace(/\/README\.md$/, "");
  const childIndex = project.children.findIndex(child => child === relative);
  return childIndex < 0 ? project.children.length + 2 : childIndex + 1;
}

function buildCurriculum(): CurriculumSubject[] {
  const items = ([...manifest] as CurriculumSubject[]).map(subject => {
    const isKnownGoTask = GO_FOUNDATION_TASKS.has(subject.slug) || GO_ALGORITHM_TASKS.has(subject.slug) || GO_DATA_STRUCTURE_TASKS.has(subject.slug);
    return projectKey(subject) || isKnownGoTask ? { ...subject, track: "Go Piscine", language: "go" as const } : subject;
  });

  return items.sort((a, b) => {
    if (a.track === "Go Piscine" && b.track !== "Go Piscine") return -1;
    if (b.track === "Go Piscine" && a.track !== "Go Piscine") return 1;
    if (a.track === "Go Piscine" && b.track === "Go Piscine") {
      const stageDifference = goStageRank(a) - goStageRank(b);
      if (stageDifference) return stageDifference;
      const projectDifference = projectTaskRank(a) - projectTaskRank(b);
      if (projectDifference) return projectDifference;
    }
    const aPriority = PRIORITY.indexOf(a.slug);
    const bPriority = PRIORITY.indexOf(b.slug);
    if (aPriority >= 0 || bPriority >= 0) {
      if (aPriority < 0) return 1;
      if (bPriority < 0) return -1;
      return aPriority - bPriority;
    }
    return trackRank(a.track) - trackRank(b.track) || a.track.localeCompare(b.track) || a.slug.localeCompare(b.slug);
  });
}

const sortedManifest = buildCurriculum();
const isShellTask = (subject: CurriculumSubject) =>
  subject.track === "Shell & CLI" ||
  SHELL_TASK_PRIORITY.includes(subject.slug) ||
  subject.slug === "0-shell" ||
  subject.slug.startsWith("0-shell--") ||
  subject.slug === "cl" ||
  subject.slug.startsWith("cl-camp");

/** Optional command-line exercises live outside the sequential learning path. */
export const specialTasks = sortedManifest.filter(isShellTask).sort((a, b) => {
  const aPriority = SHELL_TASK_PRIORITY.indexOf(a.slug);
  const bPriority = SHELL_TASK_PRIORITY.indexOf(b.slug);
  if (aPriority >= 0 || bPriority >= 0) {
    if (aPriority < 0) return 1;
    if (bPriority < 0) return -1;
    return aPriority - bPriority;
  }
  return a.title.localeCompare(b.title);
});
/** The required curriculum starts with the Go Piscine and excludes optional Shell tasks. */
export const curriculum = sortedManifest.filter(subject => !isShellTask(subject));
export const curriculumTracks = Array.from(new Set(curriculum.map(subject => subject.track))).sort((a, b) => {
  return trackRank(a) - trackRank(b) || a.localeCompare(b);
});

export interface CurriculumStage {
  id: number;
  title: string;
  description: string;
  tasks: CurriculumSubject[];
}

interface StageDefinition {
  title: string;
  description: string;
}

const TRACK_STAGE_DEFINITIONS: Record<string, StageDefinition[]> = {
  DOM: [
    { title: "DOM Foundations", description: "Select, inspect, create, and update elements in the browser." },
    { title: "Events & Interaction", description: "Build responsive interfaces with events, forms, and user input." },
    { title: "Browser Data & APIs", description: "Work with browser state, asynchronous data, and web APIs." },
    { title: "Interactive Web Projects", description: "Combine DOM skills in richer, project-sized browser experiences." },
  ],
  "Rust Piscine": [
    { title: "Ownership & Borrowing", description: "Learn Rust values, ownership, references, and safe borrowing." },
    { title: "Functions, Structs & Strings", description: "Model data and solve problems with Rust's core types." },
    { title: "Collections & Generics", description: "Use vectors, maps, traits, generics, sorting, and reusable abstractions." },
    { title: "Iterators & Lifetimes", description: "Complete advanced work with closures, iterators, lifetimes, trees, and algorithms." },
  ],
  "Core Projects": [
    { title: "Imperative Projects", description: "Build reliable command-line and systems-oriented applications." },
    { title: "Algorithms & Statistics", description: "Apply algorithms, optimization, mathematics, and data analysis." },
    { title: "Full-Stack Applications", description: "Create complete applications across frontend, backend, and data layers." },
    { title: "Systems Architecture", description: "Explore networking, performance, concurrency, and software architecture." },
    { title: "Advanced Engineering", description: "Finish larger cross-disciplinary projects with production constraints." },
  ],
  "AdminSys & DevOps": [
    { title: "Linux & Shell Foundations", description: "Navigate Linux, automate shell work, and manage files and permissions." },
    { title: "Systems & Networking", description: "Configure operating systems, processes, services, and networks." },
    { title: "Automation & Delivery", description: "Create repeatable automation, jobs, deployment flows, and delivery pipelines." },
    { title: "Containers & Orchestration", description: "Package and operate applications with containers and orchestration tools." },
    { title: "Cloud Infrastructure", description: "Design, deploy, monitor, and maintain dependable cloud systems." },
  ],
  "Artificial Intelligence": [
    { title: "Python for Data", description: "Build the Python, NumPy, pandas, and data-wrangling foundations for AI." },
    { title: "Statistics & Visualization", description: "Explore datasets, communicate findings, and validate statistical assumptions." },
    { title: "Machine Learning", description: "Train, select, evaluate, and improve predictive models." },
    { title: "Deep Learning", description: "Work with neural networks, Keras, computer vision, and learned representations." },
    { title: "Natural Language Processing", description: "Analyze, classify, and extract information from human language." },
    { title: "Applied AI Projects", description: "Deliver end-to-end AI systems for finance, scoring, forecasting, and detection." },
  ],
  Blockchain: [
    { title: "Blockchain Foundations", description: "Understand hashes, blocks, transactions, addresses, and distributed ledgers." },
    { title: "Wallets & Transactions", description: "Create wallets, sign data, transfer value, and inspect transaction history." },
    { title: "Tokens & Smart Contracts", description: "Build tokens, events, contract interactions, and practical on-chain logic." },
    { title: "Web3 Applications", description: "Connect user wallets and create usable decentralized applications." },
    { title: "DeFi & Digital Assets", description: "Explore swaps, payment channels, NFTs, marketplaces, and financial instruments." },
  ],
  Cybersecurity: [
    { title: "Security Foundations", description: "Learn reconnaissance, operating-system security, and responsible security practice." },
    { title: "Forensics & Analysis", description: "Inspect files, images, memory, hidden data, and suspicious artifacts." },
    { title: "Web & Binary Security", description: "Find and understand vulnerabilities in web applications and compiled programs." },
    { title: "Offensive Security", description: "Practice exploitation, injection, privilege escalation, and penetration testing." },
    { title: "Malware & Defense", description: "Analyze malicious behavior, evasion, ransomware, obfuscation, and mitigation." },
  ],
  "Game Development": [
    { title: "Game Programming Foundations", description: "Build the programming, mathematics, input, and simulation basics for games." },
    { title: "Gameplay Systems", description: "Create movement, rules, levels, scoring, physics, and reusable game systems." },
    { title: "Graphics & Worlds", description: "Develop visual environments, assets, cameras, lighting, and interactive worlds." },
    { title: "Complete Game Projects", description: "Combine technical and creative skills in polished playable projects." },
  ],
  Java: [
    { title: "Java Foundations", description: "Learn Java syntax, types, control flow, methods, and object-oriented thinking." },
    { title: "Object-Oriented Java", description: "Design with classes, interfaces, inheritance, composition, and exceptions." },
    { title: "Collections & Algorithms", description: "Solve problems with collections, streams, generics, and algorithms." },
    { title: "Data & Persistence", description: "Work with files, databases, persistence, and dependable application state." },
    { title: "Backend Development", description: "Build services, APIs, authentication, testing, and server-side systems." },
    { title: "Java Full-Stack Projects", description: "Deliver complete production-style applications with Java." },
  ],
  "Mobile Development": [
    { title: "Mobile Foundations", description: "Learn Dart, application structure, widgets, layouts, and navigation." },
    { title: "State & User Experience", description: "Manage state, forms, accessibility, responsive layouts, and interaction." },
    { title: "Device Data & APIs", description: "Connect mobile apps to storage, networks, services, and device capabilities." },
    { title: "Production Mobile Apps", description: "Test, optimize, package, and complete full mobile applications." },
  ],
};

function buildNamedStages(tasks: CurriculumSubject[], definitions: StageDefinition[]): CurriculumStage[] {
  const stageSize = Math.ceil(tasks.length / definitions.length);
  return definitions.map((definition, index) => ({
    id: index + 1,
    title: definition.title,
    description: definition.description,
    tasks: tasks.slice(index * stageSize, (index + 1) * stageSize),
  })).filter(stage => stage.tasks.length > 0);
}

/** Build the visual learning path from the checked-in curriculum map, without dropping tasks. */
export function getCurriculumStages(track: string): CurriculumStage[] {
  const tasks = curriculum.filter(subject => subject.track === track);
  if (track === "Go Piscine") {
    const definitions = [
      { title: "Go Foundations", description: "Printing, parameters, strings, and first-day Go fundamentals.", rank: 0 },
      { title: "Core Go", description: "Conditionals, loops, strings, slices, ranges, and functions.", rank: 1 },
      { title: "Algorithms & Recursion", description: "Recursion, sorting, primes, combinatorics, and pointers.", rank: 2 },
      { title: "Data Structures", description: "Linked lists, trees, bits, and backtracking challenges.", rank: 3 },
      ...GO_PROJECTS.map((project, index) => ({ title: project.title, description: project.description, rank: index + 4 })),
    ];
    return definitions.map((definition, index) => ({
      id: index + 1,
      title: definition.title,
      description: definition.description,
      tasks: tasks.filter(subject => goStageRank(subject) === definition.rank),
    })).filter(stage => stage.tasks.length > 0);
  }

  if (track === "JavaScript Piscine") {
    const definitions = [
      { title: "JavaScript Foundations", description: "Values, variables, primitives, operators, and first functions." },
      { title: "Control Flow & Data", description: "Conditions, loops, strings, numbers, dates, and regular expressions." },
      { title: "Arrays & Collections", description: "Arrays, iteration, filtering, mapping, reducing, and collection utilities." },
      { title: "Objects & Transformations", description: "Objects, nested data, copying, mutation, and data transformations." },
      { title: "Functional JavaScript", description: "Higher-order functions, closures, currying, composition, and reusable logic." },
      { title: "Async & Advanced", description: "Promises, asynchronous flow, recursion, security, and advanced exercises." },
      { title: "JavaScript Algorithms", description: "Late-stage algorithm challenges and the supplementary js-prefixed task set." },
    ];
    return buildNamedStages(tasks, definitions);
  }

  const definitions = TRACK_STAGE_DEFINITIONS[track];
  if (definitions) return buildNamedStages(tasks, definitions);

  const stageSize = 24;
  return Array.from({ length: Math.ceil(tasks.length / stageSize) }, (_, index) => ({
    id: index + 1,
    title: `${track} · Stage ${index + 1}`,
    description: `Tasks ${index * stageSize + 1}–${Math.min((index + 1) * stageSize, tasks.length)} in the required sequence.`,
    tasks: tasks.slice(index * stageSize, (index + 1) * stageSize),
  }));
}

export function getSubject(slug: string | undefined) {
  return curriculum.find(subject => subject.slug === slug) || specialTasks.find(subject => subject.slug === slug) || curriculum[0];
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
  if (specialTasks.some(item => item.slug === subject.slug)) return "current";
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
