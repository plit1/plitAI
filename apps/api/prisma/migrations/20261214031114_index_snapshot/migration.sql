-- CreateTable
CREATE TABLE "IndexSnapshot" (
    "id" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "value" INTEGER,
    "trigger" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IndexSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IndexSnapshot_enrollmentId_createdAt_idx" ON "IndexSnapshot"("enrollmentId", "createdAt");

-- AddForeignKey
ALTER TABLE "IndexSnapshot" ADD CONSTRAINT "IndexSnapshot_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
