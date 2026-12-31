alter table public.bookings add column deleted_at timestamptz;
alter policy staff on public.bookings using (deleted_at is null and public.my_role() is not null);
create function public.delete_booking(bid uuid, expected_version int) returns void security definer language plpgsql set search_path='' as $$
begin
 if public.my_role() is distinct from 'lead' then raise exception 'Không có quyền'; end if;
 perform pg_advisory_xact_lock(765402);
 update public.bookings set deleted_at=now() where id=bid and version=expected_version and deleted_at is null and entry_type='booking';
 if not found then raise exception 'Lịch vừa thay đổi. Mở lại ca để kiểm tra.'; end if;
end $$;
create function public.rename_member(uid uuid,n text) returns void security definer language plpgsql set search_path='' as $$
begin
 if public.my_role() is distinct from 'lead' then raise exception 'Không có quyền'; end if;
 if length(trim(coalesce(n,''))) not between 1 and 30 then raise exception 'Kiểm tra tên'; end if;
 update public.profiles set display_name=trim(n) where id=uid and role in ('lead','artist');
 if not found then raise exception 'Không tìm thấy thành viên'; end if;
end $$;
revoke execute on function public.delete_booking(uuid,int),public.rename_member(uuid,text) from public,anon;
grant execute on function public.delete_booking(uuid,int),public.rename_member(uuid,text) to authenticated;
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime') then
 alter publication supabase_realtime add table public.inbox, public.profiles;
 end if;
end $$;
create or replace function public.reveal(bid uuid) returns text security definer language plpgsql set search_path='' as $$
declare phone text;
begin
 if public.my_role() is distinct from 'lead' then raise exception 'Không có quyền';end if;
 select extensions.pgp_sym_decrypt(phone_encrypted,(select decrypted_secret from vault.decrypted_secrets where name='contact_key')) into strict phone from public.booking_contacts where booking_id=bid and exists(select from public.bookings where id=bid and deleted_at is null);
 insert into public.contact_reads(booking_id,viewer) values(bid,auth.uid());
 return phone;
end $$;
create or replace function public.tomorrow() returns void language sql security definer set search_path='' as $$
 select public.send_alert(assigned_to,'Lịch ngày mai: '||string_agg(to_char(start_time,'HH24')||' ('||case when quantity=0 then 'chưa rõ số khách' else quantity||' khách' end||')',', ' order by start_time)||'. Bấm vào app để xem chi tiết.')
 from public.bookings where deleted_at is null and booking_date=(now() at time zone 'Asia/Ho_Chi_Minh')::date+1 and status in ('pending','confirmed') and entry_type='booking' group by assigned_to
$$;
create or replace function public.save_booking_internal(p jsonb) returns void security definer language plpgsql set search_path='' as $$
declare
 who text:=public.my_role(); b public.bookings; bid uuid:=(p->>'id')::uuid; phone text:=nullif(p->>'phone',''); oldnotes text; oldstatus text; previous public.bookings; changed_slot boolean:=false;
begin
 if who is null then raise exception 'Không có quyền';end if;
 perform pg_advisory_xact_lock(765402);
 if bid is not null then
  select * into strict b from public.bookings where deleted_at is null and id=bid and entry_type='booking' for update;
  previous:=b;oldnotes:=b.notes;oldstatus:=b.status;
 else
  b.id:=gen_random_uuid();b.created_by:=auth.uid();b.entry_type:='booking';b.full_day:=false;
 end if;
 b.customer_request:=coalesce(p->>'customer_request',b.customer_request,'');
 b.status:=coalesce(p->>'status',b.status);b.notes:=coalesce(p->>'notes',b.notes,'');
 if who='artist' then
  if bid is null or b.assigned_to<>auth.uid() or oldstatus='cancelled' or (p-'id'-'status'-'notes'-'cancel_kind')<>'{}'::jsonb
   or left(b.notes,length(oldnotes))<>oldnotes or not(b.status=oldstatus or (oldstatus='pending' and b.status='confirmed') or (oldstatus='confirmed' and b.status in ('completed','cancelled')))
  then raise exception 'Không có quyền thay đổi ca này';end if;
 else
  if p?'booking_date' then
   b.booking_date:=(p->>'booking_date')::date;b.start_time:=(p->>'start_time')::time;b.end_time:=(p->>'end_time')::time;
   b.customer_name:=p->>'customer_name';b.assigned_to:=(p->>'assigned_to')::uuid;b.quantity:=(p->>'quantity')::int;
   if b.booking_date+b.start_time <= clock_timestamp() at time zone 'Asia/Ho_Chi_Minh' then raise exception 'Chọn ngày và giờ trong tương lai';end if;
   if b.quantity<1 or not exists(select from public.profiles where id=b.assigned_to and is_active and role in ('lead','artist')) then raise exception 'Kiểm tra thợ và số khách';end if;
  end if;
  changed_slot:=bid is null or (b.assigned_to,b.booking_date,b.start_time,b.end_time) is distinct from (previous.assigned_to,previous.booking_date,previous.start_time,previous.end_time);
  if b.assigned_to<>auth.uid() then
   if bid is null or previous.assigned_to<>b.assigned_to then
    b.status:='pending';
   elsif b.status<>oldstatus and not (oldstatus in ('pending','confirmed') and b.status='cancelled') then
    raise exception 'Chỉ thợ phụ trách được xác nhận và hoàn thành ca';
   end if;
  end if;
  if phone is not null then
   if phone !~ '^[0-9]{9,15}$' then raise exception 'SĐT không hợp lệ';end if;
   b.phone_masked:='******'||right(phone,4);
  end if;
 end if;
 if p?'cancel_kind' and b.status<>'cancelled' then raise exception 'Trạng thái không hợp lệ';end if;
 if b.status='cancelled' then
  b.cancel_kind:=coalesce(p->>'cancel_kind',b.cancel_kind,'cancel');
 else
  b.cancel_kind:=null;
 end if;
 if (changed_slot or oldstatus='cancelled') and b.status<>'cancelled' and exists(select from public.bookings x where x.deleted_at is null and x.id<>b.id and x.assigned_to=b.assigned_to and x.booking_date=b.booking_date and x.status<>'cancelled' and (x.entry_type='off' or (x.start_time<b.end_time and x.end_time>b.start_time))) then raise exception 'Trùng lịch hoặc ngày nghỉ của thợ';end if;
 insert into public.bookings select b.* on conflict(id) do update set cancel_kind=b.cancel_kind,customer_request=b.customer_request,booking_date=b.booking_date,start_time=b.start_time,end_time=b.end_time,quantity=b.quantity,customer_name=b.customer_name,phone_masked=b.phone_masked,status=b.status,assigned_to=b.assigned_to,notes=b.notes;
 if phone is not null then
  insert into public.booking_contacts values(b.id,extensions.pgp_sym_encrypt(phone,(select decrypted_secret from vault.decrypted_secrets where name='contact_key'),'cipher-algo=aes256'))
  on conflict(booking_id) do update set phone_encrypted=excluded.phone_encrypted;
 end if;
end $$;
create or replace function public.on_change() returns trigger language plpgsql security definer set search_path='' as $$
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
 msg:=case when new.deleted_at is not null then 'Đã xóa ca' when tg_op='INSERT' or old.assigned_to<>new.assigned_to then 'Ca mới cần xác nhận'
 when new.status='cancelled' and new.cancel_kind='boom' then 'Khách boom ca'
 when new.status='cancelled' then 'Đã hủy ca'
 when new.status<>old.status and new.status='completed' then 'Đã hoàn thành ca'
 when new.status<>old.status and new.status='confirmed' then 'Đã xác nhận ca'
 when new.notes<>old.notes then 'Cập nhật ghi chú ca' else 'Cập nhật ca' end;
 if recipient<>auth.uid() then
 perform public.send_alert(recipient,msg||' '||to_char(new.booking_date,'DD/MM')||' lúc '||to_char(new.start_time,'HH24')||'. Mở Amee để xem chi tiết.');
 end if;
 return new;
end $$;
