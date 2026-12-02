-- Enable uuid-ossp extension (makes uuid_generate_v4() available)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;

-- Replace handle_new_user using gen_random_uuid() as primary UUID generator
-- (built-in, no extension needed) with uuid_generate_v4 as fallback via extensions schema
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  is_invited boolean;
  new_ws_id  uuid;
  base_slug  text;
  final_slug text;
BEGIN
  -- Check if this email has a pending invite
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_invites WHERE email = NEW.email
  ) INTO is_invited;

  -- Insert profile row
  INSERT INTO public.profiles (id, full_name, first_name, last_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.email,
    CASE
      WHEN EXISTS (SELECT 1 FROM public.profiles) THEN 'member'::app_role
      ELSE 'admin'::app_role
    END
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name  = EXCLUDED.full_name,
    email      = EXCLUDED.email,
    first_name = COALESCE(profiles.first_name, EXCLUDED.first_name),
    last_name  = COALESCE(profiles.last_name, EXCLUDED.last_name);

  IF NOT is_invited THEN
    -- Build a collision-safe slug using gen_random_uuid() (no extension needed)
    base_slug  := regexp_replace(lower(split_part(NEW.email, '@', 1)), '[^a-z0-9]', '-', 'g');
    final_slug := base_slug || '-' || left(gen_random_uuid()::text, 6);

    WHILE EXISTS (SELECT 1 FROM public.workspaces WHERE slug = final_slug) LOOP
      final_slug := base_slug || '-' || left(gen_random_uuid()::text, 6);
    END LOOP;

    INSERT INTO public.workspaces (name, slug, owner_id)
    VALUES (
      split_part(NEW.email, '@', 1) || '''s Workspace',
      final_slug,
      NEW.id
    )
    RETURNING id INTO new_ws_id;

    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (new_ws_id, NEW.id, 'owner'::workspace_role);

  ELSE
    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    SELECT workspace_id, NEW.id, role
    FROM public.workspace_invites
    WHERE email = NEW.email
    ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role;

    DELETE FROM public.workspace_invites WHERE email = NEW.email;
  END IF;

  RETURN NEW;
END;
$function$;
