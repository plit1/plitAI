-- AlterEnum
ALTER TYPE "OfferingStatus" ADD VALUE 'upcoming';

-- AlterTable
ALTER TABLE "ChallengeOffering" ADD COLUMN     "opensAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "OpenAlert" (
    "userId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenAlert_pkey" PRIMARY KEY ("userId","offeringId")
);

-- CreateIndex
CREATE INDEX "OpenAlert_offeringId_idx" ON "OpenAlert"("offeringId");

-- AddForeignKey
ALTER TABLE "OpenAlert" ADD CONSTRAINT "OpenAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpenAlert" ADD CONSTRAINT "OpenAlert_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ChallengeOffering"("id") ON DELETE CASCADE ON UPDATE CASCADE;
