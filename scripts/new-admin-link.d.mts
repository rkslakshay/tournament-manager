/** Show a tournament to whoever runs the site, or give it a new admin link. */
export function newAdminLink(
  db: import("@prisma/client").PrismaClient,
  address: string,
  replace: boolean,
): Promise<{ ok: boolean; text: string }>;
