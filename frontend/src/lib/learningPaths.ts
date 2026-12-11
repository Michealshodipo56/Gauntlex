export interface LearningPath {
  id: string;
  name: string;
  subtitle?: string;
  description: string;
  color: string;
  available: boolean;
}

// Gauntlex Core is the existing curriculum. Other cards reserve a place for future,
// separately authored curricula; they do not reuse or split Gauntlex Core tasks.
export const learningPaths: LearningPath[] = [
  {
    id: "full-stack",
    name: "Gauntlex Core",
    subtitle: "The complete software engineering journey",
    description:
      "Build a broad foundation across programming, web development, backend systems, game development, cybersecurity, blockchain, DevOps, and more.",
    color: "#6A30FF",
    available: true,
  },
  {
    id: "python",
    name: "Python",
    subtitle: "409 challenges across 23 sections",
    description:
      "Learn Python from your first terminal session through automation, APIs, data, web services, concurrency, architecture, and portfolio capstones.",
    color: "#3776AB",
    available: true,
  },
  {
    id: "javascript",
    name: "JavaScript",
    description:
      "Explore the language of the web, from programming fundamentals to interactive applications.",
    color: "#B28B00",
    available: false,
  },
  {
    id: "shell",
    name: "Shell",
    subtitle: "76 ordered tasks across 7 modules",
    description:
      "Learn the terminal by doing: navigate files, compose pipelines, write Bash scripts, handle errors and processes, and automate real work in an isolated shell.",
    color: "#4B5563",
    available: true,
  },
  {
    id: "typescript",
    name: "TypeScript",
    subtitle: "427 ordered units across 22 modules",
    description:
      "Build confidence from primitive annotations through generics, type transformations, recursive types, and compiler-scale constraints.",
    color: "#3178C6",
    available: true,
  },
  {
    id: "react",
    name: "React",
    description:
      "A focused journey into building interfaces with components, state, and reusable UI patterns.",
    color: "#087EA4",
    available: false,
  },
  {
    id: "go",
    name: "Go",
    description:
      "Discover Go through a dedicated curriculum for clear, dependable backend programming.",
    color: "#007D9C",
    available: false,
  },
  {
    id: "rust",
    name: "Rust",
    description:
      "Explore ownership, memory safety, and dependable systems programming in Rust.",
    color: "#A1440E",
    available: false,
  },
  {
    id: "java",
    name: "Java",
    description:
      "Learn the foundations of Java and object-oriented application development.",
    color: "#B64B13",
    available: false,
  },
  {
    id: "html-css",
    name: "HTML & CSS",
    description:
      "Discover the building blocks of accessible websites and responsive interfaces.",
    color: "#C44B21",
    available: false,
  },
  {
    id: "sql",
    name: "SQL",
    description:
      "A focused path into relational data, useful queries, and working with databases.",
    color: "#336791",
    available: false,
  },
];

export const findLearningPath = (id: string) =>
  learningPaths.find((path) => path.id === id);
export const learningPathDestination = (id: string) =>
  id === "typescript" || id === "python" || id === "shell"
    ? "/curriculum"
    : findLearningPath(id)?.available
      ? "/dashboard"
      : "/learn";
export function authDestination(
  mode: "sign-in" | "sign-up",
  requested: string | null,
) {
  if (mode === "sign-up") return "/learn";
  return requested?.startsWith("/") &&
    !requested.startsWith("//") &&
    !requested.includes("\\")
    ? requested
    : "/dashboard";
}

export function signupCallbackURL(origin: string) {
  // Signup always enters the learning-path chooser. Never derive a redirect
  // from an untrusted query string or the separate Auth service's origin.
  return new URL(authDestination("sign-up", null), origin).toString();
}

export interface SignupDraft {
  firstName: string;
  lastName: string;
  username: string;
  email?: string;
  createdAt: number;
}
export const SIGNUP_DRAFT_KEY = "gauntlex-signup-profile";
export function readSignupDraft(email?: string): SignupDraft | null {
  try {
    const raw =
      sessionStorage.getItem(SIGNUP_DRAFT_KEY) ||
      (email
        ? localStorage.getItem(`${SIGNUP_DRAFT_KEY}:${email.toLowerCase()}`)
        : null);
    const draft = JSON.parse(raw || "null") as SignupDraft | null;
    const age = draft ? Date.now() - draft.createdAt : -1;
    return draft &&
      (!email || !draft.email || draft.email === email.toLowerCase()) &&
      typeof draft.firstName === "string" &&
      typeof draft.lastName === "string" &&
      typeof draft.username === "string" &&
      age >= 0 &&
      age < 24 * 60 * 60 * 1000
      ? draft
      : null;
  } catch {
    return null;
  }
}
