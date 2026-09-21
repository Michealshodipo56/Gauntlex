export type TaskStatus = "done" | "current" | "locked";

export interface LearningTask {
  id: number;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  status: TaskStatus;
}

export const learningTasks: LearningTask[] = [
  { id: 1, slug: "ft_printf", title: "ft_printf", description: "Recreate the printf function from scratch.", tags: ["C", "Fundamentals"], status: "done" },
  { id: 2, slug: "get_next_line", title: "get_next_line", description: "Read a line from a file descriptor.", tags: ["C", "File I/O"], status: "done" },
  { id: 3, slug: "born2beroot", title: "born2beroot", description: "Set up a secured Linux server.", tags: ["Linux", "System Admin"], status: "done" },
  { id: 4, slug: "so_long", title: "so_long", description: "Create a small 2D game using MiniLibX.", tags: ["C", "Graphics", "Game Dev"], status: "current" },
  { id: 5, slug: "push_swap", title: "push_swap", description: "Sort data using two stacks and limited operations.", tags: ["C", "Algorithms"], status: "locked" },
  { id: 6, slug: "minishell", title: "minishell", description: "Build a simple Unix shell.", tags: ["C", "Systems"], status: "locked" },
  { id: 7, slug: "philosophers", title: "philosophers", description: "Solve the dining philosophers problem.", tags: ["C", "Multithreading"], status: "locked" },
];

export const activity = [
  "Completed born2beroot",
  "Started so_long",
  "Passed tests for get_next_line",
  "Completed ft_printf",
];
