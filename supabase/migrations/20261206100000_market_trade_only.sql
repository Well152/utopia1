-- Mercado: só itens com ⚖️ (trade = true) podem ser anunciados
create or replace function public.market_list(p_item jsonb, p_price bigint, p_only uuid default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nid bigint;
begin
  if me is null then raise exception 'login'; end if;
  if coalesce((p_item->>'trade')::boolean, false) is not true then raise exception 'nao_negociavel'; end if;
  if (select count(*) from market_listings where seller = me and status = 'open') >= 20 then raise exception 'limite'; end if;
  insert into market_listings (seller, item, name, rarity, slot, lvl, price, only_for)
  values (me, p_item, left(coalesce(p_item->>'name','Item'), 80), coalesce((p_item->>'r')::int, 0), coalesce(p_item->>'slot','weapon'),
          coalesce((p_item->>'lvl')::int, 1), p_price, nullif(p_only, me))
  returning id into nid;
  return nid;
end $$;
