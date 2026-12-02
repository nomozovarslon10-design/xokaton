create table if not exists public.farm_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{"fields":[],"devices":[],"observations":[],"irrigation":[]}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint farm_workspaces_state_shape check (
    jsonb_typeof(state) = 'object'
    and coalesce(jsonb_typeof(state->'fields'), '') = 'array'
    and coalesce(jsonb_typeof(state->'devices'), '') = 'array'
    and coalesce(jsonb_typeof(state->'observations'), '') = 'array'
    and coalesce(jsonb_typeof(state->'irrigation'), '') = 'array'
  )
);

alter table public.farm_workspaces enable row level security;
revoke all on table public.farm_workspaces from anon, public;
grant select, insert, update on table public.farm_workspaces to authenticated;

create policy "Users can read their own farm workspace"
  on public.farm_workspaces for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own farm workspace"
  on public.farm_workspaces for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own farm workspace"
  on public.farm_workspaces for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.save_farm_workspace_state(
  p_state jsonb,
  p_expected_revision bigint
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  saved_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if jsonb_typeof(p_state) is distinct from 'object'
    or jsonb_typeof(p_state->'fields') is distinct from 'array'
    or jsonb_typeof(p_state->'devices') is distinct from 'array'
    or jsonb_typeof(p_state->'observations') is distinct from 'array'
    or jsonb_typeof(p_state->'irrigation') is distinct from 'array' then
    raise exception 'Invalid farm workspace data' using errcode = '22023';
  end if;

  if p_expected_revision = 0 then
    insert into public.farm_workspaces (user_id, state, revision)
    values (auth.uid(), p_state, 1)
    on conflict (user_id) do nothing
    returning revision into saved_revision;
  else
    update public.farm_workspaces
    set state = p_state,
        revision = revision + 1,
        updated_at = now()
    where user_id = auth.uid()
      and revision = p_expected_revision
    returning revision into saved_revision;
  end if;

  if saved_revision is null then
    raise exception 'Farm workspace revision conflict' using errcode = '40001';
  end if;

  return saved_revision;
end;
$$;

revoke all on function public.save_farm_workspace_state(jsonb, bigint) from public;
grant execute on function public.save_farm_workspace_state(jsonb, bigint) to authenticated;
