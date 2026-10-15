/** A local text transformation, never a sandbox or a progression signal. */
export function experimentGreeting(name: string, uppercase: boolean): string {
  const greeting = `Hello, ${name.trim() || "world"}!`;
  return uppercase ? greeting.toUpperCase() : greeting;
}
