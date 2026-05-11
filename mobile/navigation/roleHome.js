/**
 * Giriş sonrası ilk ekran (rol bazlı Smart Campus akışı).
 * @param {string} role JWT / login cevabındaki rol
 * @returns {string} Stack ekran adı
 */
export function getHomeRouteForRole(role) {
  if (role === "ADMIN") return "AdminDashboard";
  if (role === "FACULTY") return "FacultyHome";
  return "StudentMain";
}
