-- Phase 1 automation settings (per-project toggles, no rule builder yet)
create table if not exists automation_settings (
  project_id uuid primary key references projects(id) on delete cascade,
  auto_assign_on_progress boolean not null default false,
  auto_complete_on_subtasks boolean not null default false,
  due_date_reminder_hours int, -- null = disabled, e.g. 24 = remind 24h before due
  updated_at timestamptz not null default now()
);

alter table automation_settings enable row level security;

-- Members of the project's workspace can view/manage automation settings
create policy "workspace members can view automation settings"
  on automation_settings for select
  using (
    exists (
      select 1 from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where p.id = automation_settings.project_id
      and wm.user_id = auth.uid()
    )
  );

create policy "workspace members can manage automation settings"
  on automation_settings for all
  using (
    exists (
      select 1 from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where p.id = automation_settings.project_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner','admin')
    )
  );

-- Track whether a due-date reminder has already fired, and log every automation action
alter table tasks add column if not exists due_reminder_sent boolean not null default false;

create table if not exists automation_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  rule_type text not null, -- 'auto_assign_on_progress' | 'auto_complete_on_subtasks' | 'due_date_reminder'
  detail text,
  executed_at timestamptz not null default now()
);

alter table automation_runs enable row level security;

create policy "workspace members can view automation runs"
  on automation_runs for select
  using (
    exists (
      select 1 from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where p.id = automation_runs.project_id
      and wm.user_id = auth.uid()
    )
  );

-- Recipe 1: auto-assign task to the person who moves it into "in_progress", if unassigned
create or replace function fn_auto_assign_on_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enabled boolean;
begin
  if new.status = 'in_progress'
     and old.status is distinct from new.status
     and new.assigned_to is null then

    select auto_assign_on_progress into v_enabled
    from automation_settings
    where project_id = new.project_id;

    if v_enabled then
      new.assigned_to := auth.uid();

      insert into automation_runs (project_id, task_id, rule_type, detail)
      values (new.project_id, new.id, 'auto_assign_on_progress',
              'Assigned to ' || auth.uid()::text || ' on move to in_progress');
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_auto_assign_on_progress on tasks;
create trigger trg_auto_assign_on_progress
  before update on tasks
  for each row
  execute function fn_auto_assign_on_progress();

-- Reset the due-reminder flag if the due date changes, so a new reminder can fire
create or replace function fn_reset_due_reminder()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.due_date is distinct from old.due_date then
    new.due_reminder_sent := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reset_due_reminder on tasks;
create trigger trg_reset_due_reminder
  before update on tasks
  for each row
  execute function fn_reset_due_reminder();

-- Recipe 2: when all subtasks for a task are completed, move the task to "done"
create or replace function fn_auto_complete_on_subtasks()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task_id uuid;
  v_project_id uuid;
  v_enabled boolean;
  v_total int;
  v_completed int;
begin
  v_task_id := coalesce(new.task_id, old.task_id);

  select t.project_id into v_project_id from tasks t where t.id = v_task_id;

  select auto_complete_on_subtasks into v_enabled
  from automation_settings
  where project_id = v_project_id;

  if v_enabled then
    select count(*), count(*) filter (where is_completed)
    into v_total, v_completed
    from task_subtasks
    where task_id = v_task_id;

    if v_total > 0 and v_total = v_completed then
      update tasks
      set status = 'done'
      where id = v_task_id
      and status is distinct from 'done';

      if found then
        insert into automation_runs (project_id, task_id, rule_type, detail)
        values (v_project_id, v_task_id, 'auto_complete_on_subtasks',
                'All ' || v_total || ' subtasks completed');
      end if;
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_auto_complete_on_subtasks on task_subtasks;
create trigger trg_auto_complete_on_subtasks
  after insert or update or delete on task_subtasks
  for each row
  execute function fn_auto_complete_on_subtasks();
