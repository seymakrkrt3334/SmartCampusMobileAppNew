/** Kampüs duyuru / etkinlik ekleme ve silme (öğrenci sadece okur). */
export function canManageCampusContent(role) {
  return role === "ADMIN" || role === "FACULTY";
}
