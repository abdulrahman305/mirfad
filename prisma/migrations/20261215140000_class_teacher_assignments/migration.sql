CREATE TABLE "ClassTeacherAssignment" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "teacherUserId" TEXT NOT NULL,
    "subject" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClassTeacherAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClassTeacherAssignment_institutionId_classGroupId_teacherUserId_key"
    ON "ClassTeacherAssignment"("institutionId", "classGroupId", "teacherUserId");
CREATE INDEX "ClassTeacherAssignment_institutionId_teacherUserId_idx"
    ON "ClassTeacherAssignment"("institutionId", "teacherUserId");
CREATE INDEX "ClassTeacherAssignment_institutionId_classGroupId_idx"
    ON "ClassTeacherAssignment"("institutionId", "classGroupId");

ALTER TABLE "ClassTeacherAssignment" ADD CONSTRAINT "ClassTeacherAssignment_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassTeacherAssignment" ADD CONSTRAINT "ClassTeacherAssignment_classGroupId_fkey"
    FOREIGN KEY ("classGroupId") REFERENCES "ClassGroup"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
