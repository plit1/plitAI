-- CreateTable
CREATE TABLE "AdSettlement" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "advertiserName" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "creditCount" INTEGER NOT NULL,
    "creditAmount" INTEGER NOT NULL,
    "reversalCount" INTEGER NOT NULL,
    "reversalAmount" INTEGER NOT NULL,
    "supplyAmount" INTEGER NOT NULL,
    "vatAmount" INTEGER NOT NULL,
    "totalAmount" INTEGER NOT NULL,
    "entryIds" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "bizNo" TEXT,
    "bizName" TEXT,
    "invoiceNo" TEXT,
    "invoiceIssuedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "note" TEXT,
    "voidReason" TEXT,
    "createdById" TEXT NOT NULL,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdSettlement_period_status_idx" ON "AdSettlement"("period", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AdSettlement_period_advertiserName_revision_key" ON "AdSettlement"("period", "advertiserName", "revision");
