const ROLE_ALIASES = {
  admin: "admin",
  administrator: "admin",
  content_creator: "instructor",
  instructor: "instructor",
  trainer: "instructor",
  reviewer: "user",
  viewer: "user",
  user: "user"
};

export function normalizeAdminRole(role) {
  const key = typeof role === "string" ? role.trim().toLowerCase() : "";
  return ROLE_ALIASES[key] || "user";
}

export function canAccessAdminCenter(role) {
  return normalizeAdminRole(role) === "admin";
}

export function getAdminRoleLabel(role) {
  return ({
    admin: "Yönetici",
    instructor: "Eğitmen",
    user: "Kullanıcı"
  })[normalizeAdminRole(role)];
}
