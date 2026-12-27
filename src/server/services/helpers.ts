import { addHelperBody, type AddHelperBody } from "@/lib/api-schemas";
import { helperPrefix, HELPER_ROLES, type HelperRole, type Role } from "@/lib/roles";
import { changeTournament, type Admin, type Db } from "../db";
import { ServiceError } from "../errors";
import { generateAdminToken, hashToken } from "../security";
import { authorizeAdmin } from "./tournaments";

export const MAX_HELPERS = 30;

export interface HelperEntry {
  id: string;
  name: string;
  role: HelperRole;
  createdAt: string;
}

/** Whose code this is. Missing and wrong ones get the same UNAUTHORIZED as for the owner. */
export async function identify(
  db: Db,
  slug: string,
  token: string | null,
): Promise<{ admin: Admin; role: Role }> {
  if (token && HELPER_ROLES.some((role) => token.startsWith(helperPrefix(role)))) {
    // Looked up by its hash, so how long it takes says nothing about the code.
    const helper = await db.helper.findFirst({
      where: { tokenHash: hashToken(token), tournament: { slug } },
    });
    if (helper) {
      const { id, name, tournamentId } = helper;
      const role = helper.role as HelperRole;
      return { admin: { id: tournamentId, helper: { id, name, role } }, role };
    }
  }
  const { id } = await authorizeAdmin(db, slug, token);
  return { admin: { id, adminTokenHash: hashToken(token ?? "") }, role: "OWNER" };
}

export async function listHelpers(db: Db, tournamentId: string): Promise<HelperEntry[]> {
  const rows = await db.helper.findMany({
    where: { tournamentId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(({ id, name, role, createdAt }) => ({
    id,
    name,
    role: role as HelperRole,
    createdAt: createdAt.toISOString(),
  }));
}

/** Let somebody in with a link of their own. Its code is returned once and stored only as a hash. */
export async function addHelper(
  db: Db,
  admin: string | Admin,
  input: AddHelperBody,
): Promise<{ helper: HelperEntry; token: string }> {
  const { name, role } = addHelperBody.parse(input);
  const token = helperPrefix(role) + generateAdminToken();
  const row = await changeTournament(db, admin, async (tx, tournamentId) => {
    if ((await tx.helper.count({ where: { tournamentId } })) >= MAX_HELPERS)
      throw new ServiceError("VALIDATION", `A tournament can have at most ${MAX_HELPERS} helpers`);
    return tx.helper.create({ data: { tournamentId, name, role, tokenHash: hashToken(token) } });
  });
  return { helper: { id: row.id, name, role, createdAt: row.createdAt.toISOString() }, token };
}

/** Cancel one link. It stops at once, also for a change of theirs that is still in line. */
export async function removeHelper(db: Db, admin: string | Admin, id: string): Promise<void> {
  await changeTournament(db, admin, async (tx, tournamentId) => {
    const { count } = await tx.helper.deleteMany({ where: { id, tournamentId } });
    if (count === 0) throw new ServiceError("NOT_FOUND", "Helper not found");
  });
}
