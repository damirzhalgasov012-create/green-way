-- Green Way: схема Supabase. Выполнить целиком в SQL Editor (один раз).
-- Все критичные операции (создание QR, подтверждение, покупка) идут через функции на сервере.

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 60),
  cls text not null check (cls ~ '^[0-9]{1,2}[A-ZА-Я]$'),
  lang text not null default 'ru' check (lang in ('ru','kk','en')),
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now());

create table public.settings(key text primary key, value text not null);
insert into public.settings values ('school_code','');   -- пусто = регистрация открыта; задайте код, см. README

create table public.rewards(
  id text primary key, name text, emoji text,
  cat text not null check (cat in ('merch','stat','cant')),
  price int not null check (price between 100 and 1000000),
  active boolean not null default true, custom boolean not null default false);
insert into public.rewards(id,emoji,cat,price) values
 ('sticker','🏷️','merch',2000),('pen','🖊️','stat',3000),('notebook','📓','stat',5000),
 ('juice','🧃','cant',6000),('pastry','🥐','cant',8000),('tote','👜','merch',15000);

create table public.transactions(
  code text primary key,
  cat text not null check (cat in ('plastic','paper','metal')),
  grams int not null check (grams between 1 and 100000),
  points int generated always as (grams * 100) stored,       -- 1 г = 100 EcoPoints
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  for_student uuid references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  claimed_by uuid references public.profiles(id),
  claimed_at timestamptz);

create table public.purchases(
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id),
  reward_id text not null references public.rewards(id),
  price int not null,
  created_at timestamptz not null default now());

create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as
$$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

-- Профиль создаётся триггером при регистрации; роль всегда student (из метаданных не берётся).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare req text;
begin
  select value into req from public.settings where key = 'school_code';
  if coalesce(req,'') <> '' and coalesce(new.raw_user_meta_data->>'code','') <> req then
    raise exception 'bad_school_code';
  end if;
  insert into public.profiles(id,name,cls,lang) values (
    new.id, trim(new.raw_user_meta_data->>'name'), upper(trim(new.raw_user_meta_data->>'cls')),
    coalesce(nullif(new.raw_user_meta_data->>'lang',''),'ru'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== RLS =====
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.rewards enable row level security;
alter table public.transactions enable row level security;
alter table public.purchases enable row level security;

revoke all on public.profiles, public.settings, public.rewards, public.transactions, public.purchases from anon, authenticated;
grant select on public.profiles, public.transactions, public.purchases, public.rewards to authenticated;
grant select, update on public.settings to authenticated;
grant insert, update on public.rewards to authenticated;

create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy tx_read on public.transactions for select to authenticated using (claimed_by = auth.uid() or public.is_admin());
create policy pu_read on public.purchases for select to authenticated using (student_id = auth.uid() or public.is_admin());
create policy rw_read on public.rewards for select to authenticated using (true);
create policy rw_ins on public.rewards for insert to authenticated with check (public.is_admin() and custom);
create policy rw_upd on public.rewards for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy st_all on public.settings for select to authenticated using (public.is_admin());
create policy st_upd on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- INSERT/UPDATE/DELETE на profiles, transactions, purchases напрямую запрещены (нет grant и нет policy).

-- ===== Функции (единственный путь записи) =====
create or replace function public.create_tx(p_cat text, p_grams int, p_for uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare c text; tries int := 0;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    begin
      insert into public.transactions(code,cat,grams,for_student,created_by) values (c,p_cat,p_grams,p_for,auth.uid());
      return c;
    exception when unique_violation then
      tries := tries + 1; if tries > 5 then raise; end if;
    end;
  end loop;
end $$;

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
  return json_build_object('state','ok','cat',x.cat,'grams',x.grams,'points',x.points);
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
  if found then return json_build_object('ok',true,'cat',x.cat,'grams',x.grams,'points',x.points); end if;
  s := public.lookup_tx(p_code);
  return json_build_object('ok',false,'error',s->>'state');
end $$;

create or replace function public.buy_reward(p_reward text) returns json
language plpgsql security definer set search_path = public as $$
declare r public.rewards; bal bigint;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;   -- сериализует покупки одного ученика
  select * into r from public.rewards where id = p_reward and active;
  if not found then return json_build_object('ok',false,'error','missing'); end if;
  bal := coalesce((select sum(points) from public.transactions where claimed_by = auth.uid()),0)
       - coalesce((select sum(price) from public.purchases where student_id = auth.uid()),0);
  if bal < r.price then return json_build_object('ok',false,'error','no'); end if;
  insert into public.purchases(student_id,reward_id,price) values (auth.uid(), r.id, r.price);
  return json_build_object('ok',true,'balance',bal - r.price);
end $$;

create or replace function public.set_lang(p_lang text) returns void
language sql security definer set search_path = public as
$$ update public.profiles set lang = p_lang where id = auth.uid() $$;

revoke execute on function public.create_tx(text,int,uuid), public.lookup_tx(text), public.confirm_tx(text),
  public.buy_reward(text), public.set_lang(text), public.is_admin() from public, anon;
grant execute on function public.create_tx(text,int,uuid), public.lookup_tx(text), public.confirm_tx(text),
  public.buy_reward(text), public.set_lang(text), public.is_admin() to authenticated;

-- Realtime (если публикации нет, например в тестовой среде, блок пропускается)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.transactions, public.purchases, public.profiles, public.rewards;
  end if;
end $$;
