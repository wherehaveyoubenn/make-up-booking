-- Changing a booking requires the version displayed when the form was opened.
alter table public.bookings add column version int not null default 1;
create function public.bump_version() returns trigger language plpgsql set search_path='' as $$
begin new.version:=case when tg_op='INSERT' then 1 else old.version+1 end; return new; end $$;
create trigger version_before_write before insert or update on public.bookings for each row execute function public.bump_version();
alter function public.save_booking(jsonb) rename to save_booking_internal;
revoke execute on function public.save_booking_internal(jsonb) from public,anon,authenticated;
create function public.save_booking(p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare current_version int;
begin
 if public.my_role() is null then raise exception 'Không có quyền';end if;
 perform pg_advisory_xact_lock(765402);
 if p->>'id' is not null then
  select version into strict current_version from public.bookings where id=(p->>'id')::uuid for update;
  if current_version is distinct from (p->>'version')::int then
   raise exception 'Lịch vừa thay đổi trên máy khác. Hãy mở lại ca để xem bản mới.';
  end if;
 end if;
 perform public.save_booking_internal(p-'version');
end $$;
create function public.test_push() returns void language plpgsql security definer set search_path='' as $$
begin
 if public.my_role() is null or not exists(select from public.push_subscriptions where user_id=auth.uid()) then
  raise exception 'Hãy bật thông báo trước';
 end if;
 if (select count(*) from vault.decrypted_secrets where name in ('project_url','notify_secret'))<>2 then
  raise exception 'Chưa cấu hình máy chủ thông báo';
 end if;
 perform pg_advisory_xact_lock(765403);
 if exists(select from public.inbox where recipient=auth.uid() and message like 'Tin thử%' and created_at>now()-interval '1 minute') then
  raise exception 'Vui lòng chờ một phút trước khi thử lại';
 end if;
 perform public.send_alert(auth.uid(),'Tin thử từ Amee Bookings. Thiết bị đã nhận được thông báo.');
end $$;
revoke execute on function public.save_booking(jsonb),public.test_push(),public.bump_version() from public,anon;
grant execute on function public.save_booking(jsonb),public.test_push() to authenticated;
