-- AlterTable
ALTER TABLE "attempt" ADD COLUMN     "day" TEXT;

-- AlterTable
ALTER TABLE "correction" ADD COLUMN     "puzzledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "puzzle" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "correctionId" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "wrong" TEXT[],
    "why" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "puzzle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "puzzle_answer" (
    "userId" TEXT NOT NULL,
    "puzzleId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "right" BOOLEAN NOT NULL,

    CONSTRAINT "puzzle_answer_pkey" PRIMARY KEY ("userId","puzzleId","day")
);

-- CreateIndex
CREATE INDEX "puzzle_userId_idx" ON "puzzle"("userId");

-- AddForeignKey
ALTER TABLE "puzzle" ADD CONSTRAINT "puzzle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "puzzle" ADD CONSTRAINT "puzzle_correctionId_fkey" FOREIGN KEY ("correctionId") REFERENCES "correction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "puzzle_answer" ADD CONSTRAINT "puzzle_answer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
