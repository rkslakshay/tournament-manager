// For whoever runs a site: a new admin link for an organizer who lost theirs. The old one stops at once.
// First make sure who is asking: docs/DEPLOYMENT.md, "Lost or leaked admin link".
//   node --env-file=<file with DATABASE_URL> scripts/new-admin-link.mjs https://your-site/t/<address>
//   node --env-file=<file with DATABASE_URL> scripts/new-admin-link.mjs https://your-site/t/<address> --replace
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { describe } from "./takedown.mjs";

/** What to say, and whether it worked. The link is in it only when `replace` made a new one. */
export async function newAdminLink(db, address, replace) {
  // The whole address, because the new link needs the site as well.
  if (!URL.canParse(address) || !new URL(address).pathname.startsWith("/t/"))
    return { ok: false, text: "Give the whole address of the public page, with https://." };
  const { found, text: about } = await describe(db, address);
  if (!found) return { ok: false, text: about };
  if (!replace)
    return { ok: true, text: `${about}\nNothing was changed. Add --replace to make a new link.` };
  const code = randomBytes(32).toString("base64url");
  await db.tournament.update({
    where: { id: found.id },
    data: {
      adminTokenHash: createHash("sha256").update(code).digest("hex"),
      // A replacement somebody prepared with the old link must not work afterwards.
      pendingTokenHash: null,
    },
  });
  const link = `${new URL(address).origin}/t/${found.slug}/admin#token=${code}`;
  return {
    ok: true,
    text: `${about}\nThe old admin link has stopped working. Links of helpers go on. The new one, shown only now:\n${link}`,
  };
}

if (process.argv[1]?.endsWith("new-admin-link.mjs")) {
  const [address, option, ...more] = process.argv.slice(2);
  if (!address || more.length > 0 || (option && option !== "--replace")) {
    console.error(
      "Usage: node scripts/new-admin-link.mjs <address of the public page> [--replace]",
    );
    process.exit(1);
  }
  const db = new PrismaClient();
  try {
    const { ok, text } = await newAdminLink(db, address, option === "--replace");
    console.log(text);
    process.exitCode = ok ? 0 : 1;
  } finally {
    await db.$disconnect();
  }
}
