import {webkit} from 'playwright'
import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['pilot.mjs','--check'])
const db=new PGlite({extensions:{pgcrypto}})
const browser=await webkit.launch()
const one='00000000-0000-4000-8000-000000000001',two=one.slice(0,-1)+'2'
try{
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;grant usage on schema auth to authenticated;create schema vault;create schema extensions;
create table auth.users(id uuid primary key);insert into auth.users values('${one}'),('${two}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create table vault.decrypted_secrets(decrypted_secret text,name text);
create function vault.create_secret(text,text) returns void language sql as $$ insert into vault.decrypted_secrets values($1,$2) $$;
create schema net;create table net.sent(body jsonb);create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int) returns void language sql as $$insert into net.sent values(body)$$;`)
await db.exec(fs.readFileSync('local/dry-run/install-private.sql','utf8').replace(/^(create extension if not exists pg_(net|cron)|alter publication|select cron.schedule).*$/gm,''))
const phone=async (id,width)=>{
 const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height:780},serviceWorkers:'block'})
 const p=await ctx.newPage()
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>console.log(e.message))
 p.on('dialog',async d=>{console.log(d.message());await d.dismiss()})
 await p.clock.setFixedTime(new Date('2097-03-04T00:05:00+07:00'))
 await ctx.routeWebSocket('**/*',()=>{})
 await ctx.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname
  if(url.host==='amee.test'){
   if(!['/','/app.js','/style.css'].includes(path))return route.abort()
   return route.fulfill({path:'local/dry-run/web'+(path==='/'?'/index.html':path)})
  }
  const reply=json=>route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,GET,OPTIONS'}})
  if(req.method()==='OPTIONS')return reply({})
  if(path==='/auth/v1/token')return reply({access_token:'local-session-'+id,token_type:'bearer',expires_in:3600,refresh_token:'demo',user:{id,email:'demo@example.org'}})
  assert.equal(req.headers().authorization,'Bearer local-session-'+id)
  const result=await db.transaction(async tx=>{
   await tx.exec("set local role authenticated;set local test.uid='"+id+"'")
   const query=async (s,args=[])=>(await tx.query(s,args)).rows
   const table=path.split('/').pop()
   if(table==='bookings')return query('select b.*, b.booking_date::text as booking_date from bookings b');if(['profiles','inbox','bug_reports'].includes(table))return query('select * from '+table)
   const body=req.postDataJSON()
   if(table==='rename_member'){await query('select rename_member($1,$2)',[body.uid,body.n]);return {}}
   if(table==='delete_booking'){await query('select delete_booking($1,$2)',[body.bid,body.expected_version]);return {}}
   if(table==='history_snapshot')return (await query('select history_snapshot() as h'))[0].h
   if(table==='monthly')return (await query('select monthly($1,$2) as x',[body.m,body.worker]))[0].x
   if(table==='save_booking'){await query('select save_booking($1)',[JSON.stringify(body.p)]);return {}}
   throw Error(path)
  })
  return reply(result)
 })
 await p.goto('https://amee.test/')
 await p.fill('[name=email]','demo@example.org');await p.fill('[name=password]','local-demo-password')
 await p.tap('form button');await p.waitForSelector('.grid')
 return p
}
const lead=await phone(one,375),artist=await phone(two,430)
const tap=(p,a)=>p.tap('[data-a="'+a+'"]')
let reads=0
lead.on('request',req=>{if(req.url().includes('/rest/v1/'))reads++})
await tap(lead,'date:2097-03-05');await tap(lead,'date:2097-03-04')
await tap(lead,'filter:'+two);await tap(lead,'filter:'+one)
assert.equal(reads,0)
await tap(lead,'new')
await lead.selectOption('[name=assigned_to]',two)
await lead.fill('[name=phone]','0900123456');await lead.fill('[name=customer_name]','Test')
await lead.tap('dialog form button');await lead.waitForSelector('.card',{timeout:2000}).catch(async e=>{console.log((await lead.innerText('body')).slice(-500),await lead.locator(':invalid').evaluateAll(es=>es.map(e=>[e.name,e.value,e.validationMessage])));throw e})
await tap(artist,'page:2');await artist.getByText(/Ca mới/).waitFor()
await tap(artist,'page:0');await artist.tap('.card')
assert.match(await artist.innerText('dialog'),/\*{6}3456/)
assert.doesNotMatch(await artist.innerText('dialog'),/0900123456/)
assert.equal(await artist.getByText('Hủy / Boom',{exact:true}).count(),0)
await artist.getByText('Xác nhận',{exact:true}).tap()
await artist.locator('.card .confirmed').waitFor()
await tap(lead,'page:2');await lead.getByText(/Đã xác nhận ca/).waitFor()
assert.deepEqual((await db.query("select body->>'recipient' as id from net.sent")).rows.map(x=>x.id),[two,one])
await artist.tap('.card')
await artist.getByText('Hủy / Boom',{exact:true}).tap()
await artist.getByText('Khách boom',{exact:true}).tap()
await artist.locator('.card .cancelled').waitFor()
await tap(lead,'page:2');await lead.getByText(/Khách boom/).waitFor()
reads=0
await tap(lead,'page:1')
await lead.locator('.history').waitFor()
assert.equal(reads,1)
assert.deepEqual(await lead.locator('.historyFilters select').evaluateAll(xs=>xs.map(x=>x.value)),['0','',''])
await lead.selectOption('#historyWorker',two)
await lead.selectOption('#historyDate','today')
assert.equal(await lead.locator('.log').count(),1)
await lead.selectOption('#historyDate','custom')
await lead.fill('#historyFrom','2097-03-04')
await lead.fill('#historyTo','2097-03-04')
await lead.selectOption('#historyStatus','3')
assert.equal(await lead.locator('.log').count(),1)
await lead.selectOption('#historyStatus','4')
assert.equal(await lead.locator('.log').count(),0)
assert.equal(reads,1)
console.log('History: one request, zero when filtering')
await tap(lead,'page:3')
await tap(lead,'rename:'+two)
await lead.fill('[name=display_name]','An')
await lead.tap('#rename button')
await lead.getByText('An · Thợ',{exact:true}).waitFor()
await tap(lead,'page:0')
await lead.tap('.card')
lead.removeAllListeners('dialog')
lead.once('dialog',d=>d.accept())
await lead.getByText('Xóa ca',{exact:true}).tap()
await lead.locator('.card').waitFor({state:'detached'})
console.log('Two isolated WebKit sessions with local mock Auth/REST and PostgreSQL OK')
}finally{await browser.close();await db.close()}
