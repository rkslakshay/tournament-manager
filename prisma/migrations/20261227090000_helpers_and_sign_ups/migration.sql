-- AlterTable
-- Not the new copy of the table that Prisma writes for this: that drops the old one.
ALTER TABLE "Tournament" ADD COLUMN "signUpOpen" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Change" ADD COLUMN "by" TEXT;

-- CreateTable
CREATE TABLE "Helper" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Helper_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SignUp" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SignUp_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Helper_tokenHash_key" ON "Helper"("tokenHash");

-- CreateIndex
CREATE INDEX "Helper_tournamentId_idx" ON "Helper"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "SignUp_tournamentId_nameKey_key" ON "SignUp"("tournamentId", "nameKey");

