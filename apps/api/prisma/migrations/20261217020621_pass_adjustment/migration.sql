-- CreateTable
CREATE TABLE "PassAdjustment" (
    "id" TEXT NOT NULL,
    "passId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "beforeExpiresAt" TIMESTAMP(3) NOT NULL,
    "afterExpiresAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PassAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PassAdjustment_passId_idx" ON "PassAdjustment"("passId");

-- CreateIndex
CREATE INDEX "PassAdjustment_offeringId_idx" ON "PassAdjustment"("offeringId");

-- AddForeignKey
ALTER TABLE "PassAdjustment" ADD CONSTRAINT "PassAdjustment_passId_fkey" FOREIGN KEY ("passId") REFERENCES "BoosterPass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
