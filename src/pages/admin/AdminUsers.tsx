import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye, Plus, Search, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { api } from "@/api";
import type { AdminWorkspaceDetail, PlatformUserRecord } from "@/types";
import type { AccountStatus, PlanTier, Role } from "@/lib/rbac";
import { Button, Card, CardHeader, EmptyState, Modal, PageLoader, PageTitle, StatusPill } from "@/components/Shared";
import { Input, SelectInput } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/Toast";

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<PlatformUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectDetail, setInspectDetail] = useState<AdminWorkspaceDetail | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const notify = useToast();

  async function loadUsers() {
    setLoading(true);
    setError("");
    try {
      const res = await api.admin.users();
      setUsers(res.users);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load user directory.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  const filtered = useMemo(
    () =>
      users.filter(
        (u) =>
          (roleFilter === "all" || u.role === roleFilter) &&
          `${u.email} ${u.displayName} ${u.plan}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [users, roleFilter, query],
  );

  async function mutateUser(userId: string, patch: { role?: Role; plan?: PlanTier; status?: AccountStatus }) {
    try {
      const updated = await api.admin.updateUser(userId, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated } : u)));
      notify("User RBAC / plan updated.");
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not update user.", "error");
    }
  }

  async function openInspector(userId: string) {
    setInspectLoading(true);
    try {
      setInspectDetail(await api.admin.workspaceDetail(userId));
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not load workspace details.", "error");
    } finally {
      setInspectLoading(false);
    }
  }

  if (loading) return <PageLoader label="Loading tenant & RBAC directory…" />;
  if (error) {
    return (
      <Card className="p-8 text-center space-y-3">
        <strong className="text-destructive font-bold">Could not load users</strong>
        <p className="text-xs text-muted-foreground">{error}</p>
        <Button variant="outline" onClick={() => void loadUsers()}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="RBAC & TENANT GOVERNANCE"
        title="Users & RBAC"
        description="Assign roles, manage subscription plans, suspend or activate accounts, and inspect farm workspaces."
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Provision tenant
          </Button>
        }
      />

      <Card className="space-y-4">
        <CardHeader title="Platform accounts" subtitle={`${users.length} registered accounts across the platform`} />

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search by email, name, or plan…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <SelectInput
            className="sm:w-44"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "all" | Role)}
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            <option value="user">Farm Manager (user)</option>
            <option value="super_admin">Super Admin</option>
          </SelectInput>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Account</TableHead>
              <TableHead>Role (RBAC)</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Workspace</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <div>
                      <strong className="block font-bold text-foreground">
                        {user.displayName} {isSelf && <span className="text-[10px] text-emerald-600">(You)</span>}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">{user.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <SelectInput
                      className="h-8 w-36 text-xs"
                      value={user.role}
                      disabled={isSelf}
                      aria-label={`Role for ${user.email}`}
                      onChange={(e) => void mutateUser(user.id, { role: e.target.value as Role })}
                    >
                      <option value="user">user</option>
                      <option value="super_admin">super_admin</option>
                    </SelectInput>
                  </TableCell>
                  <TableCell>
                    <SelectInput
                      className="h-8 w-28 text-xs capitalize"
                      value={user.plan}
                      aria-label={`Plan for ${user.email}`}
                      onChange={(e) => void mutateUser(user.id, { plan: e.target.value as PlanTier })}
                    >
                      <option value="free">Free ($0)</option>
                      <option value="pro">Pro ($20)</option>
                      <option value="ultra">Ultra ($50)</option>
                    </SelectInput>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-medium">
                      {user.fieldsCount} fields · {user.totalArea.toFixed(1)} ha
                    </span>
                    <span className="block text-[10px] text-muted-foreground">{user.devicesCount} devices</span>
                  </TableCell>
                  <TableCell>
                    <StatusPill tone={user.status === "active" ? "green" : "danger"}>{user.status}</StatusPill>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        disabled={inspectLoading}
                        onClick={() => void openInspector(user.id)}
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </Button>
                      <Button
                        variant={user.status === "active" ? "danger" : "primary"}
                        className="h-8 px-2.5 text-xs"
                        disabled={isSelf}
                        onClick={() =>
                          void mutateUser(user.id, { status: user.status === "active" ? "suspended" : "active" })
                        }
                      >
                        {user.status === "active" ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Activate
                          </>
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!filtered.length && (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState title="No matching accounts" description="Adjust your search or provision a new tenant." />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {createOpen && (
        <ProvisionTenantModal
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => {
            setUsers((prev) => [created, ...prev]);
            setCreateOpen(false);
            notify(`Provisioned ${created.email}`);
          }}
        />
      )}

      {inspectDetail && (
        <Modal
          title={inspectDetail.tenant.displayName}
          eyebrow={`WORKSPACE INSPECTOR · ${inspectDetail.tenant.email.toUpperCase()}`}
          size="wide"
          onClose={() => setInspectDetail(null)}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                <span className="text-muted-foreground">Role</span>
                <strong className="block text-sm mt-0.5">{inspectDetail.tenant.role}</strong>
              </div>
              <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                <span className="text-muted-foreground">Fields</span>
                <strong className="block text-sm mt-0.5">{inspectDetail.fields.length}</strong>
              </div>
              <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                <span className="text-muted-foreground">Devices</span>
                <strong className="block text-sm mt-0.5">{inspectDetail.devices.length}</strong>
              </div>
              <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                <span className="text-muted-foreground">Observations</span>
                <strong className="block text-sm mt-0.5">{inspectDetail.observationsCount}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <strong className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Fields</strong>
              {inspectDetail.fields.length ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {inspectDetail.fields.map((f) => (
                    <div key={f.id} className="rounded-xl bg-background/60 border border-border/60 p-3 flex justify-between">
                      <div>
                        <strong className="block">{f.name}</strong>
                        <span className="text-muted-foreground">
                          {f.crop} · {f.area} ha
                        </span>
                      </div>
                      <StatusPill tone={f.moistureSource === "csv" ? "blue" : "neutral"}>
                        {f.moisture === null ? "No reading" : `${f.moisture}%`}
                      </StatusPill>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No fields in this tenant workspace.</p>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProvisionTenantModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (created: PlatformUserRecord) => void;
}) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [plan, setPlan] = useState<PlanTier>("pro");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await api.admin.createUser({ email: email.trim(), displayName: displayName.trim(), role, plan });
      onCreated(created);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not provision tenant.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Provision tenant account" eyebrow="SUPER ADMIN PROVISIONING" onClose={onClose}>
      <form className="space-y-3.5" onSubmit={(e) => void submit(e)}>
        <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>Creates an isolated tenant workspace in the local platform registry with assigned RBAC role and plan tier.</span>
        </div>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Display name</span>
          <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Surxon Agro Holding" />
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Email</span>
          <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ops@surxonagro.uz" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs font-semibold">
            <span>Role</span>
            <SelectInput value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="user">user (Farm Manager)</option>
              <option value="super_admin">super_admin</option>
            </SelectInput>
          </label>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Plan Tier</span>
            <SelectInput value={plan} onChange={(e) => setPlan(e.target.value as PlanTier)}>
              <option value="free">Free ($0)</option>
              <option value="pro">Pro ($20)</option>
              <option value="ultra">Ultra ($50)</option>
            </SelectInput>
          </label>
        </div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving}>{saving ? "Creating…" : "Create tenant"}</Button>
        </div>
      </form>
    </Modal>
  );
}
