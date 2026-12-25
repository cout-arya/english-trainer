-- CreateTable
CREATE TABLE "profile" (
    "userId" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "interviewDate" TEXT,
    "dailyMinutes" INTEGER NOT NULL,
    "resumeText" TEXT NOT NULL DEFAULT '',
    "jobDescription" TEXT NOT NULL DEFAULT '',
    "fillerWords" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "question" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "baseline" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "sounds" JSONB NOT NULL DEFAULT '{}',
    "activeDays" INTEGER,

    CONSTRAINT "baseline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "baselineId" TEXT,
    "step" TEXT,
    "prompt" TEXT NOT NULL,
    "transcript" TEXT NOT NULL,
    "speechMs" INTEGER NOT NULL,
    "words" INTEGER NOT NULL,
    "longPauses" INTEGER NOT NULL,
    "fillers" INTEGER NOT NULL,
    "repeats" INTEGER NOT NULL,
    "covered" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "question_userId_idx" ON "question"("userId");

-- CreateIndex
CREATE INDEX "baseline_userId_idx" ON "baseline"("userId");

-- CreateIndex
CREATE INDEX "attempt_userId_idx" ON "attempt"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_baselineId_step_key" ON "attempt"("baselineId", "step");

-- AddForeignKey
ALTER TABLE "profile" ADD CONSTRAINT "profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question" ADD CONSTRAINT "question_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "baseline" ADD CONSTRAINT "baseline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_baselineId_fkey" FOREIGN KEY ("baselineId") REFERENCES "baseline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

