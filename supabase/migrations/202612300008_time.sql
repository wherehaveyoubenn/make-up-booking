create or replace function public.on_change() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; msg text;
begin
 if auth.uid() is null then return new; end if;
 if public.my_role()='artist' then
 select id into recipient from public.profiles where role='lead' and is_active;
 else
 recipient:=new.assigned_to;
 if tg_op='UPDATE' and old.assigned_to<>recipient and old.assigned_to<>auth.uid() then
 perform public.send_alert(old.assigned_to,'Đã chuyển ca '||to_char(old.start_time,'FMHH24:MI')||' '||to_char(old.booking_date,'DD/MM/YYYY')||' cho thợ khác. Bấm để xem chi tiết.',old.booking_date);
 end if;
 end if;
 msg:=case when new.deleted_at is not null then 'Đã xóa ca' when tg_op='INSERT' or old.assigned_to<>new.assigned_to then 'Ca mới cần xác nhận'
 when new.status='cancelled' and new.cancel_kind='boom' then 'Khách boom ca'
 when new.status='cancelled' then 'Đã hủy ca'
 when new.status<>old.status and new.status='completed' then 'Đã hoàn thành ca'
 when new.status<>old.status and new.status='confirmed' then 'Đã xác nhận ca'
 when new.notes<>old.notes then 'Cập nhật ghi chú ca' else 'Cập nhật ca' end;
 if recipient<>auth.uid() then
 perform public.send_alert(recipient,msg||' '||to_char(new.start_time,'FMHH24:MI')||' '||to_char(new.booking_date,'DD/MM/YYYY')||'. Bấm để xem chi tiết.',new.booking_date);
 end if;
 return new;
end $$;
-- Recover minutes only when the day and hour identify a single start time.
with matched as (
 select i.id,min(b.start_time) as slot,i.event_date
 from public.inbox i join public.bookings b on b.booking_date=i.event_date
 where i.message like '% '||to_char(i.event_date,'DD/MM')||' lúc '||to_char(b.start_time,'HH24')||'.%'
 and b.entry_type='booking'
 group by i.id,i.event_date having count(distinct b.start_time)=1
)
update public.inbox i set message=replace(i.message,
 to_char(m.event_date,'DD/MM')||' lúc '||to_char(m.slot,'HH24')||'.',
 to_char(m.slot,'FMHH24:MI')||' '||to_char(m.event_date,'DD/MM')||'.')
from matched m where i.id=m.id;
