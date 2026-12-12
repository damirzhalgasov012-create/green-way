-- Green Way: connecting the 3D machine (GW-MACHINE-001) to the same database.
-- Run AFTER schema.sql. The machine signs in as an administrator account (password typed on the
-- machine screen, never stored in code) and creates transactions only through this function.

alter table public.transactions
  add column if not exists item text check (item is null or char_length(item) <= 60),
  add column if not exists machine_id text check (machine_id is null or machine_id ~ '^GW-MACHINE-[A-Z0-9-]{1,20}$');

-- Weight arrives in grams from the machine scale; the server rounds it and computes the points itself.
create or replace function public.create_machine_tx(p_cat text, p_grams numeric, p_item text, p_machine text)
returns json language plpgsql security definer set search_path = public as $$
declare c text; tries int := 0; x public.transactions;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_cat not in ('plastic','paper','metal') then raise exception 'bad_category'; end if;
  if p_grams is null or p_grams < 0.5 or p_grams > 100000 then raise exception 'bad_weight'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    begin
      insert into public.transactions(code, cat, grams, created_by, item, machine_id)
      values (c, p_cat, greatest(1, round(p_grams))::int, auth.uid(), left(trim(p_item), 60), upper(trim(p_machine)))
      returning * into x;
      return json_build_object('code', x.code, 'cat', x.cat, 'grams', x.grams, 'points', x.points,
                               'created_at', x.created_at, 'expires_at', x.expires_at, 'machine_id', x.machine_id, 'item', x.item);
    exception when unique_violation then
      tries := tries + 1; if tries > 5 then raise; end if;
    end;
  end loop;
end $$;

-- Same checks as before; the answers now also carry the item name and the machine id.
create or replace function public.lookup_tx(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare x public.transactions;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  select * into x from public.transactions where code = upper(trim(p_code));
  if not found then return json_build_object('state','missing'); end if;
  if x.claimed_by is not null then return json_build_object('state','used'); end if;
  if x.expires_at < now() then return json_build_object('state','expired'); end if;
  if x.for_student is not null and x.for_student <> auth.uid() then return json_build_object('state','other'); end if;
  return json_build_object('state','ok','cat',x.cat,'grams',x.grams,'points',x.points,
                           'item',x.item,'machine',x.machine_id,'expires_at',x.expires_at);
end $$;

create or replace function public.confirm_tx(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare x public.transactions; s json;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  update public.transactions set claimed_by = auth.uid(), claimed_at = now()
   where code = upper(trim(p_code)) and claimed_by is null and expires_at >= now()
     and (for_student is null or for_student = auth.uid())
   returning * into x;
  if found then return json_build_object('ok',true,'cat',x.cat,'grams',x.grams,'points',x.points,'item',x.item,'machine',x.machine_id); end if;
  s := public.lookup_tx(p_code);
  return json_build_object('ok',false,'error',s->>'state');
end $$;

revoke execute on function public.create_machine_tx(text,numeric,text,text) from public, anon;
grant execute on function public.create_machine_tx(text,numeric,text,text) to authenticated;
