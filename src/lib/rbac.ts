export type Role = "user" | "super_admin";

export type PlanTier = "free" | "pro" | "ultra";

export type AccountStatus = "active" | "suspended";

export type Permission =
  | "workspace:read"
  | "fields:read"
  | "fields:write"
  | "devices:read"
  | "devices:write"
  | "observations:import"
  | "irrigation:plan"
  | "irrigation:control"
  | "ai:ask"
  | "reports:export"
  | "admin:overview:read"
  | "admin:users:read"
  | "admin:users:write"
  | "admin:roles:write"
  | "admin:plans:write"
  | "admin:telemetry:read"
  | "admin:audit:read"
  | "admin:system:write";

const USER_PERMISSIONS: readonly Permission[] = [
  "workspace:read",
  "fields:read",
  "fields:write",
  "devices:read",
  "devices:write",
  "observations:import",
  "irrigation:plan",
  "irrigation:control",
  "ai:ask",
  "reports:export",
];

const SUPER_ADMIN_PERMISSIONS: readonly Permission[] = [
  ...USER_PERMISSIONS,
  "admin:overview:read",
  "admin:users:read",
  "admin:users:write",
  "admin:roles:write",
  "admin:plans:write",
  "admin:telemetry:read",
  "admin:audit:read",
  "admin:system:write",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  user: USER_PERMISSIONS,
  super_admin: SUPER_ADMIN_PERMISSIONS,
};

export function hasPermission(role: Role | null | undefined, permission: Permission, explicitPermissions?: Permission[]): boolean {
  if (!role) return false;
  if (explicitPermissions && explicitPermissions.length > 0) {
    return explicitPermissions.includes(permission);
  }
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyRole(role: Role | null | undefined, allowedRoles: readonly Role[]): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

export function roleLabel(role: Role): string {
  return role === "super_admin" ? "Super Admin" : "Farm Manager";
}
