-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "signUpOpen" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Change" ADD COLUMN     "by" TEXT;

-- CreateTable
CREATE TABLE "Helper" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Helper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignUp" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignUp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Helper_tokenHash_key" ON "Helper"("tokenHash");

-- CreateIndex
CREATE INDEX "Helper_tournamentId_idx" ON "Helper"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "SignUp_tournamentId_nameKey_key" ON "SignUp"("tournamentId", "nameKey");

-- AddForeignKey
ALTER TABLE "Helper" ADD CONSTRAINT "Helper_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignUp" ADD CONSTRAINT "SignUp_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

