-- Fix is_workspace_admin to check BOTH workspace_members AND workspaces.owner_id
CREATE OR REPLACE FUNCTION public.is_workspace_admin(ws_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = ws_id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
  )
  OR EXISTS (
    SELECT 1 FROM public.workspaces
    WHERE id = ws_id
      AND owner_id = auth.uid()
  );
$function$;

-- Drop the duplicate/conflicting policies, keep only the wi_* set (more explicit)
DROP POLICY IF EXISTS "Invite management" ON public.workspace_invites;
DROP POLICY IF EXISTS "Invite view" ON public.workspace_invites;

-- Ensure wi_select also allows invitees to see their own invites (by email)
DROP POLICY IF EXISTS "wi_select" ON public.workspace_invites;
CREATE POLICY "wi_select" ON public.workspace_invites
  FOR SELECT TO public
  USING (
    is_workspace_admin(workspace_id)
    OR invited_by = auth.uid()
    OR email = (auth.jwt() ->> 'email')
  );
