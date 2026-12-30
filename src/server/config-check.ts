import { operatorContact } from "@/lib/operator";

const NUMBERS = [
  "RATE_LIMIT_CREATE_PER_HOUR",
  "RATE_LIMIT_WRITES_PER_MINUTE",
  "RATE_LIMIT_READS_PER_MINUTE",
  "RATE_LIMIT_SIGN_UPS_PER_HOUR",
];
/** Shorter invite codes could be guessed within the limit on wrong ones. */
export const MIN_INVITE_CODE = 8;

/**
 * Settings that are missing or make no sense, in words for whoever runs the site. Never says a value:
 * the answer goes to the log.
 */
export function configProblems(env: Readonly<Record<string, string | undefined>>): string[] {
  const problems: string[] = [];
  if (!env.DATABASE_URL) problems.push("DATABASE_URL is missing: nothing can be stored");
  for (const name of NUMBERS)
    if (env[name] && !(Number(env[name]) > 0))
      problems.push(`${name} is not a number above 0: the default is used`);
  if (env.CREATE_CODE && env.CREATE_CODE.length < MIN_INVITE_CODE)
    problems.push(`CREATE_CODE has fewer than ${MIN_INVITE_CODE} characters: it can be guessed`);
  if (env.CREATE_CODE && env.CREATE_CODE.trim() !== env.CREATE_CODE)
    problems.push("CREATE_CODE begins or ends with a space: nobody can enter it");
  if (env.OPERATOR_CONTACT && !operatorContact(env.OPERATOR_CONTACT))
    problems.push("OPERATOR_CONTACT is not an email or https address: it is not shown");
  // The rest matters only where strangers visit.
  if (!env.VERCEL) return problems;
  if (!env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"))
    problems.push("NEXT_PUBLIC_SITE_URL is not an https address: link previews point nowhere");
  if (!env.OPERATOR_CONTACT)
    problems.push("OPERATOR_CONTACT is missing: visitors have no private way to reach you");
  if (!env.CREATE_CODE) problems.push("CREATE_CODE is missing: anybody can create tournaments");
  return problems;
}
