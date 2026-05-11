import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";

function flatProgramClasses(faculties) {
  const out = [];
  for (const f of faculties || []) {
    for (const d of f.departments || []) {
      for (const pc of d.programClasses || []) {
        out.push({
          id: pc.id,
          label: `${f.name} / ${d.name} / ${pc.classYear}. sınıf (${d.programDurationYears} yıl)`,
        });
      }
    }
  }
  return out;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("adminToken") || "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    content: "",
    date: "",
  });
  const [eventForm, setEventForm] = useState({
    title: "",
    content: "",
    date: "",
  });

  const [faculties, setFaculties] = useState([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState("");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedProgramClassId, setSelectedProgramClassId] = useState("");
  const [scheduleEntries, setScheduleEntries] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  const [newFacultyName, setNewFacultyName] = useState("");
  const [deptForm, setDeptForm] = useState({
    facultyId: "",
    name: "",
    programDurationYears: 4,
  });
  const [entryForm, setEntryForm] = useState({
    dayOfWeek: "Pazartesi",
    sortOrder: 1,
    lessonKind: "THEORY",
    timeSlot: "",
    courseCode: "",
    courseName: "",
    classroom: "",
    instructor: "",
  });

  const [students, setStudents] = useState([]);
  const [studentSelections, setStudentSelections] = useState({});
  const [studentAvatarDrafts, setStudentAvatarDrafts] = useState({});
  const [studentNumberDrafts, setStudentNumberDrafts] = useState({});
  const [studentQueryInput, setStudentQueryInput] = useState("");
  const [studentTotal, setStudentTotal] = useState(0);
  const [bulkEmails, setBulkEmails] = useState("");
  const [bulkProgramClassId, setBulkProgramClassId] = useState("");
  const [studentActionMessage, setStudentActionMessage] = useState("");

  const [guides, setGuides] = useState([]);
  const [guideForm, setGuideForm] = useState({ id: null, title: "", content: "", sortOrder: 0 });

  const [mealDate, setMealDate] = useState("");
  const [mealContent, setMealContent] = useState("");
  const [mealPreview, setMealPreview] = useState(null);

  const STUDENT_PAGE = 150;

  const api = useMemo(() => {
    return axios.create({
      baseURL: API_BASE_URL,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  }, [token]);

  const fetchFaculties = useCallback(async () => {
    const res = await api.get("/api/academic/faculties");
    setFaculties(res.data?.faculties || []);
  }, [api]);

  const fetchGuides = useCallback(async () => {
    const res = await api.get("/api/campus/guides");
    setGuides(res.data?.guides || []);
  }, [api]);

  const fetchStudentsPage = useCallback(
    async (q, skip, { append }) => {
      const res = await api.get("/api/academic/students", {
        params: { q: q.trim(), skip, take: STUDENT_PAGE },
      });
      const list = res.data?.students || [];
      const total = Number(res.data?.total);
      const safeTotal = Number.isFinite(total) ? total : list.length;

      if (append) {
        setStudents((prev) => [...prev, ...list]);
        setStudentSelections((prev) => {
          const next = { ...prev };
          for (const s of list) {
            next[s.id] = s.programClassId != null ? String(s.programClassId) : "";
          }
          return next;
        });
        setStudentAvatarDrafts((prev) => {
          const next = { ...prev };
          for (const s of list) {
            next[s.id] = s.avatarUrl ?? "";
          }
          return next;
        });
        setStudentNumberDrafts((prev) => {
          const next = { ...prev };
          for (const s of list) {
            next[s.id] = s.studentNumber ?? "";
          }
          return next;
        });
      } else {
        setStudents(list);
        const next = {};
        const av = {};
        const sn = {};
        for (const s of list) {
          next[s.id] = s.programClassId != null ? String(s.programClassId) : "";
          av[s.id] = s.avatarUrl ?? "";
          sn[s.id] = s.studentNumber ?? "";
        }
        setStudentSelections(next);
        setStudentAvatarDrafts(av);
        setStudentNumberDrafts(sn);
      }
      setStudentTotal(safeTotal);
      return list.length;
    },
    [api]
  );

  const fetchDashboardData = async () => {
    if (!token) {
      return;
    }

    setLoadingData(true);
    try {
      const [announcementResponse, eventResponse] = await Promise.all([
        api.get("/api/announcements"),
        api.get("/api/events"),
      ]);

      setAnnouncements(announcementResponse.data.announcements || []);
      setEvents(eventResponse.data.events || []);
      setAuthError("");
    } catch (error) {
      setAuthError(error.response?.data?.message || "Dashboard data could not be loaded.");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchDashboardData().catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token) {
      setFaculties([]);
      setStudents([]);
      setStudentTotal(0);
      setStudentQueryInput("");
      setBulkEmails("");
      setBulkProgramClassId("");
      setStudentActionMessage("");
      setStudentAvatarDrafts({});
      setStudentNumberDrafts({});
      setGuides([]);
      setGuideForm({ id: null, title: "", content: "", sortOrder: 0 });
      setMealPreview(null);
      setMealDate("");
      setMealContent("");
      return;
    }
    fetchFaculties().catch(() => setAuthError("Akademik ağaç yüklenemedi."));
    fetchStudentsPage("", 0, { append: false }).catch(() => {});
    fetchGuides().catch(() => {});
  }, [token, fetchFaculties, fetchStudentsPage, fetchGuides]);

  useEffect(() => {
    if (!token) return;
    const t = new Date();
    const s = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    setMealDate(s);
    api
      .get("/api/campus/meals/today")
      .then((r) => setMealPreview(r.data))
      .catch(() => setMealPreview(null));
  }, [token, api]);

  const selectedFaculty = useMemo(
    () => faculties.find((f) => String(f.id) === String(selectedFacultyId)),
    [faculties, selectedFacultyId]
  );

  const selectedDept = useMemo(
    () => selectedFaculty?.departments?.find((d) => String(d.id) === String(selectedDeptId)),
    [selectedFaculty, selectedDeptId]
  );

  useEffect(() => {
    if (!selectedProgramClassId) {
      setScheduleEntries([]);
      return;
    }
    let cancelled = false;
    setScheduleLoading(true);
    api
      .get("/api/academic/schedule-entries", {
        params: { programClassId: selectedProgramClassId },
      })
      .then((res) => {
        if (!cancelled) {
          setScheduleEntries(res.data?.scheduleEntries || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setScheduleEntries([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setScheduleLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, selectedProgramClassId]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/login`, {
        email: email.trim(),
        password,
      });

      if (response.data?.user?.role !== "ADMIN") {
        setAuthError("Only ADMIN users can access the admin portal.");
        return;
      }

      localStorage.setItem("adminToken", response.data.token);
      setToken(response.data.token);
      setEmail("");
      setPassword("");
    } catch (error) {
      setAuthError(error.response?.data?.message || "Login failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    setToken("");
    setAnnouncements([]);
    setEvents([]);
    setFaculties([]);
    setStudents([]);
    setStudentTotal(0);
    setStudentQueryInput("");
    setSelectedProgramClassId("");
    setStudentActionMessage("");
    setStudentAvatarDrafts({});
    setStudentNumberDrafts({});
    setStudentSelections({});
    setGuides([]);
    setGuideForm({ id: null, title: "", content: "", sortOrder: 0 });
    setMealPreview(null);
    setMealDate("");
    setMealContent("");
  };

  const clearGuideForm = () => setGuideForm({ id: null, title: "", content: "", sortOrder: 0 });

  const handleSaveMeal = async (e) => {
    e.preventDefault();
    if (!mealContent.trim()) {
      setAuthError("Menü metni girin.");
      return;
    }
    setActionLoading(true);
    setAuthError("");
    try {
      await api.put("/api/campus/meals/day", { date: mealDate, content: mealContent.trim() });
      setStudentActionMessage("Yemek menüsü kaydedildi.");
      const r = await api.get("/api/campus/meals/today");
      setMealPreview(r.data);
    } catch (error) {
      setAuthError(error.response?.data?.message || "Menü kaydedilemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveGuide = async (event) => {
    event.preventDefault();
    if (!guideForm.title.trim()) {
      setAuthError("Kampüs rehberi için başlık girin.");
      return;
    }
    setActionLoading(true);
    setAuthError("");
    try {
      const payload = {
        title: guideForm.title.trim(),
        content: guideForm.content.trim(),
        sortOrder: Number(guideForm.sortOrder) || 0,
      };
      if (guideForm.id) {
        await api.patch(`/api/campus/guides/${guideForm.id}`, payload);
      } else {
        await api.post("/api/campus/guides", payload);
      }
      clearGuideForm();
      await fetchGuides();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Kampüs maddesi kaydedilemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteGuide = async (id) => {
    if (!window.confirm("Bu maddeyi silmek istiyor musunuz?")) return;
    setActionLoading(true);
    setAuthError("");
    try {
      await api.delete(`/api/campus/guides/${id}`);
      if (guideForm.id === id) clearGuideForm();
      await fetchGuides();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Silinemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const startEditGuide = (g) => {
    setGuideForm({
      id: g.id,
      title: g.title || "",
      content: g.content || "",
      sortOrder: g.sortOrder ?? 0,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateAnnouncement = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    try {
      await api.post("/api/announcements", {
        title: announcementForm.title.trim(),
        content: announcementForm.content.trim(),
        date: announcementForm.date,
      });
      setAnnouncementForm({ title: "", content: "", date: "" });
      await fetchDashboardData();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Announcement could not be created.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateEvent = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    try {
      await api.post("/api/events", {
        title: eventForm.title.trim(),
        content: eventForm.content.trim(),
        date: eventForm.date,
      });
      setEventForm({ title: "", content: "", date: "" });
      await fetchDashboardData();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Event could not be created.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    setActionLoading(true);
    try {
      await api.delete(`/api/announcements/${id}`);
      await fetchDashboardData();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Announcement could not be deleted.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteEvent = async (id) => {
    setActionLoading(true);
    try {
      await api.delete(`/api/events/${id}`);
      await fetchDashboardData();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Event could not be deleted.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateFaculty = async (e) => {
    e.preventDefault();
    if (!newFacultyName.trim()) return;
    setActionLoading(true);
    try {
      await api.post("/api/academic/faculties", { name: newFacultyName.trim() });
      setNewFacultyName("");
      await fetchFaculties();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Fakülte eklenemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.post("/api/academic/departments", {
        facultyId: Number(deptForm.facultyId),
        name: deptForm.name.trim(),
        programDurationYears: Number(deptForm.programDurationYears),
      });
      setDeptForm((p) => ({ ...p, name: "" }));
      await fetchFaculties();
    } catch (error) {
      setAuthError(error.response?.data?.message || "Bölüm eklenemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddScheduleEntry = async (e) => {
    e.preventDefault();
    if (!selectedProgramClassId) return;
    setActionLoading(true);
    try {
      await api.post("/api/academic/schedule-entries", {
        programClassId: Number(selectedProgramClassId),
        dayOfWeek: entryForm.dayOfWeek,
        sortOrder: Number(entryForm.sortOrder) || 0,
        lessonKind: entryForm.lessonKind,
        timeSlot: entryForm.timeSlot.trim(),
        ...(entryForm.courseCode.trim() ? { courseCode: entryForm.courseCode.trim() } : {}),
        courseName: entryForm.courseName.trim(),
        classroom: entryForm.classroom.trim(),
        instructor: entryForm.instructor.trim(),
      });
      setEntryForm((p) => ({
        ...p,
        timeSlot: "",
        courseCode: "",
        courseName: "",
        classroom: "",
        instructor: "",
        sortOrder: (Number(p.sortOrder) || 0) + 1,
      }));
      const res = await api.get("/api/academic/schedule-entries", {
        params: { programClassId: selectedProgramClassId },
      });
      setScheduleEntries(res.data?.scheduleEntries || []);
    } catch (error) {
      setAuthError(error.response?.data?.message || "Ders satırı eklenemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteScheduleEntry = async (id) => {
    setActionLoading(true);
    try {
      await api.delete(`/api/academic/schedule-entries/${id}`);
      const res = await api.get("/api/academic/schedule-entries", {
        params: { programClassId: selectedProgramClassId },
      });
      setScheduleEntries(res.data?.scheduleEntries || []);
    } catch (error) {
      setAuthError(error.response?.data?.message || "Silinemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveStudentClass = async (userId) => {
    const raw = studentSelections[userId];
    const av = (studentAvatarDrafts[userId] ?? "").trim();
    const num = (studentNumberDrafts[userId] ?? "").trim();
    setActionLoading(true);
    setStudentActionMessage("");
    try {
      await api.patch(`/api/academic/students/${userId}/program-class`, {
        programClassId: raw === "" ? null : Number(raw),
        avatarUrl: av === "" ? null : av,
        studentNumber: num === "" ? null : num,
      });
      await fetchStudentsPage(studentQueryInput, 0, { append: false });
      setStudentActionMessage("Kayıt güncellendi.");
    } catch (error) {
      setAuthError(error.response?.data?.message || "Öğrenci atanamadı.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStudentSearch = async (event) => {
    event?.preventDefault?.();
    setActionLoading(true);
    setStudentActionMessage("");
    setAuthError("");
    try {
      await fetchStudentsPage(studentQueryInput, 0, { append: false });
    } catch (error) {
      setAuthError(error.response?.data?.message || "Öğrenci listesi yüklenemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLoadMoreStudents = async () => {
    if (students.length >= studentTotal) return;
    setActionLoading(true);
    try {
      await fetchStudentsPage(studentQueryInput, students.length, { append: true });
    } catch (error) {
      setAuthError(error.response?.data?.message || "Daha fazla yüklenemedi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkAssignEmails = async (event) => {
    event.preventDefault();
    if (!bulkProgramClassId) {
      setAuthError("Toplu atama için hedef sınıfı seçin.");
      return;
    }
    setActionLoading(true);
    setStudentActionMessage("");
    setAuthError("");
    try {
      const res = await api.post("/api/academic/students/bulk-assign-emails", {
        emails: bulkEmails,
        programClassId: Number(bulkProgramClassId),
      });
      const updated = res.data?.updatedCount ?? 0;
      const requested = res.data?.requestedCount ?? 0;
      setStudentActionMessage(`Toplu atama: ${updated} öğrenci güncellendi (benzersiz e-posta: ${requested}).`);
      setBulkEmails("");
      await fetchStudentsPage(studentQueryInput, 0, { append: false });
    } catch (error) {
      setAuthError(error.response?.data?.message || "Toplu atama başarısız.");
    } finally {
      setActionLoading(false);
    }
  };

  const classOptions = useMemo(() => flatProgramClasses(faculties), [faculties]);

  const scheduleEntriesGrouped = useMemo(() => {
    const sorted = [...scheduleEntries].sort(
      (a, b) =>
        (a.weekdayIndex ?? 99) - (b.weekdayIndex ?? 99) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        a.id - b.id
    );
    const sections = [];
    let currentTitle = null;
    for (const row of sorted) {
      const title = row.dayOfWeek || "?";
      if (title !== currentTitle) {
        currentTitle = title;
        sections.push({ title, rows: [row] });
      } else {
        sections[sections.length - 1].rows.push(row);
      }
    }
    return sections;
  }, [scheduleEntries]);

  if (!token) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 md:p-12">
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-sm font-medium text-indigo-600">Hasan Kalyoncu Üniversitesi</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">Yönetim paneli</h1>
          <p className="mt-2 text-sm text-slate-500">
            API adresi: <span className="font-mono text-xs">{API_BASE_URL}</span> — gerekirse{" "}
            <code className="rounded bg-slate-100 px-1">admin-portal/.env</code> içinde{" "}
            <code className="rounded bg-slate-100 px-1">VITE_API_BASE_URL</code> tanımlayın.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleLogin}>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              type="email"
              value={email}
              placeholder="admin@smartcampus.local"
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              type="password"
              value={password}
              placeholder="Password"
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
              type="submit"
              disabled={authLoading}
            >
              {authLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {authError ? <p className="mt-4 text-sm text-rose-600">{authError}</p> : null}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
              Hasan Kalyoncu Üniversitesi
            </p>
            <h1 className="text-xl font-semibold text-slate-900">Yönetim paneli</h1>
          </div>
          <button
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onClick={handleLogout}
          >
            Çıkış
          </button>
        </header>

        {authError ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {authError}
          </div>
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Kampüs rehberi (öğrenci uygulaması)</h2>
            <button
              type="button"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => fetchGuides().catch(() => {})}
            >
              Listeyi yenile
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            Ana sayfadaki &quot;Kampüs rehberi&quot; kartında görünür. Ulaşım, güvenlik ve genel bilgilendirme maddeleri
            ekleyin; sıra numarası küçük olan üstte listelenir.
          </p>

          <div className="mt-4 max-h-64 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            {guides.length === 0 ? (
              <p className="text-slate-500">Henüz madde yok (seed sonrası örnekler gelebilir).</p>
            ) : (
              guides.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-slate-200 bg-white p-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{g.title}</p>
                    <p className="mt-1 line-clamp-3 text-xs text-slate-600">{g.content}</p>
                    <p className="mt-1 text-xs text-slate-400">Sıra: {g.sortOrder ?? 0}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      className="text-xs font-medium text-indigo-700 hover:text-indigo-600"
                      onClick={() => startEditGuide(g)}
                    >
                      Düzenle
                    </button>
                    <button
                      type="button"
                      className="text-xs font-medium text-rose-600 hover:text-rose-500"
                      onClick={() => handleDeleteGuide(g.id)}
                    >
                      Sil
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form className="mt-4 space-y-2 border-t border-slate-100 pt-4" onSubmit={handleSaveGuide}>
            <p className="text-xs font-medium text-slate-600">
              {guideForm.id ? `Düzenleniyor (#${guideForm.id})` : "Yeni madde"}
            </p>
            <input
              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
              placeholder="Başlık"
              value={guideForm.title}
              onChange={(e) => setGuideForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
            <textarea
              className="h-24 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
              placeholder="Metin (kampüs hakkında bilgilendirme)"
              value={guideForm.content}
              onChange={(e) => setGuideForm((p) => ({ ...p, content: e.target.value }))}
            />
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-600">
                Liste sırası
                <input
                  className="mt-1 w-28 rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  type="number"
                  value={guideForm.sortOrder}
                  onChange={(e) => setGuideForm((p) => ({ ...p, sortOrder: e.target.value }))}
                />
              </label>
              <button
                type="submit"
                disabled={actionLoading}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {guideForm.id ? "Güncelle" : "Ekle"}
              </button>
              {guideForm.id ? (
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  onClick={clearGuideForm}
                >
                  Vazgeç
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Günlük yemek menüsü (mobil Yemek sekmesi)</h2>
          <p className="mt-2 text-sm text-slate-500">
            Tarih İstanbul takvimine göre kaydedilir. Uygulama &quot;bugün&quot; için bu kaydı okur. Önizleme (API —
            İstanbul günü):{" "}
            <span className="font-mono text-xs">{mealPreview?.dateKey || "—"}</span>
          </p>
          {mealPreview?.menu?.content ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-wrap">
              {mealPreview.menu.content}
            </div>
          ) : (
            <p className="mt-2 text-sm text-amber-800">Bugün için kayıtlı menü yok (veya henüz yüklenemedi).</p>
          )}
          <form className="mt-4 space-y-2 border-t border-slate-100 pt-4" onSubmit={handleSaveMeal}>
            <label className="block text-sm text-slate-700">
              Menü tarihi
              <input
                className="mt-1 w-full max-w-xs rounded-lg border border-slate-200 px-2 py-2 text-sm"
                type="date"
                value={mealDate}
                onChange={(e) => setMealDate(e.target.value)}
                required
              />
            </label>
            <label className="block text-sm text-slate-700">
              Menü metni (çorba, ana yemek, salata…)
              <textarea
                className="mt-1 h-32 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                value={mealContent}
                onChange={(e) => setMealContent(e.target.value)}
                placeholder={"Öğle: …\nAkşam: …"}
              />
            </label>
            <button
              type="submit"
              disabled={actionLoading}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              Menüyü kaydet
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Ders programı (fakülte → bölüm → sınıf)</h2>
            <button
              type="button"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => {
                fetchFaculties().catch(() => {});
                fetchStudentsPage(studentQueryInput, 0, { append: false }).catch(() => {});
              }}
            >
              Ağacı yenile
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            Lisans 4 sınıf, MYO 2 sınıf (Hasan Kalyoncu yapısı). Ders satırı silme yalnız yönetici; ekleme ve güncelleme
            yönetici veya akademisyen (mobil) ile yapılabilir. Öğrenciler veritabanındaki sınıf kaydına göre kendi
            programını görür. Çok sayıda öğrenci için aşağıda arama, sayfalama ve e-posta listesiyle toplu atama
            kullanın.
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="block text-sm text-slate-700">
              Fakülte
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                value={selectedFacultyId}
                onChange={(e) => {
                  setSelectedFacultyId(e.target.value);
                  setSelectedDeptId("");
                  setSelectedProgramClassId("");
                }}
              >
                <option value="">Seçin</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-slate-700">
              Bölüm
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                value={selectedDeptId}
                onChange={(e) => {
                  setSelectedDeptId(e.target.value);
                  setSelectedProgramClassId("");
                }}
                disabled={!selectedFaculty}
              >
                <option value="">Seçin</option>
                {(selectedFaculty?.departments || []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.programDurationYears} yıl)
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-slate-700">
              Sınıf
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                value={selectedProgramClassId}
                onChange={(e) => setSelectedProgramClassId(e.target.value)}
                disabled={!selectedDept}
              >
                <option value="">Seçin</option>
                {(selectedDept?.programClasses || []).map((pc) => (
                  <option key={pc.id} value={pc.id}>
                    {pc.classYear}. sınıf
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Haftalık dersler</h3>
              {scheduleLoading ? (
                <p className="mt-2 text-sm text-slate-500">Yükleniyor…</p>
              ) : (
                <div className="mt-2 max-h-[28rem] space-y-4 overflow-y-auto text-sm">
                  {!selectedProgramClassId ? (
                    <p className="text-slate-500">Önce sınıf seçin.</p>
                  ) : null}
                  {selectedProgramClassId && scheduleEntries.length === 0 ? (
                    <p className="text-slate-500">Bu sınıf için henüz ders yok. Güne göre 4–5 teori + haftada 1–2 lab ekleyebilirsiniz.</p>
                  ) : null}
                  {scheduleEntriesGrouped.map((sec) => (
                    <div key={sec.title}>
                      <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{sec.title}</p>
                      <ul className="mt-2 space-y-2">
                        {sec.rows.map((row) => (
                          <li
                            key={row.id}
                            className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-2"
                          >
                            <div>
                              <p className="font-medium text-slate-900">
                                {row.courseCode ? (
                                  <span className="mr-1 font-bold text-indigo-700">{row.courseCode}</span>
                                ) : null}
                                {row.courseName}{" "}
                                {row.lessonKind === "LAB" ? (
                                  <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-semibold text-violet-800">
                                    LAB
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-slate-600">
                                {row.timeSlot} · Sıra {row.sortOrder ?? 0}
                              </p>
                              <p className="text-xs text-slate-500">
                                {row.classroom} · {row.instructor}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="shrink-0 text-xs text-rose-600 hover:text-rose-500"
                              onClick={() => handleDeleteScheduleEntry(row.id)}
                            >
                              Sil
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <form className="mt-4 space-y-2 border-t border-slate-100 pt-4" onSubmit={handleAddScheduleEntry}>
                <p className="text-xs font-medium text-slate-600">Yeni ders satırı</p>
                <select
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={entryForm.dayOfWeek}
                  onChange={(e) => setEntryForm((p) => ({ ...p, dayOfWeek: e.target.value }))}
                >
                  {["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-slate-600">
                    Gün içi sıra (1–8)
                    <input
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                      type="number"
                      min={1}
                      max={12}
                      value={entryForm.sortOrder}
                      onChange={(e) => setEntryForm((p) => ({ ...p, sortOrder: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Tür
                    <select
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                      value={entryForm.lessonKind}
                      onChange={(e) => setEntryForm((p) => ({ ...p, lessonKind: e.target.value }))}
                    >
                      <option value="THEORY">Teori</option>
                      <option value="LAB">Laboratuvar (LAB)</option>
                    </select>
                  </label>
                </div>
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Saat (örn. 09:00 - 10:50)"
                  value={entryForm.timeSlot}
                  onChange={(e) => setEntryForm((p) => ({ ...p, timeSlot: e.target.value }))}
                  required
                />
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Ders kodu (isteğe bağlı, örn. YZM 201)"
                  value={entryForm.courseCode}
                  onChange={(e) => setEntryForm((p) => ({ ...p, courseCode: e.target.value }))}
                />
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Ders adı"
                  value={entryForm.courseName}
                  onChange={(e) => setEntryForm((p) => ({ ...p, courseName: e.target.value }))}
                  required
                />
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Derslik"
                  value={entryForm.classroom}
                  onChange={(e) => setEntryForm((p) => ({ ...p, classroom: e.target.value }))}
                />
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Öğretim elemanı"
                  value={entryForm.instructor}
                  onChange={(e) => setEntryForm((p) => ({ ...p, instructor: e.target.value }))}
                />
                <button
                  type="submit"
                  disabled={actionLoading || !selectedProgramClassId}
                  className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  Ders ekle
                </button>
              </form>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-800">Yeni fakülte / bölüm</h3>
              <form className="mt-2 space-y-2" onSubmit={handleCreateFaculty}>
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Fakülte adı"
                  value={newFacultyName}
                  onChange={(e) => setNewFacultyName(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Fakülte ekle
                </button>
              </form>
              <form className="mt-4 space-y-2 border-t border-slate-100 pt-4" onSubmit={handleCreateDepartment}>
                <select
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={deptForm.facultyId}
                  onChange={(e) => setDeptForm((p) => ({ ...p, facultyId: e.target.value }))}
                  required
                >
                  <option value="">Fakülte seçin</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <input
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  placeholder="Bölüm adı"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <select
                  className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={deptForm.programDurationYears}
                  onChange={(e) =>
                    setDeptForm((p) => ({ ...p, programDurationYears: Number(e.target.value) }))
                  }
                >
                  <option value={4}>4 yıllık (lisans)</option>
                  <option value={2}>2 yıllık (önlisans)</option>
                </select>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Bölüm ekle (sınıflar otomatik)
                </button>
              </form>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-6">
            <h3 className="text-sm font-semibold text-slate-800">Öğrenci → sınıf ve profil</h3>
            <p className="mt-1 text-xs text-slate-500">
              Görünen: {students.length} / toplam eşleşen: {studentTotal}. Sınıf seçildiğinde o programdaki dersler
              öğrencinin uygulamasında görünür. Öğrenci numarası ve fotoğraf (https) alanlarını doldurup Kaydet ile
              güncelleyin.
            </p>
            {studentActionMessage ? (
              <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{studentActionMessage}</p>
            ) : null}

            <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={handleStudentSearch}>
              <label className="min-w-[200px] flex-1 text-sm text-slate-700">
                Ara (ad, e-posta veya öğrenci no)
                <input
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={studentQueryInput}
                  onChange={(e) => setStudentQueryInput(e.target.value)}
                  placeholder="ör. ayse, @student veya HKU-000001"
                />
              </label>
              <button
                type="submit"
                disabled={actionLoading}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Ara
              </button>
            </form>

            <form className="mt-6 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={handleBulkAssignEmails}>
              <p className="text-sm font-semibold text-slate-800">Toplu sınıf ataması (e-posta listesi)</p>
              <p className="text-xs text-slate-600">
                Her satırda bir e-posta; sistemde kayıtlı öğrenci hesapları aynı sınıfa bağlanır (1000+ için uygun).
              </p>
              <textarea
                className="h-28 w-full rounded-lg border border-slate-200 px-2 py-2 font-mono text-xs"
                placeholder={"ali@example.com\nveli@example.com"}
                value={bulkEmails}
                onChange={(e) => setBulkEmails(e.target.value)}
              />
              <label className="block text-sm text-slate-700">
                Hedef sınıf
                <select
                  className="mt-1 w-full max-w-xl rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={bulkProgramClassId}
                  onChange={(e) => setBulkProgramClassId(e.target.value)}
                >
                  <option value="">Seçin</option>
                  {classOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={actionLoading}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Listeyi ata
              </button>
            </form>

            <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Öğrenci</th>
                    <th className="px-3 py-2">Sınıf</th>
                    <th className="px-3 py-2">Öğrenci no</th>
                    <th className="px-3 py-2">Fotoğraf (https)</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.email}</p>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          className="w-full max-w-xs rounded border border-slate-200 px-2 py-1 text-xs"
                          value={studentSelections[s.id] ?? ""}
                          onChange={(e) =>
                            setStudentSelections((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                        >
                          <option value="">Atanmadı</option>
                          {classOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          className="w-full max-w-[120px] rounded border border-slate-200 px-2 py-1 text-xs font-mono"
                          placeholder="HKU-…"
                          value={studentNumberDrafts[s.id] ?? ""}
                          onChange={(e) =>
                            setStudentNumberDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="url"
                          className="w-full min-w-[140px] max-w-md rounded border border-slate-200 px-2 py-1 text-xs"
                          placeholder="https://..."
                          value={studentAvatarDrafts[s.id] ?? ""}
                          onChange={(e) =>
                            setStudentAvatarDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          className="rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-800"
                          onClick={() => handleSaveStudentClass(s.id)}
                          disabled={actionLoading}
                        >
                          Kaydet
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {students.length < studentTotal ? (
              <button
                type="button"
                className="mt-3 w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                onClick={() => handleLoadMoreStudents()}
                disabled={actionLoading}
              >
                Daha fazla yükle ({students.length} / {studentTotal})
              </button>
            ) : null}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Publish Announcement</h2>
            <form className="mt-4 space-y-3" onSubmit={handleCreateAnnouncement}>
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                type="text"
                placeholder="Announcement title"
                value={announcementForm.title}
                onChange={(e) =>
                  setAnnouncementForm((prev) => ({ ...prev, title: e.target.value }))
                }
                required
              />
              <textarea
                className="h-28 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Announcement content"
                value={announcementForm.content}
                onChange={(e) =>
                  setAnnouncementForm((prev) => ({ ...prev, content: e.target.value }))
                }
                required
              />
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                type="datetime-local"
                value={announcementForm.date}
                onChange={(e) =>
                  setAnnouncementForm((prev) => ({ ...prev, date: e.target.value }))
                }
                required
              />
              <button
                className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                type="submit"
                disabled={actionLoading}
              >
                Create Announcement
              </button>
            </form>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Create Event</h2>
            <form className="mt-4 space-y-3" onSubmit={handleCreateEvent}>
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                type="text"
                placeholder="Event title"
                value={eventForm.title}
                onChange={(e) => setEventForm((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
              <textarea
                className="h-28 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Event details"
                value={eventForm.content}
                onChange={(e) => setEventForm((prev) => ({ ...prev, content: e.target.value }))}
                required
              />
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                type="datetime-local"
                value={eventForm.date}
                onChange={(e) => setEventForm((prev) => ({ ...prev, date: e.target.value }))}
                required
              />
              <button
                className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                type="submit"
                disabled={actionLoading}
              >
                Create Event
              </button>
            </form>
          </article>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Announcements</h2>
            <div className="mt-3 space-y-3">
              {loadingData ? <p className="text-sm text-slate-500">Loading...</p> : null}
              {announcements.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="mt-1 text-sm text-slate-600">{item.content}</p>
                      <p className="mt-2 text-xs text-slate-400">
                        {new Date(item.date).toLocaleString()}
                      </p>
                    </div>
                    <button
                      className="text-xs font-medium text-rose-600 hover:text-rose-500"
                      onClick={() => handleDeleteAnnouncement(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {!loadingData && announcements.length === 0 ? (
                <p className="text-sm text-slate-500">No announcements yet.</p>
              ) : null}
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Events</h2>
            <div className="mt-3 space-y-3">
              {loadingData ? <p className="text-sm text-slate-500">Loading...</p> : null}
              {events.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="mt-1 text-sm text-slate-600">{item.content}</p>
                      <p className="mt-2 text-xs text-slate-400">
                        {new Date(item.date).toLocaleString()}
                      </p>
                    </div>
                    <button
                      className="text-xs font-medium text-rose-600 hover:text-rose-500"
                      onClick={() => handleDeleteEvent(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {!loadingData && events.length === 0 ? (
                <p className="text-sm text-slate-500">No events yet.</p>
              ) : null}
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}

export default App;
