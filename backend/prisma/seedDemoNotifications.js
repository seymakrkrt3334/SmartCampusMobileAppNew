/* eslint-disable no-console */
/**
 * Demo kullanıcılar ve tüm öğrenci/akademisyenlere örnek uygulama içi bildirimler.
 */
async function ensureDemoNotifications(prisma) {
  const targets = await prisma.user.findMany({
    where: { role: { in: ["STUDENT", "FACULTY", "ADMIN"] } },
    select: { id: true, role: true, email: true, name: true },
    orderBy: { id: "asc" },
  });
  if (!targets.length) return;

  const existing = await prisma.appNotification.count();
  if (existing > 500) {
    console.log(`Seed: bildirim zaten var (${existing}), atlandı.`);
    return;
  }

  const student = targets.find((u) => u.email === "student@smartcampus.local");
  const faculty = targets.find((u) => u.email === "faculty@smartcampus.local");
  const admin = targets.find((u) => u.role === "ADMIN");

  const rows = [];

  if (student) {
    rows.push(
      {
        userId: student.id,
        type: "GENERAL",
        title: "Smart Campus'e hoş geldiniz",
        body: "Ders programı, sınıf doluluk ve duyurular artık tek uygulamada.",
        linkKind: null,
      },
      {
        userId: student.id,
        type: "SCHEDULE",
        title: "Bugünkü dersleriniz",
        body: "Program sekmesinden haftalık ders çizelgenizi görüntüleyin.",
        linkKind: "schedule",
      },
      {
        userId: student.id,
        type: "ANNOUNCEMENT",
        title: "Yeni kampüs duyurusu",
        body: "Duyurular bölümünde yemekhane ve etkinlik güncellemeleri yayınlandı.",
        linkKind: "announcements",
      },
      {
        userId: student.id,
        type: "CLASSROOM",
        title: "Sınıf doluluk güncellendi",
        body: "Sınıflar sekmesinde salonların DOLU/BOŞ durumunu canlı takip edebilirsiniz.",
        linkKind: "classrooms",
      },
      {
        userId: student.id,
        type: "MESSAGE",
        title: "Danışmanınızdan mesaj",
        body: "Staj evraklarını bu hafta sonuna kadar öğrenci işlerine teslim edin.",
        linkKind: "feedback",
      }
    );
  }

  if (faculty) {
    rows.push(
      {
        userId: faculty.id,
        type: "FACULTY_ALERT",
        title: "Derslik çakışması uyarısı",
        body: "Sıradaki dersinizde salon dolu olabilir. Boş sınıf seçip duyuru ile öğrencilere bildirin.",
        linkKind: "classrooms",
      },
      {
        userId: faculty.id,
        type: "SCHEDULE",
        title: "Telafi dersi planlandı",
        body: "Telafi & Etkinlik ekranından yeni oturum ekleyebilirsiniz.",
        linkKind: "faculty_plan",
      },
      {
        userId: faculty.id,
        type: "GENERAL",
        title: "Bildirimler aktif",
        body: "Uygulama içi bildirimler bu ekranda listelenir. (Expo Go'da telefon push kısıtlı olabilir.)",
        linkKind: null,
      }
    );
  }

  if (admin) {
    rows.push({
      userId: admin.id,
      type: "GENERAL",
      title: "Yönetici paneli",
      body: "Duyuru ve etkinlik eklemek için ana sayfadaki kısayolları kullanın.",
      linkKind: "announcements",
    });
  }

  const students = targets.filter((u) => u.role === "STUDENT" && u.id !== student?.id).slice(0, 200);
  for (const u of students) {
    rows.push({
      userId: u.id,
      type: "GENERAL",
      title: "Kampüs bildirimi",
      body: `${u.name}, yemekhane menüsü ve etkinlik takvimi güncellendi.`,
      linkKind: "announcements",
    });
  }

  const facultyPool = targets.filter((u) => u.role === "FACULTY" && u.id !== faculty?.id).slice(0, 80);
  for (const u of facultyPool) {
    rows.push({
      userId: u.id,
      type: "FACULTY_ALERT",
      title: "Derslik durumu",
      body: "Sınıflar ekranından fakültenize bağlı salonların anlık doluluğunu kontrol edin.",
      linkKind: "classrooms",
    });
  }

  if (rows.length) {
    await prisma.appNotification.createMany({ data: rows });
  }
  console.log(`Seed OK: ${rows.length} uygulama içi bildirim oluşturuldu.`);
}

module.exports = { ensureDemoNotifications };
