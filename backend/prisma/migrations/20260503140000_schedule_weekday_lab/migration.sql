-- AlterTable
ALTER TABLE "CourseScheduleEntry" ADD COLUMN     "weekdayIndex" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "CourseScheduleEntry" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "CourseScheduleEntry" ADD COLUMN     "lessonKind" TEXT NOT NULL DEFAULT 'THEORY';

UPDATE "CourseScheduleEntry" SET "weekdayIndex" = CASE "dayOfWeek"
  WHEN 'Pazartesi' THEN 1
  WHEN 'Salı' THEN 2
  WHEN 'Çarşamba' THEN 3
  WHEN 'Perşembe' THEN 4
  WHEN 'Cuma' THEN 5
  WHEN 'Cumartesi' THEN 6
  WHEN 'Pazar' THEN 7
  ELSE 1
END;
