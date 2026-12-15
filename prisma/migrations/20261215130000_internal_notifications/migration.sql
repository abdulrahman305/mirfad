CREATE TYPE "MessageDraftStatus" AS ENUM ('DRAFT', 'SENT');

CREATE TABLE "MessageDraft" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "MessageDraftStatus" NOT NULL DEFAULT 'DRAFT',
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MessageDraft_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "draftId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Notification_draftId_key" ON "Notification"("draftId");
CREATE INDEX "MessageDraft_institutionId_status_createdAt_idx"
    ON "MessageDraft"("institutionId", "status", "createdAt");
CREATE INDEX "MessageDraft_recipientId_createdAt_idx" ON "MessageDraft"("recipientId", "createdAt");
CREATE INDEX "Notification_recipientId_readAt_createdAt_idx"
    ON "Notification"("recipientId", "readAt", "createdAt");
CREATE INDEX "Notification_institutionId_createdAt_idx"
    ON "Notification"("institutionId", "createdAt");

ALTER TABLE "MessageDraft" ADD CONSTRAINT "MessageDraft_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientId_fkey"
    FOREIGN KEY ("recipientId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_draftId_fkey"
    FOREIGN KEY ("draftId") REFERENCES "MessageDraft"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
