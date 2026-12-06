/**
 * Replaces `{name}` tokens with the user's first name. Without a name, the token and its
 * adjoining comma are removed and the sentence is re-capitalised:
 *   "You are ready, {name}." -> "You are ready."   "{name}, breathe in." -> "Breathe in."
 */
export function personalize(text: string, name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) return text.replace(/\{name\}/g, trimmed);
  const stripped = text
    .replace(/,\s*\{name\}/g, '')
    .replace(/\{name\},\s*/g, '')
    .replace(/\{name\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

export function firstNameOf(full: string | null | undefined): string {
  return (full ?? '').trim().split(/\s+/)[0] ?? '';
}
