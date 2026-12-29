// Checks for the sign-in form. The emailed code is what proves an address; these
// only catch slips early enough to fix them cheaply.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return "Email is required";
  if (!EMAIL_PATTERN.test(email.trim())) return "Enter a valid email address";
  return undefined;
}

/** What a mistyped domain is compared with. */
const POPULAR = [
  "gmail.com",
  "outlook.com",
  "hotmail.com",
  "yahoo.com",
  "icloud.com",
  "mail.mcgill.ca",
  "mcgill.ca",
];

/** Real domains that sit one or two letters from a popular one. Never corrected. */
const ALSO_REAL = new Set([
  "ymail.com",
  "mail.com",
  "email.com",
  "hotmail.ca",
  "hotmail.fr",
  "hotmail.co.uk",
  "outlook.fr",
  "yahoo.ca",
  "yahoo.fr",
]);

/** Edits between two words, counting two swapped neighbours as one. */
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

/**
 * The address with its domain corrected, if the domain looks like a slip.
 *
 * A suggestion only. It must never block, because any domain might be real.
 */
export function suggestEmail(email: string): string | undefined {
  const address = email.trim();
  if (validateEmail(address)) return undefined;
  const at = address.lastIndexOf("@");
  const domain = address.slice(at + 1).toLowerCase();
  if (POPULAR.includes(domain) || ALSO_REAL.has(domain)) return undefined;

  let best: { domain: string; edits: number } | undefined;
  for (const candidate of POPULAR) {
    const edits = distance(domain, candidate);
    if (edits <= 2 && (!best || edits < best.edits)) best = { domain: candidate, edits };
  }
  return best && `${address.slice(0, at)}@${best.domain}`;
}
