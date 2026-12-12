// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { resolveEntitlements } from '../src/lib/monetization/entitlements.js';
import { getPlan } from '../src/lib/monetization/planCatalog.js';
const user='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
describe('Pass grant and canonical entitlement integration',()=>{
  it('runs the release SQL with PostgreSQL semantics and checks activation, replay, stacking, expiry and privileges',async()=>{
    const db=new PGlite();
    try{
      await db.exec(`
        create schema auth;
        create role anon; create role authenticated; create role service_role;
        create table auth.users(id uuid primary key);
        create function auth.uid() returns uuid language sql as $$select null::uuid$$;
        create table public.payment_orders(razorpay_order_id text primary key);
        create table public.plans(id text primary key,kind text,pass_days integer);
        create table public.subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id),plan_id text references public.plans(id),status text,current_period_start timestamptz,current_period_end timestamptz);
        create table public.entitlement_events(user_id uuid references auth.users(id),subscription_id uuid references public.subscriptions(id),event text,source text check(source in ('checkout','webhook','admin')),external_id text,unique(external_id,event));
      `);
      await db.exec(await readFile(new URL('../supabase/migrations/202610310001_hybrid_monetization_foundation.sql',import.meta.url),'utf8'));
      await db.exec(await readFile(new URL('../supabase/migrations/20261212110532_access_pass_entitlement.sql',import.meta.url),'utf8'));
      await db.query('insert into auth.users values($1),($2)',[user,other]);
      await db.exec("insert into public.plans values('pro_pass_90d','pass',90)");
      const grant=async (id,who=user,source='checkout')=>(await db.query('select public.grant_pass($1,$2,$3,$4) as granted',[who,'pro_pass_90d',id,source])).rows[0].granted;
      expect(await grant('payment_1')).toBe(true);
      expect(await grant('payment_1',user,'webhook')).toBe(false);
      await expect(grant('payment_1',other)).rejects.toThrow('identity mismatch');
      const read=async()=>(await db.query('select plan_code,status,current_period_end from public.user_subscriptions where user_id=$1 order by current_period_end desc',[user])).rows;
      const first=(await read())[0];
      expect(first.plan_code).toBe('pro_pass_90d');
      expect(resolveEntitlements(first).isPaid).toBe(true);
      expect(resolveEntitlements(first).features.business_workflows).toBe(false);
      expect(getPlan('pro_pass_90d')).toBeNull();
      expect(await grant('payment_2')).toBe(true);
      const rows=await read();
      expect(rows).toHaveLength(2);
      expect(new Date(rows[0].current_period_end)-new Date(first.current_period_end)).toBe(90*86400000);
      expect(resolveEntitlements(rows[0],new Date(rows[0].current_period_end)).isPaid).toBe(false);
      await expect(grant('payment_3',user,'invalid_source')).rejects.toThrow();
      expect(await read()).toHaveLength(2);
      const counts=(await db.query('select (select count(*)::int from public.subscriptions) as legacy,(select count(*)::int from public.user_subscriptions) as current,(select count(*)::int from public.entitlement_events) as audit')).rows[0];
      expect(counts).toEqual({legacy:2,current:2,audit:2});
      const privileges=(await db.query("select has_function_privilege('anon','public.grant_pass(uuid,text,text,text)','execute') as anon,has_function_privilege('authenticated','public.grant_pass(uuid,text,text,text)','execute') as authenticated,has_function_privilege('service_role','public.grant_pass(uuid,text,text,text)','execute') as service")).rows[0];
      expect(privileges).toEqual({anon:false,authenticated:false,service:true});
    }finally{await db.close();}
  },30000);
});
