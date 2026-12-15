CREATE TYPE "TimetableStatus" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "TimetablePlan" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "daysPerWeek" INTEGER NOT NULL DEFAULT 5,
    "periodsPerDay" INTEGER NOT NULL DEFAULT 7,
    "status" "TimetableStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TimetablePlan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TimetableRequirement" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "teacherUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "periodsPerWeek" INTEGER NOT NULL,
    "roomName" TEXT,
    CONSTRAINT "TimetableRequirement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TimetableSlot" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "teacherUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "roomName" TEXT,
    "dayOfWeek" INTEGER NOT NULL,
    "periodIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimetableSlot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TeacherAvailability" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "teacherUserId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "periodIndex" INTEGER NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "TeacherAvailability_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TimetablePlan_institutionId_academicYear_status_idx"
    ON "TimetablePlan"("institutionId", "academicYear", "status");
CREATE INDEX "TimetableRequirement_planId_classGroupId_idx"
    ON "TimetableRequirement"("planId", "classGroupId");
CREATE INDEX "TimetableRequirement_planId_teacherUserId_idx"
    ON "TimetableRequirement"("planId", "teacherUserId");
CREATE UNIQUE INDEX "TimetableSlot_planId_classGroupId_dayOfWeek_periodIndex_key"
    ON "TimetableSlot"("planId", "classGroupId", "dayOfWeek", "periodIndex");
CREATE INDEX "TimetableSlot_planId_teacherUserId_dayOfWeek_periodIndex_idx"
    ON "TimetableSlot"("planId", "teacherUserId", "dayOfWeek", "periodIndex");
CREATE INDEX "TimetableSlot_planId_roomName_dayOfWeek_periodIndex_idx"
    ON "TimetableSlot"("planId", "roomName", "dayOfWeek", "periodIndex");
CREATE UNIQUE INDEX "TeacherAvailability_institutionId_teacherUserId_dayOfWeek_periodIndex_key"
    ON "TeacherAvailability"("institutionId", "teacherUserId", "dayOfWeek", "periodIndex");
CREATE INDEX "TeacherAvailability_institutionId_teacherUserId_idx"
    ON "TeacherAvailability"("institutionId", "teacherUserId");

ALTER TABLE "TimetablePlan" ADD CONSTRAINT "TimetablePlan_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimetableRequirement" ADD CONSTRAINT "TimetableRequirement_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "TimetablePlan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimetableRequirement" ADD CONSTRAINT "TimetableRequirement_classGroupId_fkey"
    FOREIGN KEY ("classGroupId") REFERENCES "ClassGroup"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "TimetablePlan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_classGroupId_fkey"
    FOREIGN KEY ("classGroupId") REFERENCES "ClassGroup"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeacherAvailability" ADD CONSTRAINT "TeacherAvailability_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
