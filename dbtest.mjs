import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite({extensions:{pgcrypto}})
const l='00000000-0000-4000-8000-000000000001',a=l.slice(0,-1)+'2'
const run=s=>db.exec(s),query=async s=>(await db.query(s)).rows
try{
await run(`create role anon;create role authenticated;create role service_role;create schema auth;grant usage on schema auth to authenticated;create schema vault;create schema extensions;
create table auth.users(id uuid primary key);insert into auth.users values('${l}'),('${a}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create view vault.decrypted_secrets as select 'contact_key' as name,'dummy-only' as decrypted_secret;`)
await run(fs.readFileSync('supabase/migrations/202612300001_core.sql','utf8'))
await run(`insert into profiles values('${l}','Thợ 1','lead',true),('${a}','Thợ 2','artist',true)`)
await run(fs.readFileSync('supabase/migrations/202612300003_calendar.sql','utf8'))
await run(fs.readFileSync('supabase/migrations/202612300004_pilot.sql','utf8'))
const sql=fs.readFileSync('local/import.sql','utf8')
await run(sql);await run(sql)
assert.equal((await query('select * from bookings')).length,131)
fs.writeFileSync('local/amee-postgres.tar',new Uint8Array(await (await db.dumpDataDir()).arrayBuffer()))
await run("create schema net; create table net.sent(body jsonb);create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int) returns void language sql as $$insert into net.sent values(body)$$;create or replace view vault.decrypted_secrets as select x as name,'dummy-only' as decrypted_secret from unnest(array['contact_key','project_url','notify_secret']) x;")
const alerts=fs.readFileSync('supabase/migrations/202612300002_alerts.sql','utf8')
await run(alerts.slice(alerts.indexOf('create table'),alerts.indexOf('select cron.schedule')))
await run(fs.readFileSync('supabase/migrations/202612300005_flow.sql','utf8'))
await run(fs.readFileSync('supabase/migrations/202612300006_manage.sql','utf8'))
await run(fs.readFileSync("supabase/migrations/202612300007_inbox.sql","utf8").split("select cron.schedule")[0])
await run(fs.readFileSync('supabase/migrations/202612300008_time.sql','utf8'))
await run(fs.readFileSync('supabase/migrations/202612300009_delivery.sql','utf8'))
assert.equal((await query("select to_char(time '06:00','FMHH24:MI') as t"))[0].t,'6:00')
await run(`set role anon`);await assert.rejects(query('select * from bookings'))
await run(`set role authenticated;set test.uid='${l}'`)
await run("select set_dot_color('#be4821')");assert.equal((await query("select dot_color from profiles where role='lead'"))[0].dot_color,"#be4821");await assert.rejects(run("select set_dot_color('wrong')"));assert.deepEqual((await query("select monthly('2026-12-01') as stats"))[0].stats,{total:46,guests:48,cancelled:2})
console.log(await query("select monthly('2026-11-01') as nov,monthly('2026-12-01') as dec"))
const create=`select save_booking('{"booking_date":"2097-03-04","assigned_to":"${a}","start_time":"08:00","end_time":"10:00","customer_request":"Da khô","quantity":1,"phone":"0900123456","status":"pending"}')`
await assert.rejects(run(create.replace('2097-03-04','2000-01-01')),/tương lai/);await run(create.replace('pending','completed'));assert.equal((await query('select status from bookings where source_id is null'))[0].status,'pending');await assert.rejects(run(create))
const [{id,phone_masked}]=await query('select * from bookings where source_id is null')
assert.equal(phone_masked,'******3456')
assert.equal((await query(`select reveal('${id}')`))[0].reveal,'0900123456')
await run(`set test.uid='${a}'`)
assert.match((await query("select message from inbox"))[0].message,/8:00 04\/03\/2097/)
await run("select read_alert(null);select set_reminder(false,'19:15')")
assert.equal((await query('select * from inbox where read_at is null')).length,0)
assert.equal((await query("select reminder_enabled from profiles where id=auth.uid()"))[0].reminder_enabled,false)
await assert.rejects(run(`select reveal('${id}')`))
await assert.rejects(run('select * from booking_contacts'))
await assert.rejects(run(`select save_booking('{"id":"${id}","status":"cancelled","version":1}')`))
await assert.rejects(run(`select save_booking('{"id":"${id}","status":"completed","version":1}')`))
await run(`select save_booking('{"id":"${id}","status":"confirmed","version":1}');select save_booking('{"id":"${id}","status":"completed","version":2,"notes":"abc"}')`)
await assert.rejects(run(`select save_booking('{"id":"${id}","version":1,"notes":"stale"}')`),/Lịch vừa thay đổi/)
await run("select register_device('https://web.push.apple.com/test','{\"auth\":\"demo\",\"p256dh\":\"demo\"}');select test_push()")
await assert.rejects(run('select test_push()'),/một phút/)
await run("insert into bug_reports(body) values('test')");assert.equal((await query('select * from inbox')).length,2);assert.equal((await query('select customer_request from bookings where source_id is null'))[0].customer_request,'Da khô');await run('reset role;select tomorrow()')
assert.deepEqual((await query("select body->>'recipient' as id from net.sent limit 3")).map(x=>x.id),[a,l,l])
await run("set role authenticated;set test.uid='"+a+"'")
await assert.rejects(run("select delete_booking('"+id+"',3)"))
await assert.rejects(run("select rename_member('"+l+"','Test')"))
await run("set test.uid='"+l+"';select rename_member('"+a+"','Test')")
await assert.rejects(run("select delete_booking('"+id+"',2)"))
await run("select delete_booking('"+id+"',3)")
assert.equal((await query("select * from bookings")).length,131)
await assert.rejects(run("select reveal('"+id+"')"))
await run(create)
await run("set test.uid='"+l+"'")
const appointment=(await query("select * from bookings where source_id is null and deleted_at is null"))[0]
const slot={id:appointment.id,assigned_to:a,booking_date:'2097-05-03',start_time:'13:00',end_time:'15:00',quantity:1}
const updateSlot=async(uid,fields)=>{
 await run("set test.uid='"+uid+"'")
 const row=(await query("select * from bookings where id='"+slot.id+"'"))[0]
 await db.query('select save_booking($1)',[JSON.stringify({id:slot.id,version:row.version,...fields})])
 return (await query("select status from bookings where id='"+slot.id+"'"))[0].status
}
for(const change of [{},{start_time:'13:30'},{end_time:'16:00'},{booking_date:'2097-05-04'}]){
 assert.equal(await updateSlot(a,{status:'confirmed'}),'confirmed')
 assert.equal(await updateSlot(l,{...slot,notes:'ghi chú',customer_request:'tone'}),change.start_time||change.end_time||change.booking_date?'confirmed':'pending')
 if(!Object.keys(change).length)continue
 Object.assign(slot,change)
 assert.equal(await updateSlot(l,slot),'pending')
}
assert.equal(await updateSlot(a,{status:'confirmed'}),'confirmed')
assert.equal(await updateSlot(l,{...slot,assigned_to:l}),'pending')
const snapshot=(await query('select history_snapshot() as data'))[0].data
assert.equal(snapshot.entries.length,122)
assert.equal(snapshot.members.length,2)
assert.ok(snapshot.entries.every(b=>!b.deleted_at&&!b.phone_encrypted))

await run("set role authenticated;set test.uid='"+l+"';select toggle_artist('"+a+"');set test.uid='"+a+"'")
assert.equal((await query("select * from bookings")).length,0)
await run("reset role;update profiles set is_active=true,reminder_enabled=true,reminder_time=date_trunc('minute',now() at time zone 'Asia/Ho_Chi_Minh')::time where role='artist'")
await run("update bookings set assigned_to=(select id from profiles where role='artist'),booking_date=(now() at time zone 'Asia/Ho_Chi_Minh')::date+1 where source_id is null and deleted_at is null;select tomorrow();select tomorrow()")
assert.equal((await query("select * from inbox where message like 'Lịch ngày mai%'")).length,1)
console.log('DB OK')
}catch(e){console.error(e.message,e.where,e.detail);process.exitCode=1}finally{await db.close()}
