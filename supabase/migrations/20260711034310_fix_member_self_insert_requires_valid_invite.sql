-- Fix: project_members had no self-insert path at all, so invite acceptance
-- for projects was always blocked by RLS for non-admins.
-- Also tighten: workspace_members previously allowed ANY authenticated user to
-- insert themselves into ANY workspace (user_id = auth.uid() with no invite
-- check). Both policies now require a valid, non-expired invite matching the
-- user's email, unless the actor is already a workspace admin/owner.

drop policy if exists "wm_insert" on public.workspace_members;
create policy "wm_insert" on public.workspace_members
for insert
with check (
  is_workspace_admin(workspace_id)
  or (
    user_id = auth.uid()
    and exists (
      select 1 from public.workspace_invites wi
      where wi.workspace_id = workspace_members.workspace_id
        and wi.email = (auth.jwt() ->> 'email')
        and wi.expires_at > now()
    )
  )
);

drop policy if exists "pm_insert" on public.project_members;
create policy "pm_insert" on public.project_members
for insert
with check (
  is_workspace_admin(project_workspace_id(project_id))
  or (
    user_id = auth.uid()
    and exists (
      select 1 from public.project_invites pi
      where pi.project_id = project_members.project_id
        and pi.email = (auth.jwt() ->> 'email')
        and pi.expires_at > now()
    )
  )
);
