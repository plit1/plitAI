-- CreateTable
CREATE TABLE "CertRecTag" (
    "certId" TEXT NOT NULL,
    "interests" JSONB,
    "jobs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CertRecTag_pkey" PRIMARY KEY ("certId")
);

-- CreateTable
CREATE TABLE "FinderWeightVersion" (
    "id" TEXT NOT NULL,
    "weights" JSONB NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinderWeightVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecommendationRun" (
    "id" TEXT NOT NULL,
    "engine" TEXT NOT NULL,
    "weights" JSONB NOT NULL,
    "input" JSONB NOT NULL,
    "top" JSONB NOT NULL,
    "starter" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecommendationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecommendationEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "runId" TEXT,
    "certId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecommendationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedRecommendation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "top" JSONB NOT NULL,
    "engine" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecommendationRun_createdAt_idx" ON "RecommendationRun"("createdAt");

-- CreateIndex
CREATE INDEX "RecommendationEvent_type_idx" ON "RecommendationEvent"("type");

-- CreateIndex
CREATE INDEX "SavedRecommendation_userId_createdAt_idx" ON "SavedRecommendation"("userId", "createdAt");
