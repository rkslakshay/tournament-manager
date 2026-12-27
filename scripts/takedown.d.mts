/** The last part of the address of a public page, or that part alone. */
export function slugOf(address: string): string;

/** Show a tournament to whoever runs the site, or remove it. */
export function takedown(
  db: import("@prisma/client").PrismaClient,
  address: string,
  remove: boolean,
): Promise<{ ok: boolean; text: string }>;
