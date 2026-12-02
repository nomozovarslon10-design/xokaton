import express from "express";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.NODE_ENV !== "test") await import("dotenv/config");

const app = express();
const port = Number(process.env.PORT || 5001);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
const superAdminEmails = new Set(
  (process.env.SUPER_ADMIN_EMAILS || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean),
);
const localDemoEnabled =
  process.env.ENABLE_LOCAL_DEMO === "true" ||
  (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test" && process.env.ENABLE_LOCAL_DEMO !== "false");
const localDemoToken = "agronova-local-demo";
const localSuperAdminToken = "agronova-local-superadmin";
const localDataFile = process.env.LOCAL_DEMO_DATA_FILE || path.join(__dirname, "data.json");
const isAiConfigured = Boolean(process.env.OPENAI_API_KEY);
const serverStartedAt = Date.now();

const USER_PERMISSIONS = [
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

const SUPER_ADMIN_PERMISSIONS = [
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

const ROLE_PERMISSIONS = {
  user: USER_PERMISSIONS,
  super_admin: SUPER_ADMIN_PERMISSIONS,
};

function normalizePlan(plan) {
  if (plan === "enterprise" || plan === "ultra") return "ultra";
  if (plan === "pro") return "pro";
  return "free";
}

const defaultPlansConfig = () => ({
  featureFlags: {
    aiAssistantEnabled: true,
    csvImportEnabled: true,
    maintenanceMode: false,
    telegramAlertsEnabled: false,
  },
  plans: {
    free: { maxFields: 5, maxDevices: 3, aiQueriesPerDay: 15, autopilotAccess: false, priceMonthlyUsd: 0 },
    pro: { maxFields: 40, maxDevices: 30, aiQueriesPerDay: 200, autopilotAccess: true, priceMonthlyUsd: 20 },
    ultra: { maxFields: 500, maxDevices: 1000, aiQueriesPerDay: 5000, autopilotAccess: true, priceMonthlyUsd: 50 },
  },
});

const defaultPlatformState = () => {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: "local-superadmin",
        email: "superadmin@agronova.local",
        displayName: "Platform Super Admin",
        role: "super_admin",
        plan: "ultra",
        status: "active",
        createdAt: now,
        lastActiveAt: now,
      },
      {
        id: "local-demo",
        email: "demo@agronova.local",
        displayName: "Farm Manager (Demo)",
        role: "user",
        plan: "free",
        status: "active",
        createdAt: now,
        lastActiveAt: now,
      },
    ],
    tenantWorkspaces: {},
    auditLogs: [
      {
        id: randomUUID(),
        actorId: "local-superadmin",
        actorEmail: "superadmin@agronova.local",
        actorRole: "super_admin",
        action: "platform.initialized",
        targetType: "system",
        targetId: "global",
        severity: "info",
        metadata: { mode: "local-demo" },
        createdAt: now,
      },
    ],
    settings: defaultPlansConfig(),
  };
};

const emptyWorkspace = () => ({ fields: [], devices: [], observations: [], irrigation: [] });
const testWorkspaces = new Map();
let testPlatformState = defaultPlatformState();
let localWorkspaceQueue = Promise.resolve();

app.use(express.json({ limit: "1mb" }));

function normalizePlatform(rawPlatform) {
  const defaults = defaultPlatformState();
  if (!rawPlatform || typeof rawPlatform !== "object" || Array.isArray(rawPlatform)) return defaults;
  const rawUsers = Array.isArray(rawPlatform.users) && rawPlatform.users.length ? rawPlatform.users : defaults.users;
  return {
    users: rawUsers.map((u) => ({ ...u, plan: normalizePlan(u.plan) })),
    tenantWorkspaces:
      rawPlatform.tenantWorkspaces && typeof rawPlatform.tenantWorkspaces === "object" && !Array.isArray(rawPlatform.tenantWorkspaces)
        ? rawPlatform.tenantWorkspaces
        : {},
    auditLogs: Array.isArray(rawPlatform.auditLogs) ? rawPlatform.auditLogs : defaults.auditLogs,
    settings: {
      featureFlags: { ...defaults.settings.featureFlags, ...(rawPlatform.settings?.featureFlags || {}) },
      plans: {
        free: { ...defaults.settings.plans.free, ...(rawPlatform.settings?.plans?.free || {}) },
        pro: { ...defaults.settings.plans.pro, ...(rawPlatform.settings?.plans?.pro || {}) },
        ultra: {
          ...defaults.settings.plans.ultra,
          ...(rawPlatform.settings?.plans?.enterprise || {}),
          ...(rawPlatform.settings?.plans?.ultra || {}),
        },
      },
    },
  };
}

function appendAuditEntry(platform, { actor, action, targetType = "", targetId = "", severity = "info", metadata = {} }) {
  const entry = {
    id: randomUUID(),
    actorId: actor?.id || "system",
    actorEmail: actor?.email || "system@agronova.local",
    actorRole: actor?.role || "user",
    action,
    targetType,
    targetId: String(targetId || ""),
    severity,
    metadata,
    createdAt: new Date().toISOString(),
  };
  platform.auditLogs = [entry, ...(platform.auditLogs || [])].slice(0, 500);
  return entry;
}

async function loadLocalRaw() {
  let stored;
  try {
    stored = JSON.parse(await readFile(localDataFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { ...emptyWorkspace(), platform: defaultPlatformState() };
    throw new Error(`Could not read local demo data: ${error.message}`);
  }
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    throw new Error("Local demo data must contain a JSON object.");
  }
  const state = { ...emptyWorkspace(), ...stored };
  for (const key of ["fields", "devices", "observations", "irrigation"]) {
    if (!Array.isArray(state[key])) throw new Error(`Local demo data field "${key}" must be an array.`);
  }
  state.platform = normalizePlatform(stored.platform);
  return state;
}

async function writeLocalRaw(rawState) {
  const temporaryFile = `${localDataFile}.${randomUUID()}.tmp`;
  let renamed = false;
  try {
    await writeFile(temporaryFile, `${JSON.stringify(rawState, null, 2)}\n`, "utf8");
    await rename(temporaryFile, localDataFile);
    renamed = true;
  } finally {
    if (!renamed) {
      try {
        await unlink(temporaryFile);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
}

async function updateLocalRaw(mutator) {
  const previous = localWorkspaceQueue;
  let release;
  localWorkspaceQueue = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const rawState = await loadLocalRaw();
    const result = mutator(rawState);
    await writeLocalRaw(rawState);
    return result;
  } finally {
    release();
  }
}

app.get("/api/health", async (_req, res) => {
  let status = localDemoEnabled ? "ok" : "setup-required";
  let mode = localDemoEnabled ? "local-demo" : "not-configured";
  let supabaseStatus = supabaseConfigured ? "unverified" : "not-configured";

  if (process.env.NODE_ENV === "test") {
    status = "ok";
    mode = "test";
    supabaseStatus = "not-checked";
  } else if (supabaseConfigured) {
    try {
      const response = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/health`, {
        headers: { apikey: supabaseAnonKey },
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) {
        status = "ok";
        mode = "supabase";
        supabaseStatus = "connected";
      } else {
        supabaseStatus = response.status === 401 || response.status === 403 ? "invalid-credentials" : "unavailable";
        status = localDemoEnabled ? "demo-fallback" : supabaseStatus === "invalid-credentials" ? "configuration-error" : "unavailable";
        mode = localDemoEnabled ? "local-demo" : supabaseStatus === "invalid-credentials" ? "invalid-credentials" : "supabase-unavailable";
      }
    } catch {
      supabaseStatus = "unavailable";
      status = localDemoEnabled ? "demo-fallback" : "unavailable";
      mode = localDemoEnabled ? "local-demo" : "supabase-unavailable";
    }
  }

  let maintenanceMode = false;
  if (localDemoEnabled) {
    try {
      const raw = await loadLocalRaw();
      maintenanceMode = Boolean(raw.platform.settings.featureFlags.maintenanceMode);
    } catch {
      maintenanceMode = false;
    }
  }

  res.json({ status, mode, supabaseStatus, localDemoEnabled, aiMode: isAiConfigured ? "provider" : "unavailable", maintenanceMode });
});

app.use("/api", async (req, res, next) => {
  if (req.path === "/health") return next();

  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to access your farm workspace." });

  if (localDemoEnabled && (token === localDemoToken || token === localSuperAdminToken)) {
    const isAdminToken = token === localSuperAdminToken;
    const raw = await loadLocalRaw();
    const userId = isAdminToken ? "local-superadmin" : "local-demo";
    let profile = raw.platform.users.find((u) => u.id === userId);
    if (!profile) {
      profile = {
        id: userId,
        email: isAdminToken ? "superadmin@agronova.local" : "demo@agronova.local",
        displayName: isAdminToken ? "Platform Super Admin" : "Farm Manager (Demo)",
        role: isAdminToken ? "super_admin" : "user",
        plan: isAdminToken ? "enterprise" : "pro",
        status: "active",
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
      };
    }
    if (profile.status === "suspended") {
      return res.status(403).json({ error: "This account is suspended. Contact a Super Admin." });
    }
    const role = isAdminToken ? "super_admin" : profile.role === "super_admin" ? "super_admin" : "user";
    req.user = { id: profile.id, email: profile.email, displayName: profile.displayName };
    req.demo = true;
    req.userRole = role;
    req.userPlan = profile.plan || "pro";
    req.userStatus = profile.status || "active";
    req.permissions = ROLE_PERMISSIONS[role];
    req.authMode = "local-demo";
    return next();
  }

  if (process.env.NODE_ENV === "test" && (token.startsWith("test-token-") || token.startsWith("test-admin-"))) {
    const isAdmin = token.startsWith("test-admin-");
    const userId = isAdmin ? token.slice("test-admin-".length) : token.slice("test-token-".length);
    let profile = testPlatformState.users.find((u) => u.id === userId);
    if (!profile) {
      profile = {
        id: userId,
        email: `${userId}@test.local`,
        displayName: isAdmin ? "Test Super Admin" : `Test User ${userId}`,
        role: isAdmin ? "super_admin" : "user",
        plan: isAdmin ? "enterprise" : "free",
        status: "active",
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
      };
      testPlatformState.users.push(profile);
    }
    if (profile.status === "suspended") {
      return res.status(403).json({ error: "This account is suspended. Contact a Super Admin." });
    }
    const role = profile.role === "super_admin" ? "super_admin" : "user";
    req.user = { id: profile.id, email: profile.email, displayName: profile.displayName };
    req.userRole = role;
    req.userPlan = profile.plan || "free";
    req.userStatus = profile.status || "active";
    req.permissions = ROLE_PERMISSIONS[role];
    req.authMode = "test";
    return next();
  }

  if (!supabaseConfigured) {
    return res.status(503).json({ error: "Cloud login is not configured. Add the Supabase URL and anon key to the server environment." });
  }

  try {
    const client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: "Your session is invalid or expired. Please sign in again." });

    const userEmail = (data.user.email || "").toLowerCase();
    const displayName = data.user.user_metadata?.display_name || userEmail.split("@")[0] || "Farm Manager";
    let role = data.user.app_metadata?.role === "super_admin" || superAdminEmails.has(userEmail) ? "super_admin" : "user";
    let plan = "free";
    let status = "active";

    const { data: roleRow, error: roleError } = await client
      .from("user_roles")
      .select("role, plan, status, display_name")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (!roleError && roleRow) {
      if (roleRow.role === "super_admin" || role === "super_admin") role = "super_admin";
      plan = roleRow.plan || "free";
      status = roleRow.status || "active";
    } else if (!roleError && !roleRow) {
      await client.from("user_roles").insert({
        user_id: data.user.id,
        email: data.user.email || "",
        display_name: displayName,
        role: "user",
        plan: "free",
        status: "active",
      });
    }

    if (status === "suspended") {
      return res.status(403).json({ error: "This account is suspended. Contact a Super Admin." });
    }

    req.user = { id: data.user.id, email: data.user.email || "", displayName: roleRow?.display_name || displayName };
    req.supabase = client;
    req.userRole = role;
    req.userPlan = plan;
    req.userStatus = status;
    req.permissions = ROLE_PERMISSIONS[role];
    req.authMode = "supabase";
    next();
  } catch (error) {
    next(error);
  }
});

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.userRole || !allowedRoles.includes(req.userRole)) {
      return res.status(403).json({ error: "Forbidden: insufficient role permissions for this resource." });
    }
    next();
  };
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.permissions?.includes(permission)) {
      return res.status(403).json({ error: `Forbidden: missing permission "${permission}".` });
    }
    next();
  };
}

async function getPlatformSettings(req) {
  if (req.demo) {
    const raw = await loadLocalRaw();
    return raw.platform.settings;
  }
  if (process.env.NODE_ENV === "test") {
    return testPlatformState.settings;
  }
  const { data } = await req.supabase.from("platform_settings").select("config").eq("id", "global").maybeSingle();
  return data?.config ? { ...defaultPlansConfig(), ...data.config } : defaultPlansConfig();
}

async function recordAudit(req, action, targetType, targetId, severity = "info", metadata = {}) {
  const actor = { id: req.user?.id, email: req.user?.email, role: req.userRole };
  if (req.demo) {
    await updateLocalRaw((raw) => {
      appendAuditEntry(raw.platform, { actor, action, targetType, targetId, severity, metadata });
    });
    return;
  }
  if (process.env.NODE_ENV === "test") {
    appendAuditEntry(testPlatformState, { actor, action, targetType, targetId, severity, metadata });
    return;
  }
  await req.supabase.from("platform_audit_logs").insert({
    actor_id: req.user.id,
    actor_email: req.user.email,
    actor_role: req.userRole,
    action,
    target_type: targetType,
    target_id: String(targetId || ""),
    severity,
    metadata,
  });
}

async function loadWorkspace(req) {
  if (req.demo) {
    const raw = await loadLocalRaw();
    if (req.user.id === "local-demo") {
      return {
        state: {
          fields: raw.fields,
          devices: raw.devices,
          observations: raw.observations,
          irrigation: raw.irrigation,
        },
        revision: 0,
      };
    }
    const tenantWs = raw.platform.tenantWorkspaces[req.user.id] || emptyWorkspace();
    return { state: { ...emptyWorkspace(), ...tenantWs }, revision: 0 };
  }
  if (process.env.NODE_ENV === "test") {
    const entry = testWorkspaces.get(req.user.id);
    return { state: entry ? structuredClone(entry.state) : emptyWorkspace(), revision: entry?.revision || 0 };
  }
  const { data, error } = await req.supabase
    .from("farm_workspaces")
    .select("state, revision")
    .eq("user_id", req.user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load farm workspace: ${error.message}`);
  return data ? { state: data.state, revision: data.revision } : { state: emptyWorkspace(), revision: 0 };
}

async function updateWorkspace(req, update, auditMeta) {
  if (req.demo) {
    return updateLocalRaw((raw) => {
      let target;
      if (req.user.id === "local-demo") {
        target = raw;
      } else {
        if (!raw.platform.tenantWorkspaces[req.user.id]) {
          raw.platform.tenantWorkspaces[req.user.id] = emptyWorkspace();
        }
        target = raw.platform.tenantWorkspaces[req.user.id];
      }
      const result = update(target);
      const userRec = raw.platform.users.find((u) => u.id === req.user.id);
      if (userRec) userRec.lastActiveAt = new Date().toISOString();
      if (auditMeta) {
        appendAuditEntry(raw.platform, {
          actor: { id: req.user.id, email: req.user.email, role: req.userRole },
          ...auditMeta,
        });
      }
      return result;
    });
  }

  const { state, revision } = await loadWorkspace(req);
  const result = update(state);

  if (process.env.NODE_ENV === "test") {
    testWorkspaces.set(req.user.id, { state: structuredClone(state), revision: revision + 1 });
    if (auditMeta) {
      appendAuditEntry(testPlatformState, {
        actor: { id: req.user.id, email: req.user.email, role: req.userRole },
        ...auditMeta,
      });
    }
    return result;
  }

  const { error } = await req.supabase.rpc("save_farm_workspace_state", {
    p_state: state,
    p_expected_revision: revision,
  });
  if (error?.code === "40001") {
    const conflict = new Error("This workspace changed in another request. Refresh and try again.");
    conflict.status = 409;
    throw conflict;
  }
  if (error) throw new Error(`Could not save farm workspace: ${error.message}`);
  if (auditMeta) {
    await recordAudit(req, auditMeta.action, auditMeta.targetType, auditMeta.targetId, auditMeta.severity, auditMeta.metadata);
  }
  return result;
}

// Authenticated user identity & RBAC profile
app.get("/api/auth/me", (req, res) => {
  res.json({
    user: req.user,
    role: req.userRole,
    permissions: req.permissions,
    plan: normalizePlan(req.userPlan),
    status: req.userStatus,
    mode: req.authMode,
  });
});

// Self-service workspace plan upgrade (modifies plan tier only, never RBAC role)
app.post("/api/billing/upgrade", requirePermission("workspace:read"), async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const requested = body.plan === "enterprise" ? "ultra" : body.plan;
  if (!["free", "pro", "ultra"].includes(requested)) {
    return res.status(400).json({ error: "Plan must be free, pro, or ultra." });
  }

  if (req.demo) {
    await updateLocalRaw((raw) => {
      let user = raw.platform.users.find((u) => u.id === req.user.id);
      if (!user) {
        user = {
          id: req.user.id,
          email: req.user.email,
          displayName: req.user.displayName,
          role: req.userRole,
          plan: requested,
          status: "active",
          createdAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString(),
        };
        raw.platform.users.push(user);
      } else {
        user.plan = requested;
        user.lastActiveAt = new Date().toISOString();
      }
      appendAuditEntry(raw.platform, {
        actor: { id: req.user.id, email: req.user.email, role: req.userRole },
        action: "billing.plan_upgraded",
        targetType: "user",
        targetId: req.user.id,
        severity: "info",
        metadata: { plan: requested },
      });
    });
  } else if (process.env.NODE_ENV === "test") {
    const user = testPlatformState.users.find((u) => u.id === req.user.id);
    if (user) user.plan = requested;
    appendAuditEntry(testPlatformState, {
      actor: { id: req.user.id, email: req.user.email, role: req.userRole },
      action: "billing.plan_upgraded",
      targetType: "user",
      targetId: req.user.id,
      severity: "info",
      metadata: { plan: requested },
    });
  } else {
    const { error } = await req.supabase.rpc("upgrade_own_plan", { p_plan: requested });
    if (error) throw new Error(`Could not update plan: ${error.message}`);
    await recordAudit(req, "billing.plan_upgraded", "user", req.user.id, "info", { plan: requested });
  }

  req.userPlan = requested;
  res.json({ plan: requested, message: `Workspace switched to ${requested.toUpperCase()} plan.` });
});

app.get("/api/bootstrap", requirePermission("workspace:read"), async (req, res) => {
  const { state } = await loadWorkspace(req);
  const settings = await getPlatformSettings(req);
  const hasImportedReadings = state.observations.length > 0;
  const hasSimulatedDevices = state.devices.some((device) => device.dataMode === "simulated");
  res.json({
    ...state,
    dataMode: hasImportedReadings ? (hasSimulatedDevices ? "mixed" : "measured") : hasSimulatedDevices ? "simulated" : "empty",
    aiMode: isAiConfigured && settings.featureFlags.aiAssistantEnabled ? "provider" : "unavailable",
    platformFlags: settings.featureFlags,
  });
});

app.get("/api/fields", requirePermission("fields:read"), async (req, res) => {
  const { state } = await loadWorkspace(req);
  res.json(state.fields);
});

app.post("/api/observations/import", requirePermission("observations:import"), async (req, res) => {
  const settings = await getPlatformSettings(req);
  if (!settings.featureFlags.csvImportEnabled) {
    return res.status(403).json({ error: "CSV observation import is currently disabled by platform administrators." });
  }
  const rows = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body.observations : null;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500) {
    return res.status(400).json({ error: "Import between 1 and 500 observation rows at a time." });
  }
  const { state } = await loadWorkspace(req);
  const metricRanges = {
    soilMoisture: [0, 100],
    soilTemperature: [-10, 70],
    airTemperature: [-50, 70],
    humidity: [0, 100],
    battery: [0, 100],
    signal: [0, 100],
  };
  const imported = [];
  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      return res.status(400).json({ error: `Row ${index + 1} must be a JSON object.` });
    }
    const field = state.fields.find((item) => item.id === row.fieldId || item.name.toLowerCase() === String(row.fieldName || "").trim().toLowerCase());
    if (!field) return res.status(400).json({ error: `Row ${index + 1}: field was not found. Use an existing field name or ID.` });
    const observedTime = typeof row.observedAt === "string" ? Date.parse(row.observedAt) : NaN;
    if (!Number.isFinite(observedTime)) return res.status(400).json({ error: `Row ${index + 1}: observed_at must be a valid date or timestamp.` });
    const observation = { id: randomUUID(), fieldId: field.id, observedAt: new Date(observedTime).toISOString(), source: "csv" };
    for (const [key, [min, max]] of Object.entries(metricRanges)) {
      if (row[key] === undefined || row[key] === null || row[key] === "") continue;
      const value = Number(row[key]);
      if (!Number.isFinite(value) || value < min || value > max) {
        return res.status(400).json({ error: `Row ${index + 1}: ${key} must be between ${min} and ${max}.` });
      }
      observation[key] = value;
    }
    if (!Object.keys(metricRanges).some((key) => observation[key] !== undefined)) {
      return res.status(400).json({ error: `Row ${index + 1}: include at least one numeric sensor value.` });
    }
    imported.push(observation);
  }

  await updateWorkspace(
    req,
    (workspace) => {
      for (const observation of imported) {
        const field = workspace.fields.find((item) => item.id === observation.fieldId);
        if (observation.soilMoisture !== undefined && (!field.moistureObservedAt || observation.observedAt >= field.moistureObservedAt)) {
          field.moisture = observation.soilMoisture;
          field.moistureSource = "csv";
          field.moistureObservedAt = observation.observedAt;
        }
        if (observation.soilTemperature !== undefined && (!field.temperatureObservedAt || observation.observedAt >= field.temperatureObservedAt)) {
          field.temperature = observation.soilTemperature;
          field.temperatureSource = "csv";
          field.temperatureObservedAt = observation.observedAt;
        }
      }
      workspace.observations = [...imported, ...workspace.observations]
        .sort((a, b) => b.observedAt.localeCompare(a.observedAt))
        .slice(0, 10_000);
    },
    {
      action: "observations.imported",
      targetType: "observation_batch",
      targetId: `${imported.length}`,
      severity: "info",
      metadata: { count: imported.length },
    },
  );
  res.status(201).json({ imported: imported.length });
});

app.post("/api/fields", requirePermission("fields:write"), async (req, res) => {
  const field = validateField(req.body);
  if (field.error) return res.status(400).json({ error: field.error });
  const created = {
    ...field.value,
    id: randomUUID(),
    zones: field.value.zones.length
      ? field.value.zones.map((zone) => ({ ...zone, id: zone.id || randomUUID() }))
      : [{ id: randomUUID(), name: "Zone 1", moisture: field.value.moisture ?? null }],
  };
  await updateWorkspace(
    req,
    (workspace) => workspace.fields.push(created),
    {
      action: "field.created",
      targetType: "field",
      targetId: created.id,
      severity: "info",
      metadata: { name: created.name, area: created.area, crop: created.crop },
    },
  );
  res.status(201).json(created);
});

app.put("/api/fields/:id", requirePermission("fields:write"), async (req, res) => {
  const field = validateField(req.body);
  if (field.error) return res.status(400).json({ error: field.error });
  let updated;
  await updateWorkspace(req, (workspace) => {
    const index = workspace.fields.findIndex((item) => item.id === req.params.id);
    if (index < 0) {
      const error = new Error("Field not found.");
      error.status = 404;
      throw error;
    }
    updated = { ...workspace.fields[index], ...field.value };
    workspace.fields[index] = updated;
  });
  res.json(updated);
});

app.delete("/api/fields/:id", requirePermission("fields:write"), async (req, res) => {
  let found = false;
  await updateWorkspace(
    req,
    (workspace) => {
      found = workspace.fields.some((field) => field.id === req.params.id);
      if (!found) return;
      workspace.fields = workspace.fields.filter((field) => field.id !== req.params.id);
      workspace.devices = workspace.devices.filter((device) => device.fieldId !== req.params.id);
      workspace.observations = workspace.observations.filter((observation) => observation.fieldId !== req.params.id);
      workspace.irrigation = workspace.irrigation.filter((record) => record.fieldId !== req.params.id);
    },
    {
      action: "field.deleted",
      targetType: "field",
      targetId: req.params.id,
      severity: "warning",
      metadata: {},
    },
  );
  if (!found) return res.status(404).json({ error: "Field not found." });
  res.status(204).end();
});

function validateField(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Field details must be sent as a JSON object." };
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const area = Number(input.area);
  const lat = Number(input.lat);
  const lon = Number(input.lon);
  const moisture = input.moisture === null || input.moisture === undefined || input.moisture === "" ? null : Number(input.moisture);
  const temperature = input.temperature === null || input.temperature === undefined || input.temperature === "" ? null : Number(input.temperature);
  const allowedLocationSources = ["village-estimate", "map-pinned", "manual-coordinate", "geocoded"];
  if (!name || name.length > 80) return { error: "Field name is required and must be under 80 characters." };
  if (!Number.isFinite(area) || area <= 0 || area > 1_000_000) return { error: "Area must be a positive number of hectares." };
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) return { error: "Enter valid GPS coordinates." };
  if (moisture !== null && (!Number.isFinite(moisture) || moisture < 0 || moisture > 100)) return { error: "Moisture must be between 0 and 100, or empty when no measurement exists." };
  if (temperature !== null && (!Number.isFinite(temperature) || temperature < -10 || temperature > 70)) return { error: "Temperature must be between -10 and 70, or empty when no measurement exists." };
  return {
    value: {
      ...input,
      name,
      area,
      lat,
      lon,
      locationSource: allowedLocationSources.includes(input.locationSource) ? input.locationSource : "manual-coordinate",
      moistureSource: input.moistureSource === "csv" ? "csv" : moisture === null ? "none" : "simulated",
      temperatureSource: input.temperatureSource === "csv" ? "csv" : temperature === null ? "none" : "simulated",
      moisture,
      temperature,
      zones: Array.isArray(input.zones) ? input.zones : [],
    },
  };
}

app.get("/api/devices", requirePermission("devices:read"), async (req, res) => {
  const { state } = await loadWorkspace(req);
  res.json(state.devices);
});

app.post("/api/devices", requirePermission("devices:write"), async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const { name, fieldId } = body;
  if (typeof name !== "string" || !name.trim()) return res.status(400).json({ error: "Device name is required." });
  const { state } = await loadWorkspace(req);
  if (fieldId && !state.fields.some((field) => field.id === fieldId)) return res.status(400).json({ error: "Choose an existing field." });
  const device = {
    id: randomUUID(),
    name: name.trim(),
    fieldId: fieldId || "",
    status: "offline",
    lastSeen: "Never connected",
    battery: 100,
    signal: 0,
    soilMoisture: null,
    soilTemperature: null,
    airTemperature: null,
    humidity: null,
    dataMode: "unconfigured",
  };
  await updateWorkspace(
    req,
    (workspace) => workspace.devices.push(device),
    {
      action: "device.registered",
      targetType: "device",
      targetId: device.id,
      severity: "info",
      metadata: { name: device.name, fieldId: device.fieldId },
    },
  );
  res.status(201).json(device);
});

app.delete("/api/devices/:id", requirePermission("devices:write"), async (req, res) => {
  let removed = false;
  await updateWorkspace(
    req,
    (workspace) => {
      const existing = workspace.devices.length;
      workspace.devices = workspace.devices.filter((device) => device.id !== req.params.id);
      removed = existing !== workspace.devices.length;
    },
    {
      action: "device.deleted",
      targetType: "device",
      targetId: req.params.id,
      severity: "warning",
      metadata: {},
    },
  );
  if (!removed) return res.status(404).json({ error: "Device not found." });
  res.status(204).end();
});

app.get("/api/irrigation", requirePermission("irrigation:plan"), async (req, res) => {
  const { state } = await loadWorkspace(req);
  res.json(state.irrigation);
});

app.post("/api/irrigation/control", requirePermission("irrigation:control"), async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const { fieldId, zone, command, confirmed } = body;
  if (!confirmed) return res.status(400).json({ error: "Explicit confirmation is required." });
  const { state } = await loadWorkspace(req);
  if (!state.fields.some((field) => field.id === fieldId)) return res.status(400).json({ error: "Choose a valid field." });
  if (!["start", "stop"].includes(command)) return res.status(400).json({ error: "Command must be start or stop." });
  const record = {
    id: randomUUID(),
    fieldId,
    zone: String(zone || "All zones"),
    date: new Date().toISOString(),
    duration: 0,
    water: 0,
    status: "intent-recorded",
    mode: `unconnected-${command}`,
    hardwareActuated: false,
  };
  await updateWorkspace(
    req,
    (workspace) => workspace.irrigation.unshift(record),
    {
      action: "irrigation.intent_recorded",
      targetType: "field",
      targetId: fieldId,
      severity: "info",
      metadata: { zone: record.zone, command },
    },
  );
  res.status(202).json({ message: "Irrigation intent saved. No physical valve was activated.", record, hardwareActuated: false });
});

app.post("/api/assistant", requirePermission("ai:ask"), async (req, res) => {
  const settings = await getPlatformSettings(req);
  if (!settings.featureFlags.aiAssistantEnabled) {
    return res.status(503).json({ error: "AI assistant is disabled by platform administrator settings." });
  }
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) return res.status(400).json({ error: "Ask a question to get started." });
  if (question.length > 1000) return res.status(400).json({ error: "Questions must be 1,000 characters or fewer." });
  const context = body.context && typeof body.context === "object" ? body.context : {};
  if (!isAiConfigured) return res.status(503).json({ error: "AI assistant is unavailable. Configure the server-side OPENAI_API_KEY to enable it." });

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are AgroNova's agricultural decision-support assistant. Provide cautious, transparent estimates, explain assumptions, prioritize local agronomist guidance, and never claim sensor data is real unless the provided context says so. Keep responses practical and concise.",
          },
          { role: "user", content: `Available field context (may be simulated): ${JSON.stringify(context)}\nQuestion: ${question}` },
        ],
        temperature: 0.3,
      }),
    });
    if (!response.ok) return res.status(502).json({ error: `AI provider request failed (${response.status}). Check the server AI configuration.` });
    const result = await response.json();
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return res.status(502).json({ error: "AI provider returned an empty response. Try again later." });
    return res.json({ mode: "provider", answer });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown provider error";
    return res.status(502).json({ error: `AI provider is unreachable: ${detail}` });
  }
});

// ============================================================================
// SUPER ADMIN CABINET APIs (Protected by RBAC: super_admin role & permissions)
// ============================================================================

async function collectPlatformSnapshot(req) {
  if (req.demo) {
    const raw = await loadLocalRaw();
    const tenants = raw.platform.users.map((user) => {
      const ws =
        user.id === "local-demo"
          ? { fields: raw.fields, devices: raw.devices, observations: raw.observations, irrigation: raw.irrigation }
          : raw.platform.tenantWorkspaces[user.id] || emptyWorkspace();
      return {
        ...user,
        fieldsCount: ws.fields.length,
        totalArea: ws.fields.reduce((sum, f) => sum + (Number(f.area) || 0), 0),
        devicesCount: ws.devices.length,
        observationsCount: ws.observations.length,
        irrigationCount: ws.irrigation.length,
        _workspace: ws,
      };
    });
    return {
      tenants,
      auditLogs: raw.platform.auditLogs || [],
      settings: raw.platform.settings,
      mode: "local-demo",
    };
  }

  if (process.env.NODE_ENV === "test") {
    const tenants = testPlatformState.users.map((user) => {
      const ws = testWorkspaces.get(user.id)?.state || emptyWorkspace();
      return {
        ...user,
        fieldsCount: ws.fields.length,
        totalArea: ws.fields.reduce((sum, f) => sum + (Number(f.area) || 0), 0),
        devicesCount: ws.devices.length,
        observationsCount: ws.observations.length,
        irrigationCount: ws.irrigation.length,
        _workspace: ws,
      };
    });
    return {
      tenants,
      auditLogs: testPlatformState.auditLogs || [],
      settings: testPlatformState.settings,
      mode: "test",
    };
  }

  const [{ data: roleRows }, { data: workspaces }, { data: logs }, { data: settingsRow }] = await Promise.all([
    req.supabase.from("user_roles").select("*").order("created_at", { ascending: false }),
    req.supabase.from("farm_workspaces").select("user_id, state, updated_at"),
    req.supabase.from("platform_audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
    req.supabase.from("platform_settings").select("config").eq("id", "global").maybeSingle(),
  ]);

  const wsMap = new Map((workspaces || []).map((w) => [w.user_id, w]));
  const tenants = (roleRows || []).map((row) => {
    const ws = wsMap.get(row.user_id)?.state || emptyWorkspace();
    return {
      id: row.user_id,
      email: row.email || "",
      displayName: row.display_name || "Farm Manager",
      role: row.role || "user",
      plan: row.plan || "free",
      status: row.status || "active",
      createdAt: row.created_at,
      lastActiveAt: wsMap.get(row.user_id)?.updated_at || row.updated_at || row.created_at,
      fieldsCount: (ws.fields || []).length,
      totalArea: (ws.fields || []).reduce((sum, f) => sum + (Number(f.area) || 0), 0),
      devicesCount: (ws.devices || []).length,
      observationsCount: (ws.observations || []).length,
      irrigationCount: (ws.irrigation || []).length,
      _workspace: ws,
    };
  });

  const auditLogs = (logs || []).map((log) => ({
    id: log.id,
    actorId: log.actor_id || "",
    actorEmail: log.actor_email || "",
    actorRole: log.actor_role || "user",
    action: log.action,
    targetType: log.target_type || "",
    targetId: log.target_id || "",
    severity: log.severity || "info",
    metadata: log.metadata || {},
    createdAt: log.created_at,
  }));

  return {
    tenants,
    auditLogs,
    settings: settingsRow?.config ? { ...defaultPlansConfig(), ...settingsRow.config } : defaultPlansConfig(),
    mode: "supabase",
  };
}

app.get("/api/admin/overview", requireRole("super_admin"), requirePermission("admin:overview:read"), async (req, res) => {
  const snapshot = await collectPlatformSnapshot(req);
  const allFields = snapshot.tenants.flatMap((t) => t._workspace.fields || []);
  const allDevices = snapshot.tenants.flatMap((t) => t._workspace.devices || []);
  const cropMap = new Map();
  for (const field of allFields) {
    const key = field.crop || "Other";
    const prev = cropMap.get(key) || { crop: key, count: 0, areaHa: 0 };
    prev.count += 1;
    prev.areaHa += Number(field.area) || 0;
    cropMap.set(key, prev);
  }
  const planMap = { free: 0, pro: 0, ultra: 0 };
  for (const t of snapshot.tenants) {
    const p = normalizePlan(t.plan);
    planMap[p] = (planMap[p] || 0) + 1;
  }

  res.json({
    totals: {
      tenants: snapshot.tenants.length,
      activeTenants: snapshot.tenants.filter((t) => t.status === "active").length,
      suspendedTenants: snapshot.tenants.filter((t) => t.status === "suspended").length,
      superAdmins: snapshot.tenants.filter((t) => t.role === "super_admin").length,
      totalFields: allFields.length,
      totalAreaHa: allFields.reduce((sum, f) => sum + (Number(f.area) || 0), 0),
      totalDevices: allDevices.length,
      simulatedDevices: allDevices.filter((d) => d.dataMode === "simulated").length,
      unconfiguredDevices: allDevices.filter((d) => d.dataMode === "unconfigured").length,
      totalObservations: snapshot.tenants.reduce((sum, t) => sum + t.observationsCount, 0),
      totalIrrigationIntents: snapshot.tenants.reduce((sum, t) => sum + t.irrigationCount, 0),
    },
    planBreakdown: Object.entries(planMap).map(([plan, count]) => ({ plan, count })),
    cropBreakdown: Array.from(cropMap.values()).sort((a, b) => b.areaHa - a.areaHa),
    systemHealth: {
      mode: snapshot.mode,
      supabaseConfigured,
      aiConfigured: isAiConfigured,
      localDemoEnabled,
      uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
    },
    featureFlags: snapshot.settings.featureFlags,
    recentLogs: snapshot.auditLogs.slice(0, 8),
  });
});

app.get("/api/admin/users", requireRole("super_admin"), requirePermission("admin:users:read"), async (req, res) => {
  const snapshot = await collectPlatformSnapshot(req);
  const users = snapshot.tenants.map(({ _workspace, ...rest }) => rest);
  res.json({ users });
});

app.post("/api/admin/users", requireRole("super_admin"), requirePermission("admin:users:write"), async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const role = body.role === "super_admin" ? "super_admin" : "user";
  const planRaw = body.plan === "enterprise" ? "ultra" : body.plan;
  const plan = ["free", "pro", "ultra"].includes(planRaw) ? planRaw : "free";

  if (!email || !email.includes("@") || email.length > 120) {
    return res.status(400).json({ error: "Enter a valid user email address." });
  }
  if (!displayName || displayName.length > 80) {
    return res.status(400).json({ error: "Display name is required (max 80 chars)." });
  }
  if (role === "super_admin" && !req.permissions.includes("admin:roles:write")) {
    return res.status(403).json({ error: "Missing permission to assign super_admin role." });
  }

  if (!req.demo && process.env.NODE_ENV !== "test") {
    return res.status(400).json({ error: "In cloud mode, invite users via Supabase Auth first, then manage their role and plan here." });
  }

  const now = new Date().toISOString();
  const created = {
    id: `tenant-${randomUUID().slice(0, 8)}`,
    email,
    displayName,
    role,
    plan,
    status: "active",
    createdAt: now,
    lastActiveAt: now,
  };

  if (req.demo) {
    await updateLocalRaw((raw) => {
      if (raw.platform.users.some((u) => u.email.toLowerCase() === email)) {
        const conflict = new Error("A user with this email already exists.");
        conflict.status = 409;
        throw conflict;
      }
      raw.platform.users.push(created);
      raw.platform.tenantWorkspaces[created.id] = emptyWorkspace();
      appendAuditEntry(raw.platform, {
        actor: { id: req.user.id, email: req.user.email, role: req.userRole },
        action: "admin.user_created",
        targetType: "user",
        targetId: created.id,
        severity: role === "super_admin" ? "warning" : "info",
        metadata: { email, role, plan },
      });
    });
  } else {
    if (testPlatformState.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: "A user with this email already exists." });
    }
    testPlatformState.users.push(created);
    testWorkspaces.set(created.id, { state: emptyWorkspace(), revision: 1 });
    appendAuditEntry(testPlatformState, {
      actor: { id: req.user.id, email: req.user.email, role: req.userRole },
      action: "admin.user_created",
      targetType: "user",
      targetId: created.id,
      severity: "info",
      metadata: { email, role, plan },
    });
  }

  res.status(201).json({
    ...created,
    fieldsCount: 0,
    totalArea: 0,
    devicesCount: 0,
    observationsCount: 0,
    irrigationCount: 0,
  });
});

app.patch("/api/admin/users/:id", requireRole("super_admin"), requirePermission("admin:users:write"), async (req, res) => {
  const targetId = req.params.id;
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const nextRole = body.role;
  const nextPlan = body.plan === "enterprise" ? "ultra" : body.plan;
  const nextStatus = body.status;

  if (nextRole !== undefined && !["user", "super_admin"].includes(nextRole)) {
    return res.status(400).json({ error: "Role must be user or super_admin." });
  }
  if (nextPlan !== undefined && !["free", "pro", "ultra"].includes(nextPlan)) {
    return res.status(400).json({ error: "Plan must be free, pro, or ultra." });
  }
  if (nextStatus !== undefined && !["active", "suspended"].includes(nextStatus)) {
    return res.status(400).json({ error: "Status must be active or suspended." });
  }
  if (targetId === req.user.id && (nextRole === "user" || nextStatus === "suspended")) {
    return res.status(400).json({ error: "Super Admins cannot demote or suspend their own active account." });
  }

  const applyMutation = (users) => {
    const idx = users.findIndex((u) => u.id === targetId);
    if (idx < 0) {
      const err = new Error("User not found.");
      err.status = 404;
      throw err;
    }
    const existing = users[idx];
    const activeAdminsAfter = users.filter((u) => {
      const r = u.id === targetId && nextRole !== undefined ? nextRole : u.role;
      const s = u.id === targetId && nextStatus !== undefined ? nextStatus : u.status;
      return r === "super_admin" && s === "active";
    }).length;
    if (activeAdminsAfter < 1) {
      const err = new Error("At least one active Super Admin must remain on the platform.");
      err.status = 400;
      throw err;
    }
    const updated = {
      ...existing,
      ...(nextRole !== undefined ? { role: nextRole } : {}),
      ...(nextPlan !== undefined ? { plan: nextPlan } : {}),
      ...(nextStatus !== undefined ? { status: nextStatus } : {}),
    };
    users[idx] = updated;
    return updated;
  };

  let updatedUser;
  if (req.demo) {
    updatedUser = await updateLocalRaw((raw) => {
      const updated = applyMutation(raw.platform.users);
      appendAuditEntry(raw.platform, {
        actor: { id: req.user.id, email: req.user.email, role: req.userRole },
        action: "admin.user_updated",
        targetType: "user",
        targetId,
        severity: nextRole !== undefined || nextStatus === "suspended" ? "warning" : "info",
        metadata: { role: nextRole, plan: nextPlan, status: nextStatus },
      });
      return updated;
    });
  } else if (process.env.NODE_ENV === "test") {
    updatedUser = applyMutation(testPlatformState.users);
    appendAuditEntry(testPlatformState, {
      actor: { id: req.user.id, email: req.user.email, role: req.userRole },
      action: "admin.user_updated",
      targetType: "user",
      targetId,
      severity: nextRole !== undefined || nextStatus === "suspended" ? "warning" : "info",
      metadata: { role: nextRole, plan: nextPlan, status: nextStatus },
    });
  } else {
    const { data: existingRow } = await req.supabase.from("user_roles").select("*").eq("user_id", targetId).maybeSingle();
    if (!existingRow) return res.status(404).json({ error: "User not found." });
    const patch = {
      updated_at: new Date().toISOString(),
      ...(nextRole !== undefined ? { role: nextRole } : {}),
      ...(nextPlan !== undefined ? { plan: nextPlan } : {}),
      ...(nextStatus !== undefined ? { status: nextStatus } : {}),
    };
    const { data: updatedRow, error } = await req.supabase
      .from("user_roles")
      .update(patch)
      .eq("user_id", targetId)
      .select("*")
      .single();
    if (error) throw new Error(`Could not update user: ${error.message}`);
    updatedUser = {
      id: updatedRow.user_id,
      email: updatedRow.email,
      displayName: updatedRow.display_name,
      role: updatedRow.role,
      plan: updatedRow.plan,
      status: updatedRow.status,
      createdAt: updatedRow.created_at,
      lastActiveAt: updatedRow.updated_at,
    };
    await recordAudit(req, "admin.user_updated", "user", targetId, nextRole || nextStatus === "suspended" ? "warning" : "info", {
      role: nextRole,
      plan: nextPlan,
      status: nextStatus,
    });
  }

  res.json(updatedUser);
});

app.get("/api/admin/workspaces/:id", requireRole("super_admin"), requirePermission("admin:overview:read"), async (req, res) => {
  const snapshot = await collectPlatformSnapshot(req);
  const found = snapshot.tenants.find((t) => t.id === req.params.id);
  if (!found) return res.status(404).json({ error: "Tenant workspace not found." });
  const { _workspace, ...tenant } = found;
  res.json({
    tenant,
    fields: _workspace.fields || [],
    devices: _workspace.devices || [],
    observationsCount: (_workspace.observations || []).length,
    irrigation: _workspace.irrigation || [],
  });
});

app.get("/api/admin/telemetry", requireRole("super_admin"), requirePermission("admin:telemetry:read"), async (req, res) => {
  const snapshot = await collectPlatformSnapshot(req);
  const devices = [];
  const irrigation = [];
  for (const tenant of snapshot.tenants) {
    const fieldNameMap = new Map((tenant._workspace.fields || []).map((f) => [f.id, f.name]));
    for (const device of tenant._workspace.devices || []) {
      devices.push({
        ...device,
        ownerEmail: tenant.email,
        ownerName: tenant.displayName,
        fieldName: fieldNameMap.get(device.fieldId) || "Unassigned",
      });
    }
    for (const record of tenant._workspace.irrigation || []) {
      irrigation.push({
        ...record,
        ownerEmail: tenant.email,
        ownerName: tenant.displayName,
        fieldName: fieldNameMap.get(record.fieldId) || "Removed field",
      });
    }
  }
  irrigation.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  res.json({ devices, irrigation });
});

app.get("/api/admin/plans", requireRole("super_admin"), requirePermission("admin:overview:read"), async (req, res) => {
  const settings = await getPlatformSettings(req);
  res.json(settings);
});

app.put("/api/admin/plans", requireRole("super_admin"), requirePermission("admin:plans:write"), async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const defaults = defaultPlansConfig();
  const nextSettings = {
    featureFlags: {
      aiAssistantEnabled: body.featureFlags?.aiAssistantEnabled ?? defaults.featureFlags.aiAssistantEnabled,
      csvImportEnabled: body.featureFlags?.csvImportEnabled ?? defaults.featureFlags.csvImportEnabled,
      maintenanceMode: body.featureFlags?.maintenanceMode ?? defaults.featureFlags.maintenanceMode,
      telegramAlertsEnabled: body.featureFlags?.telegramAlertsEnabled ?? defaults.featureFlags.telegramAlertsEnabled,
    },
    plans: {
      free: { ...defaults.plans.free, ...(body.plans?.free || {}) },
      pro: { ...defaults.plans.pro, ...(body.plans?.pro || {}) },
      ultra: { ...defaults.plans.ultra, ...(body.plans?.enterprise || {}), ...(body.plans?.ultra || {}) },
    },
  };

  for (const tier of ["free", "pro", "ultra"]) {
    const cfg = nextSettings.plans[tier];
    if (
      !Number.isFinite(Number(cfg.maxFields)) ||
      Number(cfg.maxFields) < 1 ||
      !Number.isFinite(Number(cfg.maxDevices)) ||
      Number(cfg.maxDevices) < 0 ||
      !Number.isFinite(Number(cfg.aiQueriesPerDay)) ||
      Number(cfg.aiQueriesPerDay) < 0
    ) {
      return res.status(400).json({ error: `Invalid numeric quota values for ${tier} plan.` });
    }
    cfg.maxFields = Number(cfg.maxFields);
    cfg.maxDevices = Number(cfg.maxDevices);
    cfg.aiQueriesPerDay = Number(cfg.aiQueriesPerDay);
    cfg.priceMonthlyUsd = Math.max(0, Number(cfg.priceMonthlyUsd) || 0);
    cfg.autopilotAccess = Boolean(cfg.autopilotAccess);
  }

  if (req.demo) {
    await updateLocalRaw((raw) => {
      raw.platform.settings = nextSettings;
      appendAuditEntry(raw.platform, {
        actor: { id: req.user.id, email: req.user.email, role: req.userRole },
        action: "admin.platform_settings_updated",
        targetType: "settings",
        targetId: "global",
        severity: nextSettings.featureFlags.maintenanceMode ? "critical" : "warning",
        metadata: { featureFlags: nextSettings.featureFlags },
      });
    });
  } else if (process.env.NODE_ENV === "test") {
    testPlatformState.settings = nextSettings;
    appendAuditEntry(testPlatformState, {
      actor: { id: req.user.id, email: req.user.email, role: req.userRole },
      action: "admin.platform_settings_updated",
      targetType: "settings",
      targetId: "global",
      severity: "warning",
      metadata: { featureFlags: nextSettings.featureFlags },
    });
  } else {
    const { error } = await req.supabase
      .from("platform_settings")
      .update({ config: nextSettings, updated_at: new Date().toISOString() })
      .eq("id", "global");
    if (error) throw new Error(`Could not update platform settings: ${error.message}`);
    await recordAudit(req, "admin.platform_settings_updated", "settings", "global", "warning", {
      featureFlags: nextSettings.featureFlags,
    });
  }

  res.json(nextSettings);
});

app.get("/api/admin/audit", requireRole("super_admin"), requirePermission("admin:audit:read"), async (req, res) => {
  const snapshot = await collectPlatformSnapshot(req);
  const severity = typeof req.query.severity === "string" ? req.query.severity : "all";
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  let logs = snapshot.auditLogs;
  if (severity !== "all") {
    logs = logs.filter((entry) => entry.severity === severity);
  }
  if (q) {
    logs = logs.filter((entry) =>
      `${entry.action} ${entry.actorEmail} ${entry.targetType} ${entry.targetId} ${JSON.stringify(entry.metadata)}`.toLowerCase().includes(q),
    );
  }
  res.json({ logs });
});

const frontendDist = path.resolve(__dirname, "../dist");
app.use(express.static(frontendDist));
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  res.sendFile(path.join(frontendDist, "index.html"), (error) => {
    if (error) next();
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = Number(error.status || error.statusCode);
  const clientError = Number.isInteger(status) && status >= 400 && status < 500;
  if (!clientError) console.error("API request failed:", error);
  const message =
    error.type === "entity.parse.failed"
      ? "Request body must be valid JSON."
      : clientError
        ? error.message
        : "An unexpected API error occurred. Check the server logs.";
  res.status(clientError ? status : 500).json({ error: message });
});

if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => {
    console.log(`AgroNova API listening on http://localhost:${port}`);
    if (!supabaseConfigured) console.warn("Supabase is not configured; authentication and farm data APIs will return setup-required errors.");
  });
}

export { app };
