import {parse} from 'csv-parse/sync'
import fs from 'node:fs'
const rows=parse(fs.readFileSync(process.argv[2]),{bom:true,columns:true,skip_empty_lines:true}).map(r=>{
 if(r.artist!='Thợ 2'||r.phone_masked||/\d{8,}/.test(r.internal_note+r.customer_request+r.deposit_note))throw Error('Kiểm tra dòng '+r.id)
 return {source_id:Number(r.id),booking_date:r.booking_date,start_time:r.start_time||null,end_time:r.end_time||null,quantity:+r.quantity,status:['off','break','scheduled'].includes(r.status)?'pending':r.status,entry_type:r.entry_type,full_day:r.is_full_day_flag==='True',customer_request:r.customer_request,notes:[r.deposit_note,r.internal_note].filter(Boolean).join('\n')}
})
fs.writeFileSync('local/history.json',JSON.stringify(rows))
fs.writeFileSync('local/import.sql',`do $$ declare a uuid; l uuid; begin
select id into strict a from profiles where role='artist' and is_active;
select id into strict l from profiles where role='lead' and is_active;
insert into bookings(source_id,assigned_to,created_by,booking_date,start_time,end_time,quantity,status,entry_type,full_day,customer_request,notes)
select source_id,a,l,booking_date,start_time,end_time,quantity,status,entry_type,full_day,customer_request,notes from jsonb_to_recordset('${JSON.stringify(rows).replaceAll("'","''")}'::jsonb) as t(source_id int,booking_date date,start_time time,end_time time,quantity int,status text,entry_type text,full_day boolean,customer_request text,notes text) on conflict(source_id) do nothing;
end $$;`)
