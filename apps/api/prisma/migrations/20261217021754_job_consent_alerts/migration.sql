-- CreateTable
CREATE TABLE "JobSettings" (
    "userId" TEXT NOT NULL,
    "recommendConsent" BOOLEAN NOT NULL DEFAULT false,
    "recommendConsentAt" TIMESTAMP(3),
    "alertJoin" BOOLEAN NOT NULL DEFAULT true,
    "alertClear" BOOLEAN NOT NULL DEFAULT true,
    "alertDeadline" BOOLEAN NOT NULL DEFAULT true,
    "alertNew" BOOLEAN NOT NULL DEFAULT false,
    "alertNewSince" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobSettings_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "JobConsentLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "agreed" BOOLEAN NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobConsentLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobConsentLog_userId_createdAt_idx" ON "JobConsentLog"("userId", "createdAt");
