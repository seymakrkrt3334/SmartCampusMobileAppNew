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

// Ders programı düzenlemesi (oluştur/güncelle/sil) yalnızca yönetici tarafından yapılır.
// Akademisyen sadece görüntüleyebilir; kendi haftalık programını /api/schedule üzerinden alır.
router.get("/schedule-entries", authorizeRoles("ADMIN", "FACULTY"), listScheduleEntries);
router.post("/schedule-entries", authorizeRoles("ADMIN"), createScheduleEntry);
router.put("/schedule-entries/:id", authorizeRoles("ADMIN"), updateScheduleEntry);
router.delete("/schedule-entries/:id", authorizeRoles("ADMIN"), deleteScheduleEntry);

router.get("/students", authorizeRoles("ADMIN"), listStudents);
router.post("/students/bulk-assign-emails", authorizeRoles("ADMIN"), bulkAssignStudentsByEmails);
router.patch("/students/:userId/program-class", authorizeRoles("ADMIN"), patchStudentProgramClass);

module.exports = router;
