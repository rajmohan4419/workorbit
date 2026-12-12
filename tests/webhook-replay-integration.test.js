// @vitest-environment node
import { Buffer } from 'node:buffer';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { describe, it, expect } from 'vitest';
import { handleRazorpayWebhook } from '../api/webhooks/razorpay.js';

describe('Signed payment replay with real PDF grant SQL',()=>{
  it('records one payment and one credit topup despite duplicate signed delivery',async()=>{
    const db=new PGlite();
    try {
      await db.exec(`
        create schema auth;
        create role anon; create role authenticated; create role service_role;
        create table auth.users(id uuid primary key);
        create function auth.uid() returns uuid language sql as $$select null::uuid$$;
        create table public.payment_orders(razorpay_order_id text primary key,product_id text not null,user_id uuid,plan_id text,purchase_type text,amount_paise integer,currency text,status text,payment_id text,paid_at timestamptz);
        create table public.payments(razorpay_payment_id text primary key,razorpay_order_id text references public.payment_orders(razorpay_order_id),amount_paise integer,currency text,status text,source text);
      `);
      await db.exec(await readFile(new URL('../supabase/migrations/20261114124937_pdf_download_credits.sql',import.meta.url),'utf8'));
      const user='11111111-1111-4111-8111-111111111111';
      const order='order_replay_test', payment='pay_replay_test';
      await db.query('insert into auth.users(id) values($1)',[user]);
      await db.query("insert into payment_orders(razorpay_order_id,product_id,user_id,amount_paise,currency,status,purchase_type) values($1,'pdf-download-topup',$2,10000,'INR','created','pdf_topup')",[order,user]);
      const admin={
        from(table){
          if(table==='payments')return {async insert(row){
            try{await db.query('insert into payments values($1,$2,$3,$4,$5,$6)',[row.razorpay_payment_id,row.razorpay_order_id,row.amount_paise,row.currency,row.status,row.source]);return {error:null};}
            catch(error){return {error};}
          }};
          if(table!=='payment_orders')throw Error('Unexpected table');
          return {
            select(){return {eq(_column,id){return {async maybeSingle(){const {rows}=await db.query('select * from payment_orders where razorpay_order_id=$1',[id]);return {data:rows[0]||null,error:null};}};}};},
            update(row){return {eq(_column,id){return {neq(_status,prior){return {async select(){const {rows}=await db.query('update payment_orders set status=$1,payment_id=$2,paid_at=$3 where razorpay_order_id=$4 and status<>$5 returning razorpay_order_id',[row.status,row.payment_id,row.paid_at,id,prior]);return {data:rows,error:null};}};}};}};}
          };
        },
        async rpc(name,args){
          if(name!=='grant_pdf_topup')throw Error('Unexpected RPC');
          try{await db.query('select public.grant_pdf_topup($1,$2)',[args.p_order_id,args.p_payment_id]);return {error:null};}catch(error){return {error};}
        }
      };
      const secret='synthetic-replay-test-only';
      const body=Buffer.from(JSON.stringify({event:'payment.captured',payload:{payment:{entity:{id:payment,order_id:order,status:'captured',amount:10000,currency:'INR'}}}}));
      const signature=createHmac('sha256',secret).update(body).digest('hex');
      async function deliver(sig){
        let status,output;
        await handleRazorpayWebhook({method:'POST',headers:{'x-razorpay-signature':sig},async *[Symbol.asyncIterator](){yield body;}},{writeHead(code){status=code;},end(value){output=JSON.parse(value);}},{adminFactory:()=>admin,env:{RAZORPAY_WEBHOOK_SECRET:secret,SUBSCRIPTION_CHECKOUT_DISABLED:'true'}});
        return {status,output};
      }
      expect((await deliver('invalid')).status).toBe(400);
      expect((await db.query('select * from payments')).rows).toHaveLength(0);
      expect(await deliver(signature)).toEqual({status:200,output:{received:true,accepted:true}});
      const first=(await db.query('select paid_at from payment_orders')).rows[0].paid_at;
      expect(await deliver(signature)).toEqual({status:200,output:{received:true,accepted:true}});
      expect((await db.query('select * from payments')).rows).toHaveLength(1);
      expect((await db.query('select * from pdf_credit_topups')).rows).toHaveLength(1);
      const {rows}=await db.query('select purchased::int,used::int from pdf_credit_accounts');
      expect(rows).toEqual([{purchased:400,used:0}]);
      expect((await db.query('select status,paid_at from payment_orders')).rows).toEqual([{status:'paid',paid_at:first}]);
    }finally{await db.close();}
  },30000);
});
