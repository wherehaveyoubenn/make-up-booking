alter table public.inbox add column read_at timestamptz, add column event_date date;
create index inbox_feed on public.inbox(recipient,id desc);
alter table public.profiles add column reminder_enabled boolean not null default true,
 add column reminder_time time not null default '20:00', add column last_reminder date;

create function public.read_alert(alert_id bigint) returns void language sql security definer set search_path='' as $$
 update public.inbox set read_at=now()
 where recipient=auth.uid() and public.my_role() is not null and read_at is null
 and (alert_id is null or id=alert_id)
$$;
create function public.set_reminder(enabled boolean, at_time time) returns void language sql security definer set search_path='' as $$
 update public.profiles set reminder_enabled=enabled, reminder_time=at_time
 where id=auth.uid() and public.my_role() is not null and at_time<'24:00' and extract(second from at_time)=0
$$;
revoke execute on function public.read_alert(bigint),public.set_reminder(boolean,time) from public,anon;
grant execute on function public.read_alert(bigint),public.set_reminder(boolean,time) to authenticated;

update public.inbox set event_date=(created_at at time zone 'Asia/Ho_Chi_Minh')::date+1
 where message like 'Lịch ngày mai%';
with matches as (
 select i.id,min(b.booking_date) as day from public.inbox i join public.bookings b
 on position(to_char(b.booking_date,'DD/MM')||' lúc '||to_char(b.start_time,'HH24') in i.message)>0
 where i.event_date is null group by i.id having count(distinct b.booking_date)=1
)
update public.inbox i set event_date=m.day from matches m where m.id=i.id;
create function public.send_alert(recipient uuid,msg text,day date) returns void language plpgsql security definer set search_path='' as $$
declare base text; secret text;
begin
 insert into public.inbox(recipient,message,event_date) values(recipient,msg,day);
 select decrypted_secret into base from vault.decrypted_secrets where name='project_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='notify_secret';
 if base is null or secret is null then return;end if;
 perform net.http_post(url:=base||'/functions/v1/notify',
 headers:=jsonb_build_object('Content-Type','application/json','x-amee-key',secret),
 body:=jsonb_build_object('recipient',recipient,'message',msg),timeout_milliseconds:=15000);
end $$;
revoke execute on function public.send_alert(uuid,text,date) from public,anon,authenticated;
create or replace function public.on_change() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; msg text;
begin
 if auth.uid() is null then return new; end if;
 if public.my_role()='artist' then
 select id into recipient from public.profiles where role='lead' and is_active;
 else
 recipient:=new.assigned_to;
 if tg_op='UPDATE' and old.assigned_to<>recipient and old.assigned_to<>auth.uid() then
 perform public.send_alert(old.assigned_to,'Đã chuyển ca '||to_char(old.booking_date,'DD/MM/YYYY')||' lúc '||to_char(old.start_time,'HH24:MI')||' cho thợ khác. Bấm để xem chi tiết.',old.booking_date);
 end if;
 end if;
 msg:=case when new.deleted_at is not null then 'Đã xóa ca' when tg_op='INSERT' or old.assigned_to<>new.assigned_to then 'Ca mới cần xác nhận'
 when new.status='cancelled' and new.cancel_kind='boom' then 'Khách boom ca'
 when new.status='cancelled' then 'Đã hủy ca'
 when new.status<>old.status and new.status='completed' then 'Đã hoàn thành ca'
 when new.status<>old.status and new.status='confirmed' then 'Đã xác nhận ca'
 when new.notes<>old.notes then 'Cập nhật ghi chú ca' else 'Cập nhật ca' end;
 if recipient<>auth.uid() then
 perform public.send_alert(recipient,msg||' '||to_char(new.booking_date,'DD/MM/YYYY')||' lúc '||to_char(new.start_time,'HH24:MI')||'. Bấm để xem chi tiết.',new.booking_date);
 end if;
 return new;
end $$;
create or replace function public.tomorrow() returns void language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=now() at time zone 'Asia/Ho_Chi_Minh';
 next_day date:=local_now::date+1;
 worker uuid;
 summary text;
begin
 for worker in select id from public.profiles where is_active and role in ('lead','artist')
  and reminder_enabled and reminder_time=date_trunc('minute',local_now)::time
  and last_reminder is distinct from local_now::date for update
 loop
  select string_agg(to_char(start_time,'HH24:MI')||' ('||quantity||' khách)',', ' order by start_time)
  into summary from public.bookings where assigned_to=worker and deleted_at is null and booking_date=next_day
  and entry_type='booking' and status in ('pending','confirmed');
  if summary is not null then
   perform public.send_alert(worker,'Lịch ngày mai '||to_char(next_day,'DD/MM/YYYY')||' · '||summary||'. Bấm để xem chi tiết.',next_day);
   update public.profiles set last_reminder=local_now::date where id=worker;
  end if;
 end loop;
end $$;
select cron.schedule('amee-evening','* * * * *','select public.tomorrow()');
