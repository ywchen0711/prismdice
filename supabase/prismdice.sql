-- 晶骰萌獸 Prismdice: the leaderboard and the monster market. Run once in the Supabase SQL Editor (the same project
-- as the lobby's cloud saves). Players are the lobby's signed-in users (a guest is an anonymous user).

-- ---------------------------------------------------------------- the leaderboard: one row per player, their own to write
create table if not exists public.prismdice_players (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  name text not null default '' check (char_length(name) <= 24),
  power int not null default 0 check (power between 0 and 10000000),
  book int not null default 0 check (book between 0 and 200),
  wealth bigint not null default 0 check (wealth between 0 and 1000000000000),
  ace text check (char_length(ace) <= 40),
  updated_at timestamptz not null default now()
);
alter table public.prismdice_players enable row level security;
drop policy if exists "read the board" on public.prismdice_players;
create policy "read the board" on public.prismdice_players for select to authenticated using (true);
drop policy if exists "write my row" on public.prismdice_players;
create policy "write my row" on public.prismdice_players for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update my row" on public.prismdice_players;
create policy "update my row" on public.prismdice_players for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.prismdice_players to authenticated;
create index if not exists prismdice_players_power on public.prismdice_players (power desc);
create index if not exists prismdice_players_book on public.prismdice_players (book desc);
create index if not exists prismdice_players_wealth on public.prismdice_players (wealth desc);

-- ---------------------------------------------------------------- the market: a monster offered for coins or for another monster
--   mon:  { "id": "pixiu", "lv": 12, "star": 1 }      want: { "coins": 5000 }  or  { "mon": "qilin" }
--   status: open -> sold (a buyer took it; `paid` holds what they gave) -> claimed by the seller; or open -> cancelled
create table if not exists public.prismdice_market (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users on delete cascade default auth.uid(),
  seller_name text not null default '' check (char_length(seller_name) <= 24),
  mon jsonb not null check (pg_column_size(mon) < 400),
  want jsonb not null check (pg_column_size(want) < 200),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer uuid references auth.users on delete set null,
  buyer_name text check (char_length(buyer_name) <= 24),
  paid jsonb check (pg_column_size(paid) < 400),
  claimed boolean not null default false,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);
alter table public.prismdice_market enable row level security;
drop policy if exists "see the market" on public.prismdice_market;
create policy "see the market" on public.prismdice_market for select to authenticated using (status = 'open' or seller = (select auth.uid()) or buyer = (select auth.uid()));
drop policy if exists "list my monster" on public.prismdice_market;
create policy "list my monster" on public.prismdice_market for insert to authenticated with check (seller = (select auth.uid()) and status = 'open' and buyer is null and paid is null and not claimed);
grant select, insert on public.prismdice_market to authenticated;
create index if not exists prismdice_market_open on public.prismdice_market (status, created_at desc);

-- taking a listing: in one step, so two buyers can never both get it; what is given must be what was asked
create or replace function public.prismdice_buy(lid bigint, offer jsonb, bname text)
returns public.prismdice_market language plpgsql security definer set search_path = public as $$
declare r public.prismdice_market;
begin
  select * into r from public.prismdice_market where id = lid for update;
  if r.id is null or r.status <> 'open' then raise exception 'gone'; end if;
  if r.seller = auth.uid() then raise exception 'own'; end if;
  if r.want ? 'coins' and coalesce((offer->>'coins')::bigint, -1) <> (r.want->>'coins')::bigint then raise exception 'price'; end if;
  if r.want ? 'mon' and coalesce(offer->>'id', '') <> r.want->>'mon' then raise exception 'mon'; end if;
  update public.prismdice_market set status = 'sold', buyer = auth.uid(), buyer_name = left(coalesce(bname, ''), 24), paid = offer, sold_at = now() where id = lid returning * into r;
  return r;
end $$;
-- the seller collects what their sold listings brought (each once)
create or replace function public.prismdice_claim()
returns setof public.prismdice_market language sql security definer set search_path = public as $$
  update public.prismdice_market set claimed = true where seller = auth.uid() and status = 'sold' and not claimed returning *;
$$;
-- the seller takes back a listing nobody has taken
create or replace function public.prismdice_cancel(lid bigint)
returns public.prismdice_market language sql security definer set search_path = public as $$
  update public.prismdice_market set status = 'cancelled' where id = lid and seller = auth.uid() and status = 'open' returning *;
$$;
revoke all on function public.prismdice_buy(bigint, jsonb, text) from public, anon;
revoke all on function public.prismdice_claim() from public, anon;
revoke all on function public.prismdice_cancel(bigint) from public, anon;
grant execute on function public.prismdice_buy(bigint, jsonb, text) to authenticated;
grant execute on function public.prismdice_claim() to authenticated;
grant execute on function public.prismdice_cancel(bigint) to authenticated;
