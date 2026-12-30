create extension if not exists pg_net;
create extension if not exists pg_cron;
alter publication supabase_realtime add table public.bookings;
create table public.inbox(id bigint generated always as identity primary key,recipient uuid not null references profiles,message text not null,created_at timestamptz default now());
create table public.bug_reports(id uuid primary key default gen_random_uuid(),author uuid not null default auth.uid() references profiles,body text not null check(length(body) between 1 and 1500),created_at timestamptz default now());
alter table public.inbox enable row level security;
alter table public.bug_reports enable row level security;
revoke all on inbox,bug_reports from public,anon,authenticated;
grant select on inbox,bug_reports to authenticated;
grant insert(body) on bug_reports to authenticated;
create policy personal on inbox for select to authenticated using (recipient=auth.uid() and public.my_role() is not null);
create policy report on bug_reports for insert to authenticated with check(author=auth.uid() and public.my_role() is not null);
create policy reports on bug_reports for select to authenticated using(public.my_role()='lead');
create function public.rename_me(n text) returns void language sql security definer set search_path='' as $$
 update public.profiles set display_name=trim(n) where id=auth.uid() and public.my_role() is not null
$$;
revoke execute on function public.rename_me(text) from public,anon;
grant execute on function public.rename_me(text) to authenticated;
create function public.send_alert(recipient uuid,msg text) returns void language plpgsql security definer set search_path='' as $$
declare base text; secret text;
begin
 insert into public.inbox(recipient,message) values(recipient,msg);
 select decrypted_secret into base from vault.decrypted_secrets where name='project_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='notify_secret';
 if base is null or secret is null then return;end if;
 perform net.http_post(url:=base||'/functions/v1/notify',
 headers:=jsonb_build_object('Content-Type','application/json','x-amee-key',secret),
 body:=jsonb_build_object('recipient',recipient,'message',msg),timeout_milliseconds:=15000);
end $$;
create function public.on_change() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; msg text;
begin
 if auth.uid() is null then return new; end if;
 if public.my_role()='artist' then
 select id into recipient from public.profiles where role='lead' and is_active;
 else
 recipient:=new.assigned_to;
 if tg_op='UPDATE' and old.assigned_to<>recipient and old.assigned_to<>auth.uid() then
 perform public.send_alert(old.assigned_to,'Đã chuyển ca '||to_char(old.booking_date,'DD/MM')||' lúc '||to_char(old.start_time,'HH24')||' cho thợ khác.');
 end if;
 end if;
 msg:=case when tg_op='INSERT' then 'Ca mới' when new.status='cancelled' then 'Đã hủy ca'
 when new.status<>old.status and new.status='completed' then 'Đã hoàn thành ca'
 when new.status<>old.status and new.status='confirmed' then 'Đã nhận ca'
 when new.notes<>old.notes then 'Cập nhật ghi chú ca' else 'Cập nhật ca' end;
 if recipient<>auth.uid() then
 perform public.send_alert(recipient,msg||' '||to_char(new.booking_date,'DD/MM')||' lúc '||to_char(new.start_time,'HH24')||'. Mở Amee để xem chi tiết.');
 end if;
 return new;
end $$;
create trigger booking_alert after insert or update on public.bookings for each row execute function public.on_change();
create function public.tomorrow() returns void language sql security definer set search_path='' as $$
 select public.send_alert(assigned_to,'Lịch ngày mai: '||string_agg(to_char(start_time,'HH24')||' ('||case when quantity=0 then 'chưa rõ số khách' else quantity||' khách' end||')',', ' order by start_time)||'. Bấm vào app để xem chi tiết.')
 from public.bookings where booking_date=(now() at time zone 'Asia/Ho_Chi_Minh')::date+1 and status in ('pending','confirmed') and entry_type='booking' group by assigned_to
$$;
revoke execute on function public.send_alert(uuid,text),public.tomorrow(),public.on_change() from public,anon,authenticated;
select cron.schedule('amee-evening','0 13 * * *','select public.tomorrow()');
