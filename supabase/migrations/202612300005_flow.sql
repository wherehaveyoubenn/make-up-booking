alter table public.bookings add column cancel_kind text check(cancel_kind in ('cancel','boom') and status='cancelled' or cancel_kind is null);
create or replace function public.save_booking_internal(p jsonb) returns void security definer language plpgsql set search_path='' as $$
declare
 who text:=public.my_role(); b public.bookings; bid uuid:=(p->>'id')::uuid; phone text:=nullif(p->>'phone',''); oldnotes text; oldstatus text; previous public.bookings; changed_slot boolean:=false;
begin
 if who is null then raise exception 'Không có quyền';end if;
 perform pg_advisory_xact_lock(765402);
 if bid is not null then
  select * into strict b from public.bookings where id=bid and entry_type='booking' for update;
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
 if (changed_slot or oldstatus='cancelled') and b.status<>'cancelled' and exists(select from public.bookings x where x.id<>b.id and x.assigned_to=b.assigned_to and x.booking_date=b.booking_date and x.status<>'cancelled' and (x.entry_type='off' or (x.start_time<b.end_time and x.end_time>b.start_time))) then raise exception 'Trùng lịch hoặc ngày nghỉ của thợ';end if;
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
 msg:=case when tg_op='INSERT' or old.assigned_to<>new.assigned_to then 'Ca mới cần xác nhận'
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
