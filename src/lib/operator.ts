/**
 * Where visitors reach whoever runs the site, as a link; null for anything else than an email or
 * https address.
 *
 * @example
 * operatorContact("me@club.example"); // { href: "mailto:me@club.example", text: "me@club.example" }
 */
export function operatorContact(value: string | undefined): { href: string; text: string } | null {
  const text = value?.trim() ?? "";
  if (/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+$/.test(text))
    return { href: `mailto:${text}`, text };
  if (/^https:\/\//.test(text) && URL.canParse(text)) return { href: text, text };
  return null;
}
