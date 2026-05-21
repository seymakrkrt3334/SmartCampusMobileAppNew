const express = require("express");
const {
  listFacultiesTree,
  createFaculty,
  createDepartment,
  updateDepartmentDuration,
  listScheduleEntries,
  createScheduleEntry,
  updateScheduleEntry,
  deleteScheduleEntry,
  listFacultyTeaching,
  createMakeupLesson,
  listStudents,
  bulkAssignStudentsByEmails,
  patchStudentProgramClass,
} = require("../controllers/academicController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/faculties", authorizeRoles("ADMIN", "FACULTY"), listFacultiesTree);
router.post("/faculties", authorizeRoles("ADMIN"), createFaculty);
router.post("/departments", authorizeRoles("ADMIN"), createDepartment);
router.patch("/departments/:id/duration", authorizeRoles("ADMIN"), updateDepartmentDuration);

// Ders programı: yönetici tüm sınıflar; akademisyen yalnızca atandığı sınıfları düzenler.
router.get("/schedule-entries", authorizeRoles("ADMIN", "FACULTY"), listScheduleEntries);
router.get("/faculty-teaching", authorizeRoles("ADMIN", "FACULTY"), listFacultyTeaching);
router.post("/makeup-lessons", authorizeRoles("ADMIN", "FACULTY"), createMakeupLesson);
router.post("/schedule-entries", authorizeRoles("ADMIN", "FACULTY"), createScheduleEntry);
router.put("/schedule-entries/:id", authorizeRoles("ADMIN", "FACULTY"), updateScheduleEntry);
router.delete("/schedule-entries/:id", authorizeRoles("ADMIN", "FACULTY"), deleteScheduleEntry);

router.get("/students", authorizeRoles("ADMIN"), listStudents);
router.post("/students/bulk-assign-emails", authorizeRoles("ADMIN"), bulkAssignStudentsByEmails);
router.patch("/students/:userId/program-class", authorizeRoles("ADMIN"), patchStudentProgramClass);

module.exports = router;
