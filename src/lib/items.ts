/** Split typed or pasted text into item names: one per line or comma, trimmed, blanks dropped. */
export function splitItems(text: string): string[] {
  return text.split(/[\n,;]+/).map((s) => s.trim().replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
}

/** Add names to a list, skipping ones already there (case-insensitive). */
export function mergeItems(list: string[], names: string[]): string[] {
  const seen = new Set(list.map((s) => s.toLowerCase()));
  const out = list.slice();
  for (const n of names) { const k = n.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(n); } }
  return out;
}
