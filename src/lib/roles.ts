/** What a helper may do. The owner, who has the admin link, may do everything. */
export const HELPER_ROLES = ["SCORER", "ORGANIZER"] as const;
export type HelperRole = (typeof HELPER_ROLES)[number];
export type Role = HelperRole | "OWNER";

/** Each may do what those before it may. */
const ORDER: readonly Role[] = ["SCORER", "ORGANIZER", "OWNER"];

/**
 * @example
 * mayDo("ORGANIZER", "SCORER"); // true
 */
export const mayDo = (role: Role, needed: Role): boolean =>
  ORDER.indexOf(role) >= ORDER.indexOf(needed);

export const ROLE_LABELS: Record<HelperRole, string> = {
  SCORER: "Scorekeeper",
  ORGANIZER: "Co-organizer",
};

/** A helper's code says what it is for. A dot never occurs in the code of an owner. */
export const helperPrefix = (role: HelperRole): string => `${role.toLowerCase()}.`;

/**
 * The role a code claims to have, so that a page can show the right parts at once. The server asks
 * the database and never this.
 */
export const claimedRole = (token: string): Role =>
  HELPER_ROLES.find((role) => token.startsWith(helperPrefix(role))) ?? "OWNER";
