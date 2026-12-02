-- Add missing expires_at columns that the app code already relies on
alter table public.workspace_invites
  add column if not exists expires_at timestamptz default now() + interval '7 days';

update public.workspace_invites
  set expires_at = created_at + interval '7 days'
  where expires_at is null;

alter table public.project_invites
  add column if not exists expires_at timestamptz default now() + interval '7 days';

update public.project_invites
  set expires_at = created_at + interval '7 days'
  where expires_at is null;
