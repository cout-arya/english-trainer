-- AlterTable
ALTER TABLE "attempt" ADD COLUMN     "conversationId" TEXT,
ADD COLUMN     "question" INTEGER,
ADD COLUMN     "review" JSONB,
ADD COLUMN     "roundsId" TEXT;

-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'talk',
ADD COLUMN     "plan" JSONB;

-- AlterTable
ALTER TABLE "turn" ADD COLUMN     "question" INTEGER;

-- CreateTable
CREATE TABLE "round_set" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "storyId" TEXT,
    "day" TEXT NOT NULL,
    "review" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "round_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "story" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "theme" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "situation" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "story_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "round_set_userId_day_idx" ON "round_set"("userId", "day");

-- CreateIndex
CREATE INDEX "story_userId_idx" ON "story"("userId");

-- CreateIndex
CREATE INDEX "attempt_conversationId_idx" ON "attempt"("conversationId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_roundsId_step_key" ON "attempt"("roundsId", "step");

-- AddForeignKey
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_roundsId_fkey" FOREIGN KEY ("roundsId") REFERENCES "round_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "round_set" ADD CONSTRAINT "round_set_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "round_set" ADD CONSTRAINT "round_set_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "story"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "story" ADD CONSTRAINT "story_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

