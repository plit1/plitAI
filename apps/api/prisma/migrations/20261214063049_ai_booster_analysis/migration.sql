-- CreateTable
CREATE TABLE "AiAnalysis" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "input" JSONB NOT NULL,
    "testScore" INTEGER NOT NULL,
    "dailyMin" INTEGER NOT NULL,
    "value" INTEGER,
    "basis" TEXT NOT NULL,
    "index" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiAnalysis_userId_offeringId_createdAt_idx" ON "AiAnalysis"("userId", "offeringId", "createdAt");
