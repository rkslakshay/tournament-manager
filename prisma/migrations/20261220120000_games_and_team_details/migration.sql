-- AlterTable
ALTER TABLE "Match" ADD COLUMN "games" JSONB;

-- AlterTable
ALTER TABLE "Team" ADD COLUMN "rating" INTEGER;
ALTER TABLE "Team" ADD COLUMN "region" TEXT;
