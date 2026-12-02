import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

process.env.NODE_ENV = "test";
process.env.ENABLE_LOCAL_DEMO = "true";
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.OPENAI_API_KEY;
const demoDirectory = await mkdtemp(path.join(os.tmpdir(), "agronova-local-demo-"));
const demoDataFile = path.join(demoDirectory, "data.json");
await writeFile(demoDataFile, JSON.stringify({ fields: [], devices: [], observations: [], irrigation: [] }));
process.env.LOCAL_DEMO_DATA_FILE = demoDataFile;
const { app } = await import("./index.js");
let server;
let baseUrl;

before(async () => {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  server = app.listen(port, "127.0.0.1");
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(demoDirectory, { recursive: true, force: true });
});

function request(pathname, init = {}, userId = "test-owner", isAdmin = false) {
  let token;
  if (userId === "local-demo") token = "agronova-local-demo";
  else if (userId === "local-superadmin") token = "agronova-local-superadmin";
  else token = isAdmin ? `test-admin-${userId}` : `test-token-${userId}`;

  return fetch(`${baseUrl}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
}

async function createField(userId, name = "Test field") {
  const response = await request(
    "/api/fields",
    {
      method: "POST",
      body: JSON.stringify({
        name,
        area: 4,
        lat: 40.1,
        lon: 69.2,
        locationSource: "map-pinned",
        crop: "Wheat",
        soil: "Loam",
        stage: "Vegetative",
        planted: "",
        zones: [{ id: "zone-test", name: "North zone", moisture: 58 }],
      }),
    },
    userId,
  );
  assert.equal(response.status, 201);
  return response.json();
}

test("API requires an authenticated user and reports missing cloud configuration", async () => {
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, "ok");

  const unauthorized = await fetch(`${baseUrl}/api/bootstrap`);
  assert.equal(unauthorized.status, 401);

  const unconfigured = await fetch(`${baseUrl}/api/bootstrap`, { headers: { Authorization: "Bearer not-a-test-token" } });
  assert.equal(unconfigured.status, 503);
  assert.match((await unconfigured.json()).error, /Supabase/);
});

test("field creation validates coordinates and preserves zones", async () => {
  const invalidBody = await request("/api/fields", { method: "POST", body: "null" });
  assert.equal(invalidBody.status, 400);
  assert.match((await invalidBody.json()).error, /JSON/);

  const invalid = await request("/api/fields", {
    method: "POST",
    body: JSON.stringify({ name: "Bad field", area: 4, lat: 100, lon: 12 }),
  });
  assert.equal(invalid.status, 400);

  const created = await createField("field-owner", "Test plot");
  assert.equal(created.zones[0].name, "North zone");
  assert.equal(created.locationSource, "map-pinned");
});

test("farm workspaces are isolated by authenticated user", async () => {
  const field = await createField("isolated-owner", "Private field");
  const otherBootstrap = await (await request("/api/bootstrap", {}, "different-owner")).json();
  assert.deepEqual(otherBootstrap.fields, []);

  const update = await request(
    `/api/fields/${field.id}`,
    {
      method: "PUT",
      body: JSON.stringify({ ...field, name: "Attempted cross-user edit" }),
    },
    "different-owner",
  );
  assert.equal(update.status, 404);
});

test("local demo reads and writes its JSON workspace without Supabase", async () => {
  const created = await request(
    "/api/fields",
    {
      method: "POST",
      body: JSON.stringify({ name: "Local demo plot", area: 2, lat: 40.1, lon: 69.2, crop: "Wheat", soil: "Loam", stage: "Vegetative", planted: "" }),
    },
    "local-demo",
  );
  assert.equal(created.status, 201);
  assert.equal((await created.json()).zones[0].moisture, null);

  const storedState = JSON.parse(await readFile(demoDataFile, "utf8"));
  assert.equal(storedState.fields.length, 1);
  assert.equal(storedState.fields[0].name, "Local demo plot");
  const bootstrap = await (await request("/api/bootstrap", {}, "local-demo")).json();
  assert.equal(bootstrap.fields[0].name, "Local demo plot");
});

test("CSV observations validate atomically and retain measured provenance", async () => {
  const userId = "csv-owner";
  const field = await createField(userId, "CSV plot");
  const invalidBatch = await request(
    "/api/observations/import",
    {
      method: "POST",
      body: JSON.stringify({
        observations: [
          { fieldId: field.id, observedAt: "2026-12-01T10:00:00Z", soilMoisture: 61 },
          { fieldId: field.id, observedAt: "2026-12-01T11:00:00Z", humidity: 101 },
        ],
      }),
    },
    userId,
  );
  assert.equal(invalidBatch.status, 400);
  let bootstrap = await (await request("/api/bootstrap", {}, userId)).json();
  assert.equal(bootstrap.observations.length, 0);
  assert.equal(bootstrap.fields[0].moistureSource, "none");

  const imported = await request(
    "/api/observations/import",
    {
      method: "POST",
      body: JSON.stringify({
        observations: [{ fieldName: field.name, observedAt: "2026-12-01T10:00:00Z", soilMoisture: 61, soilTemperature: 19, humidity: 47 }],
      }),
    },
    userId,
  );
  assert.equal(imported.status, 201);
  assert.equal((await imported.json()).imported, 1);
  bootstrap = await (await request("/api/bootstrap", {}, userId)).json();
  assert.equal(bootstrap.observations[0].source, "csv");
  assert.equal(bootstrap.fields[0].moisture, 61);
  assert.equal(bootstrap.fields[0].moistureSource, "csv");
  assert.equal(bootstrap.fields[0].temperature, 19);

  const olderImport = await request(
    "/api/observations/import",
    {
      method: "POST",
      body: JSON.stringify({
        observations: [{ fieldId: field.id, observedAt: "2026-12-01T09:00:00Z", soilMoisture: 55 }],
      }),
    },
    userId,
  );
  assert.equal(olderImport.status, 201);
  bootstrap = await (await request("/api/bootstrap", {}, userId)).json();
  assert.equal(bootstrap.fields[0].moisture, 61);
  assert.equal(bootstrap.observations.length, 2);
});

test("irrigation intents require confirmation and never actuate hardware", async () => {
  const userId = "irrigation-owner";
  const field = await createField(userId, "Water test plot");
  const payload = { fieldId: field.id, zone: "Block A", command: "start" };
  const unconfirmed = await request("/api/irrigation/control", { method: "POST", body: JSON.stringify({ ...payload, confirmed: false }) }, userId);
  assert.equal(unconfirmed.status, 400);

  const confirmed = await request("/api/irrigation/control", { method: "POST", body: JSON.stringify({ ...payload, confirmed: true }) }, userId);
  assert.equal(confirmed.status, 202);
  const result = await confirmed.json();
  assert.equal(result.hardwareActuated, false);
  assert.match(result.message, /No physical valve was activated/);
});

test("assistant reports unavailable when no provider is configured", async () => {
  const response = await request("/api/assistant", {
    method: "POST",
    body: JSON.stringify({ question: "How is my soil moisture?", context: { field: { name: "Test plot", moisture: 41, crop: "Wheat" } } }),
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /OPENAI_API_KEY/);
});

test("assistant rejects oversized questions with a clear validation error", async () => {
  const response = await request("/api/assistant", {
    method: "POST",
    body: JSON.stringify({ question: "x".repeat(1001) }),
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /1,000 characters/);
});

test("RBAC enforces role boundaries between user and super_admin", async () => {
  const meUser = await request("/api/auth/me", {}, "regular-farmer", false);
  assert.equal(meUser.status, 200);
  const meUserBody = await meUser.json();
  assert.equal(meUserBody.role, "user");
  assert.ok(!meUserBody.permissions.includes("admin:users:read"));

  // Regular user must get 403 Forbidden on all Super Admin endpoints
  for (const adminPath of ["/api/admin/overview", "/api/admin/users", "/api/admin/telemetry", "/api/admin/plans", "/api/admin/audit"]) {
    const blocked = await request(adminPath, {}, "regular-farmer", false);
    assert.equal(blocked.status, 403, `Expected 403 for user on ${adminPath}`);
  }

  // Super Admin must succeed
  const meAdmin = await request("/api/auth/me", {}, "root-admin", true);
  assert.equal(meAdmin.status, 200);
  const meAdminBody = await meAdmin.json();
  assert.equal(meAdminBody.role, "super_admin");
  assert.ok(meAdminBody.permissions.includes("admin:users:write"));

  const overview = await request("/api/admin/overview", {}, "root-admin", true);
  assert.equal(overview.status, 200);
  const overviewData = await overview.json();
  assert.ok(overviewData.totals.tenants >= 1);
});

test("Super Admin can provision tenants, manage RBAC/plans, prevent self-demotion, and record audit logs", async () => {
  const createdRes = await request(
    "/api/admin/users",
    {
      method: "POST",
      body: JSON.stringify({ email: "agro@holding.uz", displayName: "Agro Holding", role: "user", plan: "pro" }),
    },
    "root-admin",
    true,
  );
  assert.equal(createdRes.status, 201);
  const created = await createdRes.json();
  assert.equal(created.email, "agro@holding.uz");

  // Prevent self-demotion
  const selfDemote = await request(
    "/api/admin/users/root-admin",
    { method: "PATCH", body: JSON.stringify({ role: "user" }) },
    "root-admin",
    true,
  );
  assert.equal(selfDemote.status, 400);

  // Suspend target user and verify suspension blocks API access
  const suspend = await request(
    `/api/admin/users/${created.id}`,
    { method: "PATCH", body: JSON.stringify({ status: "suspended", plan: "ultra" }) },
    "root-admin",
    true,
  );
  assert.equal(suspend.status, 200);
  const suspendedBody = await suspend.json();
  assert.equal(suspendedBody.status, "suspended");
  assert.equal(suspendedBody.plan, "ultra");

  const blockedSuspended = await request("/api/bootstrap", {}, created.id, false);
  assert.equal(blockedSuspended.status, 403);

  // Audit log captures admin mutations
  const auditRes = await request("/api/admin/audit?q=admin.user_updated", {}, "root-admin", true);
  assert.equal(auditRes.status, 200);
  const auditData = await auditRes.json();
  assert.ok(auditData.logs.some((log) => log.action === "admin.user_updated" && log.targetId === created.id));
});

test("Super Admin platform feature flags control workspace capabilities", async () => {
  const plansRes = await request("/api/admin/plans", {}, "local-superadmin", false);
  assert.equal(plansRes.status, 200);
  const plans = await plansRes.json();
  plans.featureFlags.csvImportEnabled = false;

  const updatePlans = await request(
    "/api/admin/plans",
    { method: "PUT", body: JSON.stringify(plans) },
    "local-superadmin",
    false,
  );
  assert.equal(updatePlans.status, 200);

  const importAttempt = await request(
    "/api/observations/import",
    { method: "POST", body: JSON.stringify({ observations: [{ fieldName: "Local demo plot", observedAt: "2026-12-01T10:00:00Z", soilMoisture: 50 }] }) },
    "local-demo",
  );
  assert.equal(importAttempt.status, 403);

  // Restore csvImportEnabled
  plans.featureFlags.csvImportEnabled = true;
  await request("/api/admin/plans", { method: "PUT", body: JSON.stringify(plans) }, "local-superadmin", false);
});

test("Users can upgrade between Free, Pro ($20), and Ultra ($50) plans without altering RBAC role", async () => {
  const plans = await (await request("/api/admin/plans", {}, "local-superadmin", false)).json();
  assert.equal(plans.plans.pro.priceMonthlyUsd, 20);
  assert.equal(plans.plans.ultra.priceMonthlyUsd, 50);

  const upgradePro = await request(
    "/api/billing/upgrade",
    { method: "POST", body: JSON.stringify({ plan: "pro" }) },
    "local-demo",
  );
  assert.equal(upgradePro.status, 200);
  assert.equal((await upgradePro.json()).plan, "pro");

  const upgradeUltra = await request(
    "/api/billing/upgrade",
    { method: "POST", body: JSON.stringify({ plan: "ultra" }) },
    "local-demo",
  );
  assert.equal(upgradeUltra.status, 200);
  assert.equal((await upgradeUltra.json()).plan, "ultra");

  const me = await (await request("/api/auth/me", {}, "local-demo")).json();
  assert.equal(me.plan, "ultra");
  assert.equal(me.role, "user");
});
