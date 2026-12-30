alter table public.profiles add column dot_color text check (dot_color ~ '^#[0-9a-fA-F]{6}$');
create function public.set_dot_color(hex text) returns void language sql security definer set search_path='' as $$
 update public.profiles set dot_color=hex where id=auth.uid() and public.my_role() is not null
$$;
revoke execute on function public.set_dot_color(text) from public,anon;
grant execute on function public.set_dot_color(text) to authenticated;
create or replace function public.monthly(m date,worker uuid default null) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'total',count(*) filter(where status='completed'),
 'guests',coalesce(sum(quantity) filter(where status='completed'),0),
 'cancelled',count(*) filter(where status='cancelled'))
 from public.bookings where booking_date>=m and booking_date<m+interval '1 month'
 and entry_type='booking' and (worker is null or assigned_to=worker)
$$;
