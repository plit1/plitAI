-- CreateEnum
CREATE TYPE "ExamYn" AS ENUM ('UNKNOWN', 'YES', 'NO');

-- CreateTable
CREATE TABLE "ExamRegistration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "examNoEnc" TEXT NOT NULL,
    "examNoMasked" TEXT NOT NULL,
    "applied" "ExamYn" NOT NULL DEFAULT 'UNKNOWN',
    "ticket" "ExamYn" NOT NULL DEFAULT 'UNKNOWN',
    "consentVersion" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "history" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExamRegistration_userId_idx" ON "ExamRegistration"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamRegistration_enrollmentId_stage_key" ON "ExamRegistration"("enrollmentId", "stage");

-- AddForeignKey
ALTER TABLE "ExamRegistration" ADD CONSTRAINT "ExamRegistration_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
