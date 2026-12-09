const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number): string => String(n).padStart(2, "0");

// "Just now", "2 min ago", "1 hr ago", "Today, 14:05", "7 Dec, 18:40".
export function timeAgo(at: string, now: Date): string {
  const then = new Date(at);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${String(minutes)} min ago`;
  if (minutes < 180) return `${String(Math.floor(minutes / 60))} hr ago`;
  const clock = `${two(then.getHours())}:${two(then.getMinutes())}`;
  if (then.toDateString() === now.toDateString()) return `Today, ${clock}`;
  return `${String(then.getDate())} ${MONTHS[then.getMonth()] ?? ""}, ${clock}`;
}
