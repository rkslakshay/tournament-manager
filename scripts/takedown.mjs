// For whoever runs a site: look at one tournament, or remove it after a complaint, without its admin
// link. Works on the database in DATABASE_URL.
//   node --env-file=<file with DATABASE_URL> scripts/takedown.mjs <address>
//   node --env-file=<file with DATABASE_URL> scripts/takedown.mjs <address> --remove
import { PrismaClient } from "@prisma/client";

/** The last part of the address of a public page, or that part alone. */
export const slugOf = (address) => address.match(/\/t\/([^/?#]+)/)?.[1] ?? address;

/** What whoever runs the site needs to see before touching a tournament. */
export async function describe(db, address) {
  const slug = slugOf(address);
  const found = await db.tournament.findUnique({
    where: { slug },
    include: {
      teams: { orderBy: { seed: "asc" } },
      _count: { select: { changes: true, helpers: true } },
    },
  });
  if (!found) return { found, text: `There is no tournament "${slug}".` };
  const text = [
    `Tournament  ${found.name} (${found.sport})`,
    `Status      ${found.status}, created ${found.createdAt.toISOString()}`,
    `Changes     ${found._count.changes}, helpers ${found._count.helpers}`,
    `Teams       ${found.teams.map((t) => t.name).join(", ") || "none"}`,
  ].join("\n");
  return { found, text };
}

/** What to say, and whether it worked. Removes only when told to; there is no way back but a backup. */
export async function takedown(db, address, remove) {
  const { found, text: about } = await describe(db, address);
  if (!found) return { ok: false, text: about };
  if (!remove)
    return { ok: true, text: `${about}\nNothing was changed. Add --remove to remove it.` };
  await db.tournament.delete({ where: { id: found.id } });
  return { ok: true, text: `${about}\nREMOVED, with everything in it.` };
}

if (process.argv[1]?.endsWith("takedown.mjs")) {
  const [address, option, ...more] = process.argv.slice(2);
  if (!address || address.startsWith("-") || more.length > 0 || (option && option !== "--remove")) {
    console.error("Usage: node scripts/takedown.mjs <address of the public page> [--remove]");
    process.exit(1);
  }
  const db = new PrismaClient();
  try {
    const { ok, text } = await takedown(db, address, option === "--remove");
    console.log(text);
    process.exitCode = ok ? 0 : 1;
  } finally {
    await db.$disconnect();
  }
}
