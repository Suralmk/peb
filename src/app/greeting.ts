// Home's headline: a greeting by time of day, with the user's name when Peb knows it.
export function greeting(hour: number, name: string): string {
  const part =
    hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening";
  const trimmed = name.trim();
  return trimmed === "" ? `Good ${part}` : `Good ${part}, ${trimmed}`;
}
