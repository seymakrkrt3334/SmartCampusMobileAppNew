/* eslint-disable no-console */
/**
 * Toplam ~250 öğretim üyesi (10 fakülteye eşit dağıtım), benzersiz isimler (~%20 uluslararası).
 * Her program sınıfında 6 farklı hoca + 6 farklı ders; hoca slotları sabah/öğleden sonra/yoğun program.
 */
const bcrypt = require("bcrypt");
const { facultyPasswordFromEmail } = require("../utils/demoPasswords");

const TARGET_INSTRUCTOR_POOL = 250;

const INTL_NAMES = [
  ["James", "Patterson"], ["Emily", "Watson"], ["Michael", "Brooks"], ["Sarah", "Collins"],
  ["David", "Hughes"], ["Lisa", "Morgan"], ["Robert", "Kelly"], ["Anna", "Schneider"],
  ["Thomas", "Weber"], ["Maria", "Garcia"], ["John", "Foster"], ["Laura", "Bennett"],
  ["Daniel", "Reed"], ["Sophie", "Martin"], ["William", "Hayes"], ["Olivia", "Turner"],
  ["Henry", "Clarke"], ["Emma", "Russell"], ["Noah", "Palmer"], ["Charlotte", "Dixon"],
  ["Ethan", "Brooks"], ["Grace", "Hayes"], ["Lucas", "Foster"], ["Chloe", "Reed"],
  ["Mason", "Cole"], ["Ava", "West"], ["Logan", "Price"], ["Mia", "Grant"], ["Jacob", "Shaw"], ["Ella", "Lane"],
];

const TR_NAMES = [
  ["Kerem", "Aktaş"], ["Meltem", "Ersoy"], ["Burak", "Yücel"], ["Deniz", "Korkmaz"],
  ["Canan", "Şimşek"], ["Oğuz", "Tunç"], ["Pınar", "Güven"], ["Serkan", "Bulut"],
  ["Esra", "Tekin"], ["Volkan", "Acar"], ["Aylin", "Koç"], ["Cem", "Özdemir"],
  ["Gizem", "Arı"], ["Hakan", "Yıldız"], ["İpek", "Doğan"], ["Kaan", "Ertürk"],
  ["Lale", "Fırat"], ["Murat", "Güneş"], ["Nihan", "Işık"], ["Onur", "Karaca"],
  ["Pelin", "Lale"], ["Rıza", "Mutlu"], ["Seda", "Nalbant"], ["Tolga", "Orhan"],
  ["Umut", "Pekkan"], ["Vildan", "Rüzgar"], ["Yasin", "Soylu"], ["Zehra", "Turan"],
  ["Alp", "Uçar"], ["Berna", "Vural"], ["Cihan", "Yalçın"], ["Derya", "Zengin"],
  ["Efe", "Aydın"], ["Fulya", "Bozkurt"], ["Gökhan", "Çetin"], ["Hülya", "Demirtaş"],
  ["İlker", "Engin"], ["Jale", "Filiz"], ["Koray", "Gür"], ["Leyla", "Hakan"],
  ["Mert", "İnan"], ["Nazlı", "Jankat"], ["Ozan", "Kılıç"], ["Pınar", "Liman"],
  ["Rüştü", "Mert"], ["Sibel", "Naz"], ["Tamer", "Ozan"], ["Uğur", "Polat"],
  ["Vera", "Rüştü"], ["Yeliz", "Sert"], ["Zafer", "Tuna"], ["Arda", "Ulu"],
  ["Buse", "Vardar"], ["Cenk", "Yaman"], ["Defne", "Zorlu"], ["Eren", "Akın"],
];

const TITLES = ["Dr.", "Prof. Dr.", "Dr. Öğr. Üyesi", "Öğr. Gör."];

const WEEK_DAYS = [
  { dayOfWeek: "Pazartesi", weekdayIndex: 1 },
  { dayOfWeek: "Salı", weekdayIndex: 2 },
  { dayOfWeek: "Çarşamba", weekdayIndex: 3 },
  { dayOfWeek: "Perşembe", weekdayIndex: 4 },
  { dayOfWeek: "Cuma", weekdayIndex: 5 },
  { dayOfWeek: "Pazartesi", weekdayIndex: 1 },
];

/** 0: sabah yoğun, 1: öğleden sonra, 2: karma (09–17) */
const TIME_PATTERN = {
  0: ["08:30 - 09:20", "09:30 - 10:20", "10:30 - 11:20", "11:30 - 12:20"],
  1: ["13:00 - 13:50", "14:00 - 14:50", "15:00 - 15:50", "16:00 - 16:50"],
  2: ["09:00 - 09:50", "11:00 - 11:50", "14:00 - 14:50", "16:00 - 16:50"],
};

function slotsPerFacultyOrg(facultyCount, total) {
  if (facultyCount < 1) return [];
  const base = Math.floor(total / facultyCount);
  const extra = total % facultyCount;
  return Array.from({ length: facultyCount }, (_, i) => base + (i < extra ? 1 : 0));
}

function buildUniqueFacultyNames(count) {
  const TR_FIRST = TR_NAMES.map((x) => x[0]);
  const TR_LAST = TR_NAMES.map((x) => x[1]);
  const INTL_FIRST = INTL_NAMES.map((x) => x[0]);
  const INTL_LAST = INTL_NAMES.map((x) => x[1]);
  const seen = new Set();
  const out = [];
  let salt = 0;
  let guard = 0;
  while (out.length < count && guard < count * 80) {
    guard += 1;
    const idx = out.length;
    const useIntl = idx % 5 === 0;
    const title = TITLES[idx % TITLES.length];
    let first;
    let last;
    if (useIntl) {
      first = INTL_FIRST[(idx * 3 + salt * 2) % INTL_FIRST.length];
      last = INTL_LAST[(idx * 5 + salt * 7) % INTL_LAST.length];
    } else {
      first = TR_FIRST[(idx * 7 + salt) % TR_FIRST.length];
      last = TR_LAST[(idx * 11 + salt * 3) % TR_LAST.length];
    }
    const candidate = `${title} ${first} ${last}`;
    if (seen.has(candidate)) {
      salt += 1;
      continue;
    }
    seen.add(candidate);
    out.push(candidate);
  }
  let seq = out.length;
  while (out.length < count) {
    seq += 1;
    const t = TITLES[seq % TITLES.length];
    const fallback = `${t} Akademik Personel ${seq}`;
    if (seen.has(fallback)) continue;
    seen.add(fallback);
    out.push(fallback);
  }
  return out;
}

function timeSlotForInstructor(poolSlotIndex, courseIdx) {
  const pattern = poolSlotIndex % 3;
  const slots = TIME_PATTERN[pattern];
  return slots[courseIdx % slots.length];
}

async function upsertFacultyPoolUser(prisma, passwordHash, facultyId, departmentId, slot, displayName) {
  const email = `fpool-f${facultyId}-s${slot}@fac.hku.local`;
  return prisma.user.upsert({
    where: { email },
    update: {
      name: displayName,
      role: "FACULTY",
      password: passwordHash,
      departmentId,
    },
    create: {
      email,
      name: displayName,
      role: "FACULTY",
      password: passwordHash,
      departmentId,
    },
    select: { id: true, name: true, email: true },
  });
}

async function ensureFacultyPoolsAndSchedules(prisma) {
  const faculties = await prisma.faculty.findMany({ orderBy: { id: "asc" } });

  const facultiesWithDept = [];
  for (const f of faculties) {
    const dept = await prisma.department.findFirst({
      where: { facultyId: f.id },
      orderBy: { id: "asc" },
    });
    if (dept) facultiesWithDept.push({ faculty: f, departmentId: dept.id });
  }

  const slotCounts = slotsPerFacultyOrg(facultiesWithDept.length, TARGET_INSTRUCTOR_POOL);
  const totalPool = slotCounts.reduce((a, b) => a + b, 0);
  const uniqueNames = buildUniqueFacultyNames(totalPool);
  if (new Set(uniqueNames).size !== uniqueNames.length) {
    throw new Error("seedFacultyMessaging: benzersiz isim üretilemedi");
  }

  const poolByFaculty = new Map();
  let nameIdx = 0;
  for (let fi = 0; fi < facultiesWithDept.length; fi += 1) {
    const { faculty: f, departmentId } = facultiesWithDept[fi];
    const slots = slotCounts[fi];
    const pool = [];
    for (let slot = 0; slot < slots; slot += 1) {
      const displayName = uniqueNames[nameIdx];
      nameIdx += 1;
      const email = `fpool-f${f.id}-s${slot}@fac.hku.local`;
      const passHash = await bcrypt.hash(facultyPasswordFromEmail(email), 4);
      const u = await upsertFacultyPoolUser(prisma, passHash, f.id, departmentId, slot, displayName);
      pool.push({ ...u, poolSlot: slot });
    }
    poolByFaculty.set(f.id, pool);
  }

  const programClasses = await prisma.programClass.findMany({
    include: { department: { include: { faculty: true } } },
    orderBy: [{ id: "asc" }],
  });

  let createdCourses = 0;
  for (const pc of programClasses) {
    const fid = pc.department?.faculty?.id;
    if (!fid) continue;
    const pool = poolByFaculty.get(fid);
    if (!pool || pool.length < 6) continue;

    const offset = pc.id % pool.length;
    const six = [];
    for (let j = 0; j < 6; j += 1) {
      six.push(pool[(offset + j) % pool.length]);
    }

    await prisma.courseScheduleEntry.deleteMany({ where: { programClassId: pc.id } });

    const deptName = pc.department?.name || "Bölüm";
    const deptShort = deptName.replace(/\s+/g, "").slice(0, 6).toUpperCase();

    for (let j = 0; j < 6; j += 1) {
      const prof = six[j];
      const day = WEEK_DAYS[j];
      await prisma.courseScheduleEntry.create({
        data: {
          programClassId: pc.id,
          dayOfWeek: day.dayOfWeek,
          weekdayIndex: day.weekdayIndex,
          sortOrder: j + 1,
          lessonKind: "THEORY",
          timeSlot: timeSlotForInstructor(prof.poolSlot, j),
          courseCode: `${deptShort}${pc.classYear}${j + 1}`,
          courseName: `${deptName} — ${pc.classYear}. sınıf Ders ${j + 1}`,
          classroom: `Kampüs Ortak K-${String(((pc.id + j) % 35) + 1).padStart(2, "0")}`,
          instructor: prof.name,
          instructorUserId: prof.id,
        },
      });
      createdCourses += 1;
    }

    for (const prof of six) {
      await prisma.facultyProgramClass.upsert({
        where: {
          userId_programClassId: { userId: prof.id, programClassId: pc.id },
        },
        update: {},
        create: { userId: prof.id, programClassId: pc.id },
      });
    }
  }

  const demoFaculty = await prisma.user.findUnique({
    where: { email: "faculty@smartcampus.local" },
    select: { id: true, name: true },
  });
  const yazilim2 = await prisma.programClass.findFirst({
    where: { classYear: 2, department: { name: "Yazılım Mühendisliği" } },
    select: { id: true, departmentId: true },
  });
  if (demoFaculty?.id && yazilim2?.id) {
    await prisma.user.update({
      where: { id: demoFaculty.id },
      data: { departmentId: yazilim2.departmentId, name: "Dr. Öğr. Üyesi Demo Faculty" },
    });
    await prisma.facultyProgramClass.upsert({
      where: {
        userId_programClassId: { userId: demoFaculty.id, programClassId: yazilim2.id },
      },
      update: {},
      create: { userId: demoFaculty.id, programClassId: yazilim2.id },
    });
    const firstRow = await prisma.courseScheduleEntry.findFirst({
      where: { programClassId: yazilim2.id },
      orderBy: { sortOrder: "asc" },
    });
    if (firstRow) {
      await prisma.courseScheduleEntry.update({
        where: { id: firstRow.id },
        data: {
          instructor: "Dr. Öğr. Üyesi Demo Faculty",
          instructorUserId: demoFaculty.id,
          courseName: "Nesne Yönelimli Programlama",
          courseCode: "YZM 201",
        },
      });
    }
  }

  console.log(
    `Seed OK: Toplam ${totalPool} öğretim üyesi (fakülte başına ~${Math.round(totalPool / Math.max(facultiesWithDept.length, 1))}); ` +
      `${programClasses.length} sınıfta 6 hoca × 6 ders; ${createdCourses} program satırı. İsimler benzersiz (~%20 uluslararası).`
  );
}

module.exports = { ensureFacultyPoolsAndSchedules };
