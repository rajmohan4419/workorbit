-- Fix all tables using uuid_generate_v4() as default → gen_random_uuid()
ALTER TABLE public.workspaces          ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.workspace_members   ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.workspace_invites   ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.projects            ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.project_members     ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.project_invites     ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.tasks               ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.task_comments       ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.task_attachments    ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.task_logs           ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.notifications       ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.sprints             ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.labels              ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.task_subtasks       ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.time_logs           ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.task_dependencies   ALTER COLUMN id SET DEFAULT gen_random_uuid();
