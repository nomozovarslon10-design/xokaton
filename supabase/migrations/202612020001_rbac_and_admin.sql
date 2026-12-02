-- AgroNova AI: RBAC, Platform Tenants, Audit Logs, and Governance Settings

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default 'Farm Manager',
  role text not null default 'user' check (role in ('user', 'super_admin')),
  plan text not null default 'free' check (plan in ('free', 'pro', 'ultra')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text not null default '',
  actor_role text not null default 'user',
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id text primary key default 'global',
  config jsonb not null default '{
    "featureFlags": {
      "aiAssistantEnabled": true,
      "csvImportEnabled": true,
      "maintenanceMode": false,
      "telegramAlertsEnabled": false
    },
    "plans": {
      "free": { "maxFields": 5, "maxDevices": 3, "aiQueriesPerDay": 15, "autopilotAccess": false, "priceMonthlyUsd": 0 },
      "pro": { "maxFields": 40, "maxDevices": 30, "aiQueriesPerDay": 200, "autopilotAccess": true, "priceMonthlyUsd": 20 },
      "ultra": { "maxFields": 500, "maxDevices": 1000, "aiQueriesPerDay": 5000, "autopilotAccess": true, "priceMonthlyUsd": 50 }
    }
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values ('global') on conflict (id) do nothing;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'super_admin'
      and status = 'active'
  );
$$;

alter table public.user_roles enable row level security;
alter table public.platform_audit_logs enable row level security;
alter table public.platform_settings enable row level security;

revoke all on table public.user_roles from anon, public;
revoke all on table public.platform_audit_logs from anon, public;
revoke all on table public.platform_settings from anon, public;

grant select on table public.user_roles to authenticated;
grant select, insert, update on table public.user_roles to authenticated;
grant select, insert on table public.platform_audit_logs to authenticated;
grant select, update on table public.platform_settings to authenticated;

-- User roles policies: users read own profile; only super_admin can list/modify roles/plans/status
create policy "Users can read own role profile"
  on public.user_roles for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_super_admin());

create policy "Users can register default non-admin profile on signup"
  on public.user_roles for insert
  to authenticated
  with check ((select auth.uid()) = user_id and role = 'user' and status = 'active');

create policy "Only super admins can update user roles"
  on public.user_roles for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Allow super admins to read all farm workspaces for governance
create policy "Super admins can read all farm workspaces"
  on public.farm_workspaces for select
  to authenticated
  using (public.is_super_admin());

-- Audit logs policies
create policy "Super admins can read all audit logs"
  on public.platform_audit_logs for select
  to authenticated
  using (public.is_super_admin());

create policy "Authenticated users can append own audit logs"
  on public.platform_audit_logs for insert
  to authenticated
  with check ((select auth.uid()) = actor_id or public.is_super_admin());

-- Platform settings policies
create policy "Authenticated users can read platform settings"
  on public.platform_settings for select
  to authenticated
  using (true);

create policy "Only super admins can update platform settings"
  on public.platform_settings for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create or replace function public.upgrade_own_plan(p_plan text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_plan not in ('free', 'pro', 'ultra') then
    raise exception 'Invalid plan tier' using errcode = '22023';
  end if;
  update public.user_roles
  set plan = p_plan,
      updated_at = now()
  where user_id = auth.uid();
  return p_plan;
end;
$$;

revoke all on function public.upgrade_own_plan(text) from public;
grant execute on function public.upgrade_own_plan(text) to authenticated;
