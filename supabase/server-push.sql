begin;
create or replace function public.amee_push_config(proof text, candidate jsonb default null)
returns jsonb security definer language plpgsql set search_path='' as $$
declare cfg jsonb;
begin
 if nullif(proof,'') is null or not exists(select from vault.decrypted_secrets where name='notify_secret' and decrypted_secret=proof) then
  raise exception 'Forbidden';
 end if;
 perform pg_advisory_xact_lock(765404);
 select decrypted_secret::jsonb into cfg from vault.decrypted_secrets where name='amee_vapid';
 if cfg is null and candidate is not null then
  if coalesce(candidate->>'publicKey','') !~ '^B[A-Za-z0-9_-]{86}$' or coalesce(candidate->>'privateKey','') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'Invalid keys';end if;
  perform vault.create_secret(candidate::text,'amee_vapid');
  cfg:=candidate;
 end if;
 return cfg;
end $$;
revoke all on function public.amee_push_config(text,jsonb) from public,anon,authenticated;
grant execute on function public.amee_push_config(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
