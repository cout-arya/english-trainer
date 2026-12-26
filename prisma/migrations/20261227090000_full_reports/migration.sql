-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "lesson" JSONB,
ADD COLUMN     "report" JSONB;

-- AlterTable
ALTER TABLE "turn" ADD COLUMN     "repeats" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sounds" JSONB;

-- AlterTable
ALTER TABLE "correction" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'grammar',
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rule" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "turnId" TEXT;

