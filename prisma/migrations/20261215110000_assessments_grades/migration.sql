CREATE TYPE "AssessmentStatus" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "Assessment" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "maxScore" DECIMAL(8,2) NOT NULL,
    "status" "AssessmentStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GradeRecord" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "score" DECIMAL(8,2) NOT NULL,
    "enteredById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GradeRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Assessment_id_institutionId_key"
    ON "Assessment"("id", "institutionId");
CREATE INDEX "Assessment_institutionId_classGroupId_status_idx"
    ON "Assessment"("institutionId", "classGroupId", "status");
CREATE INDEX "Assessment_institutionId_createdAt_idx"
    ON "Assessment"("institutionId", "createdAt");
CREATE UNIQUE INDEX "GradeRecord_assessmentId_studentId_key"
    ON "GradeRecord"("assessmentId", "studentId");
CREATE INDEX "GradeRecord_studentId_createdAt_idx"
    ON "GradeRecord"("studentId", "createdAt");

ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_classGroupId_fkey"
    FOREIGN KEY ("classGroupId") REFERENCES "ClassGroup"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GradeRecord" ADD CONSTRAINT "GradeRecord_assessmentId_fkey"
    FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GradeRecord" ADD CONSTRAINT "GradeRecord_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "Student"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
