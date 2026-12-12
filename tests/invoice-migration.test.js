// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {it,expect} from 'vitest';
it('rehearses invoice rollout, isolation, quota, replay and transaction rollback',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create schema auth; create role authenticated; create role anon; create role service_role bypassrls;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
      create table public.user_subscriptions(user_id uuid,plan_code text,status text,current_period_end timestamptz);
      grant select on public.user_subscriptions to service_role;
      insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      begin;`);
    await db.exec(await readFile(new URL('../supabase/migrations/20261115055747_invoice_snapshots_and_allowance.sql',import.meta.url),'utf8'));
    await db.exec('set role service_role');
    const issue=(i,fp='same')=>db.query("select id from public.finalize_invoice('00000000-0000-4000-8000-000000000001',$1,$2,$3,'JVBERg==')",
      ['00000000-0000-4000-8000-00000000000'+i,fp,JSON.stringify({type:'b2c',seller:{gstin:'TEST'},meta:{invoiceDate:'2026-12-12',invoiceNumber:'A'+i}})]);
    expect((await issue(1)).rows).toEqual((await issue(1)).rows);
    await db.exec('savepoint replay');
    await expect(issue(1,'changed')).rejects.toThrow(/Idempotency conflict/);
    await db.exec('rollback to replay');
    for(let i=2;i<=5;i++)await issue(i);
    await db.exec('savepoint quota');
    await expect(issue(6)).rejects.toThrow(/invoice_allowance_exhausted/);
    await db.exec("rollback to quota;set role authenticated;set app.uid='00000000-0000-4000-8000-000000000001'");
    const count=async()=> (await db.query('select count(*)::int n from invoice_snapshots')).rows[0].n;
    expect(await count()).toBe(5);
    expect((await db.query('select count(*)::int n from invoice_audit')).rows[0].n).toBe(5);
    await db.exec("set app.uid='00000000-0000-4000-8000-000000000002'");
    expect(await count()).toBe(0);
    await expect(issue(7)).rejects.toThrow(/permission denied/);
    await db.exec('rollback');
    expect((await db.query("select to_regclass('public.invoice_snapshots') t")).rows[0].t).toBeNull();
  } finally {await db.close();}
},30000);
