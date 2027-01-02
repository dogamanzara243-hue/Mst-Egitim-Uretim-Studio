import { normalizeAdminRole } from "./admin-access.mjs";

export function filterAdminUsers(users, { query = "", role = "all" } = {}) {
  const needle = String(query).trim().toLocaleLowerCase("tr-TR");
  return (Array.isArray(users) ? users : []).filter(user => {
    const normalizedRole = normalizeAdminRole(user?.role);
    const matchesRole = role === "all" || normalizedRole === role;
    const searchable = [user?.display_name, user?.user_id]
      .filter(value => typeof value === "string")
      .join(" ")
      .toLocaleLowerCase("tr-TR");
    return matchesRole && (!needle || searchable.includes(needle));
  });
}

export function getAdminUserSummary(users) {
  const rows = Array.isArray(users) ? users : [];
  return rows.reduce((summary, user) => {
    summary.total += 1;
    const role = normalizeAdminRole(user?.role);
    if (role === "admin") summary.admins += 1;
    else if (role === "instructor") summary.instructors += 1;
    else summary.users += 1;
    return summary;
  }, { total: 0, admins: 0, instructors: 0, users: 0 });
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  return /[",\\r\\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function exportAdminUsersCsv(users) {
  const rows = Array.isArray(users) ? users : [];
  const header = ["Ad Soyad", "Kullanıcı Kimliği", "Rol"];
  const lines = [header, ...rows.map(user => [
    user?.display_name || "İsimsiz kullanıcı",
    user?.user_id || "",
    ({ admin: "Yönetici", instructor: "Eğitmen", user: "Kullanıcı" })[normalizeAdminRole(user?.role)]
  ])];
  return lines.map(row => row.map(escapeCsvCell).join(",")).join("\\r\\n");
}
