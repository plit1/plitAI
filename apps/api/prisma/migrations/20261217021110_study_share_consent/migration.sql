/*
  Warnings:

  - A unique constraint covering the columns `[shareKey]` on the table `ChatMessage` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "shareKey" TEXT;

-- CreateTable
CREATE TABLE "StudyShareConsent" (
    "userId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyShareConsent_pkey" PRIMARY KEY ("userId","roomId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatMessage_shareKey_key" ON "ChatMessage"("shareKey");

-- AddForeignKey
ALTER TABLE "StudyShareConsent" ADD CONSTRAINT "StudyShareConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
