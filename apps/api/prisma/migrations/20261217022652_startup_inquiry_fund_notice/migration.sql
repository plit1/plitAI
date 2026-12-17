-- CreateTable
CREATE TABLE "StartupInquiry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "partnerName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "timing" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "memo" TEXT,
    "consentVersion" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "isDemoPartner" BOOLEAN NOT NULL,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StartupInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StartupInquiryEvent" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "by" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StartupInquiryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundNotice" (
    "id" TEXT NOT NULL,
    "sido" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "url" TEXT,
    "note" TEXT,
    "rate" TEXT,
    "limit" TEXT,
    "basis" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StartupInquiry_userId_createdAt_idx" ON "StartupInquiry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "StartupInquiry_status_createdAt_idx" ON "StartupInquiry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "StartupInquiryEvent_inquiryId_createdAt_idx" ON "StartupInquiryEvent"("inquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "FundNotice_sido_status_idx" ON "FundNotice"("sido", "status");

-- AddForeignKey
ALTER TABLE "StartupInquiryEvent" ADD CONSTRAINT "StartupInquiryEvent_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "StartupInquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
