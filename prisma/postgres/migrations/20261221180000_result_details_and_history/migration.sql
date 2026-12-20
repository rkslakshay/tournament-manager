-- AlterTable
ALTER TABLE "Match" ADD COLUMN "details" JSONB;

-- AlterTable
ALTER TABLE "Team" ADD COLUMN "adjustments" JSONB;
ALTER TABLE "Team" ADD COLUMN "voided" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Change" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" TEXT NOT NULL,
    "matchId" TEXT,
    "teamId" TEXT,
    "detail" JSONB NOT NULL,

    CONSTRAINT "Change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Change_tournamentId_at_idx" ON "Change"("tournamentId", "at");

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;
