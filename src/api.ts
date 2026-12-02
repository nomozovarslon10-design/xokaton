import type { AccountStatus, PlanTier, Role } from "./lib/rbac";
import type {
  AdminOverviewData,
  AdminTelemetryData,
  AdminWorkspaceDetail,
  AuthProfile,
  BootstrapData,
  Device,
  Field,
  FieldObservation,
  IrrigationRecord,
  PlatformAuditLog,
  PlatformPlansState,
  PlatformUserRecord,
} from "./types";

const API_BASE = "/api";
const localDemoUserToken = "agronova-local-demo";
const localDemoAdminToken = "agronova-local-superadmin";
const localDemoStorageKey = "agronova-local-demo-session";
const localDemoRoleStorageKey = "agronova-local-demo-role";

function readInitialToken(): string {
  if (localStorage.getItem(localDemoStorageKey) !== "true") return "";
  return localStorage.getItem(localDemoRoleStorageKey) === "super_admin" ? localDemoAdminToken : localDemoUserToken;
}

let sessionToken = readInitialToken();

export function setSessionToken(token: string) {
  sessionToken = token;
  if (token !== localDemoUserToken && token !== localDemoAdminToken) {
    localStorage.removeItem(localDemoStorageKey);
    localStorage.removeItem(localDemoRoleStorageKey);
  }
}

export function enterLocalDemoSession(role: Role = "user") {
  sessionToken = role === "super_admin" ? localDemoAdminToken : localDemoUserToken;
  localStorage.setItem(localDemoStorageKey, "true");
  localStorage.setItem(localDemoRoleStorageKey, role);
}

export function getLocalDemoRole(): Role {
  return localStorage.getItem(localDemoRoleStorageKey) === "super_admin" ? "super_admin" : "user";
}

export function restoreLocalDemoSession(): boolean {
  if (localStorage.getItem(localDemoStorageKey) !== "true") return false;
  sessionToken = getLocalDemoRole() === "super_admin" ? localDemoAdminToken : localDemoUserToken;
  return true;
}

export function clearLocalDemoSession() {
  localStorage.removeItem(localDemoStorageKey);
  localStorage.removeItem(localDemoRoleStorageKey);
  if (sessionToken === localDemoUserToken || sessionToken === localDemoAdminToken) sessionToken = "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
      ...init.headers,
    },
  });
  if (response.status === 401 && sessionToken) {
    setSessionToken("");
    window.dispatchEvent(new Event("agronova-session-expired"));
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  authMe: () => request<AuthProfile>("/auth/me"),
  upgradePlan: (plan: PlanTier) =>
    request<{ plan: PlanTier; message: string }>("/billing/upgrade", { method: "POST", body: JSON.stringify({ plan }) }),
  bootstrap: () => request<BootstrapData>("/bootstrap"),
  importObservations: (observations: Omit<FieldObservation, "id" | "source">[]) =>
    request<{ imported: number }>("/observations/import", { method: "POST", body: JSON.stringify({ observations }) }),
  createField: (data: Omit<Field, "id" | "zones">) => request<Field>("/fields", { method: "POST", body: JSON.stringify(data) }),
  updateField: (id: string, data: Omit<Field, "id">) => request<Field>(`/fields/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteField: (id: string) => request<void>(`/fields/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createDevice: (data: { name: string; fieldId: string }) => request<Device>("/devices", { method: "POST", body: JSON.stringify(data) }),
  deleteDevice: (id: string) => request<void>(`/devices/${encodeURIComponent(id)}`, { method: "DELETE" }),
  recordControlIntent: (data: { fieldId: string; zone: string; command: "start" | "stop"; confirmed: boolean }) =>
    request<{ message: string; record: IrrigationRecord; hardwareActuated: false }>("/irrigation/control", { method: "POST", body: JSON.stringify(data) }),
  askAssistant: (data: { question: string; context: Record<string, unknown> }) =>
    request<{ mode: "provider"; answer: string }>("/assistant", { method: "POST", body: JSON.stringify(data) }),
  health: () => request<{ status: string; mode: string; supabaseStatus?: string; aiMode: "unavailable" | "provider"; maintenanceMode?: boolean }>("/health"),
  admin: {
    overview: () => request<AdminOverviewData>("/admin/overview"),
    users: () => request<{ users: PlatformUserRecord[] }>("/admin/users"),
    createUser: (data: { email: string; displayName: string; role: Role; plan: PlanTier }) =>
      request<PlatformUserRecord>("/admin/users", { method: "POST", body: JSON.stringify(data) }),
    updateUser: (id: string, data: { role?: Role; plan?: PlanTier; status?: AccountStatus }) =>
      request<PlatformUserRecord>(`/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) }),
    workspaceDetail: (id: string) => request<AdminWorkspaceDetail>(`/admin/workspaces/${encodeURIComponent(id)}`),
    telemetry: () => request<AdminTelemetryData>("/admin/telemetry"),
    plans: () => request<PlatformPlansState>("/admin/plans"),
    updatePlans: (data: PlatformPlansState) =>
      request<PlatformPlansState>("/admin/plans", { method: "PUT", body: JSON.stringify(data) }),
    audit: (params?: { severity?: string; q?: string }) => {
      const qs = new URLSearchParams();
      if (params?.severity) qs.set("severity", params.severity);
      if (params?.q) qs.set("q", params.q);
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return request<{ logs: PlatformAuditLog[] }>(`/admin/audit${suffix}`);
    },
  },
};
