// Where a task opens, by the course its slug belongs to. Authored courses use
// distinct slug prefixes; everything else is a Gauntlex Core task.
export function taskHref(slug: string) {
  if (slug.startsWith("python-")) return `/courses/python/tasks/${slug}`;
  if (slug.startsWith("shell-")) return `/courses/shell/tasks/${slug}`;
  return `/tasks/${slug}`;
}
