-- CreateTable
CREATE TABLE "Faculty" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Faculty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" SERIAL NOT NULL,
    "facultyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "programDurationYears" INTEGER NOT NULL,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramClass" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "classYear" INTEGER NOT NULL,

    CONSTRAINT "ProgramClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseScheduleEntry" (
    "id" SERIAL NOT NULL,
    "programClassId" INTEGER NOT NULL,
    "dayOfWeek" TEXT NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "classroom" TEXT NOT NULL,
    "instructor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseScheduleEntry_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "programClassId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Department_facultyId_name_key" ON "Department"("facultyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramClass_departmentId_classYear_key" ON "ProgramClass"("departmentId", "classYear");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramClass" ADD CONSTRAINT "ProgramClass_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseScheduleEntry" ADD CONSTRAINT "CourseScheduleEntry_programClassId_fkey" FOREIGN KEY ("programClassId") REFERENCES "ProgramClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_programClassId_fkey" FOREIGN KEY ("programClassId") REFERENCES "ProgramClass"("id") ON DELETE SET NULL ON UPDATE CASCADE;
