/** Contact details that are removed before a resume is saved or sent anywhere. */
const RULES: { kind: string; pattern: RegExp }[] = [
  { kind: "email", pattern: /[\w.+-]+@[\w-]+(\.[\w-]+)+/g },
  {
    kind: "link",
    pattern: /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin|github|gitlab|leetcode|hackerrank)\.com\/\S*/gi,
  },
  {
    // Ten digits in the ways Indian and other numbers are usually written.
    kind: "phone number",
    pattern: /(?<![\d-])(?:\+?\d{1,3}[\s-]?)?(?:\d{10}|\d{5}[\s-]\d{5}|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\d{4}[\s-]\d{3}[\s-]\d{3})(?![\d-])/g,
  },
  { kind: "address", pattern: /^.*\b(?:address|residence)\s*[:-].*$/gim },
  // A line with a six-digit Indian PIN code is almost always an address.
  { kind: "address", pattern: /^.*(?:\bpin(?:\s*code)?\s*[:-]?\s*|[,-]\s*)[1-9]\d{2}\s?\d{3}\b.*$/gim },
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words that show a first line is a heading or job title, not a name. */
const NOT_NAMES =
  /\b(resume|curriculum|vitae|cv|summary|profile|objective|about|contact|details|education|experience|skills|projects?|software|developer|engineer|engineering|student|science|computer|stack|web|data|analyst|designer|manager|intern|internship|university|college|institute|school)\b/i;

/** Most resumes open with the person's name, alone on the first line. */
function nameAtTop(text: string): string | null {
  const line = text.split("\n").find((l) => /\p{L}/u.test(l)) ?? "";
  const name = line.replace(/^\W*(?:name\s*[:-])?\s*|[\s|,•·–—-]+$/giu, "");
  const looksRight = /^\p{Lu}[\p{L}.'’]*(?: \p{Lu}[\p{L}.'’]*){1,3}$/u.test(name);
  return looksRight && !NOT_NAMES.test(name) ? name : null;
}

/**
 * Removes emails, links, phone numbers, addresses and the learner's name.
 * `removed` lists what was found, so the learner can check the rest.
 */
export function removeContacts(text: string, name: string): { text: string; removed: string[] } {
  const removed = new Set<string>();
  let clean = text.replace(/\r\n?/g, "\n");
  const remove = (kind: string, pattern: RegExp) => {
    clean = clean.replace(pattern, () => {
      removed.add(kind);
      return "";
    });
  };
  for (const { kind, pattern } of RULES) remove(kind, pattern);
  // The resume can use a different name from the Google account, so look for both.
  for (const known of [nameAtTop(clean), name.trim()]) {
    if (!known || known.length < 3) continue;
    const words = known.split(/\s+/).map(escape).join("\\s+");
    remove("name", new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, "giu"));
  }
  clean = clean
    .replace(/[^\S\n]+/g, " ")
    // Lines left with only separators, such as "| |".
    .replace(/^[\s|,•·–—-]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text: clean, removed: [...removed] };
}
