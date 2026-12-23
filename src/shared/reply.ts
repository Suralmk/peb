// The brain's words before Peb shows and speaks them: plain text, one short paragraph. Markdown
// marks, links and extra space are removed, and long answers are cut at a sentence end.
export const MAX_REPLY_CHARS = 400;

export function cleanReply(raw: string): string {
  const plain = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_#`>~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= MAX_REPLY_CHARS) return plain;
  const cut = plain.slice(0, MAX_REPLY_CHARS);
  const end = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("! "),
    cut.lastIndexOf("? "),
    cut.lastIndexOf("። "),
  );
  return end > 40 ? cut.slice(0, end + 1) : `${cut.slice(0, MAX_REPLY_CHARS - 1).trimEnd()}…`;
}
