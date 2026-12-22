create table public.msc_clearance_catalog (
  ref integer primary key, name text not null, variant text not null, stock integer not null check(stock>0), price integer not null check(price>0)
);
alter table public.msc_clearance_catalog enable row level security;
revoke all on public.msc_clearance_catalog from public, anon, authenticated;
grant select, insert, update on public.msc_clearance_catalog to service_role;

create table public.msc_clearance_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique not null,
  order_number text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer text not null check(length(customer) between 2 and 100),
  phone text not null check(length(phone) between 7 and 30),
  email text not null default '' check(length(email)<=120),
  delivery text not null check(delivery in ('pickup','dispatch')),
  address text not null default '' check(length(address)<=180),
  comment text not null default '' check(length(comment)<=250),
  items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
  subtotal bigint not null check(subtotal>0),
  delivery_fee integer not null check(delivery_fee in (0,2000)),
  total bigint generated always as (subtotal+delivery_fee) stored,
  payment_method text not null default 'transferencia' check(payment_method='transferencia'),
  status text not null default 'pendiente' check(status in ('pendiente','confirmado','pagado','preparado','entregado','cancelado')),
  internal_note text not null default '' check(length(internal_note)<=1000)
);
create index msc_clearance_orders_created_idx on public.msc_clearance_orders(created_at desc);
create index msc_clearance_orders_phone_time_idx on public.msc_clearance_orders(phone,created_at desc);
alter table public.msc_clearance_orders enable row level security;
revoke all on public.msc_clearance_orders from public, anon, authenticated;
grant select on public.msc_clearance_orders to authenticated;
grant update(status, internal_note) on public.msc_clearance_orders to authenticated;
grant select, insert, update on public.msc_clearance_orders to service_role;
create policy clearance_admin_read on public.msc_clearance_orders for select to authenticated
using ((select auth.uid()) in ('860dc6da-ef46-49f7-a200-f2d3d23ae49e'::uuid,'54eae43a-e1cf-42e0-9bd8-3a51bc60a857'::uuid));
create policy clearance_admin_update on public.msc_clearance_orders for update to authenticated
using ((select auth.uid()) in ('860dc6da-ef46-49f7-a200-f2d3d23ae49e'::uuid,'54eae43a-e1cf-42e0-9bd8-3a51bc60a857'::uuid))
with check ((select auth.uid()) in ('860dc6da-ef46-49f7-a200-f2d3d23ae49e'::uuid,'54eae43a-e1cf-42e0-9bd8-3a51bc60a857'::uuid));

create function public.msc_clearance_touch() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=now(); return new; end; $$;
revoke all on function public.msc_clearance_touch() from public, anon, authenticated;
create trigger msc_clearance_touch_order before update on public.msc_clearance_orders for each row execute function public.msc_clearance_touch();

create function public.msc_clearance_submit(p_request jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  rid uuid; cust text; ph text; em text; del text; addr text; comm text; item jsonb;
  vref integer; qty integer; rec public.msc_clearance_catalog%rowtype;
  line_items jsonb:='[]'::jsonb; sub bigint:=0; fee integer; orderrow public.msc_clearance_orders%rowtype;
  seen integer[]:='{}'; item_count integer;
begin
  if jsonb_typeof(p_request) <> 'object' or p_request->>'consent' is distinct from 'true' then raise exception 'CONSENT_REQUIRED' using errcode='22023'; end if;
  if coalesce(p_request->>'request_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'INVALID_REQUEST' using errcode='22023'; end if;
  rid:=(p_request->>'request_id')::uuid;
  cust:=btrim(coalesce(p_request->>'customer','')); ph:=regexp_replace(coalesce(p_request->>'phone',''),'[^0-9+]','','g');
  em:=btrim(coalesce(p_request->>'email','')); del:=coalesce(p_request->>'delivery',''); addr:=btrim(coalesce(p_request->>'address','')); comm:=btrim(coalesce(p_request->>'comment',''));
  if length(cust) not between 2 and 100 or length(ph) not between 7 and 30 or ph !~ '^\+?[0-9]{7,20}$' or length(em)>120 or length(addr)>180 or length(comm)>250 or del not in ('pickup','dispatch') or (del='dispatch' and length(addr)<4) then raise exception 'INVALID_CONTACT' using errcode='22023'; end if;
  if del='pickup' then addr:=''; end if;
  if em<>'' and em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'INVALID_EMAIL' using errcode='22023'; end if;
  select * into orderrow from public.msc_clearance_orders where request_id=rid;
  if found then
    if orderrow.phone<>ph or orderrow.customer<>cust then raise exception 'INVALID_REQUEST' using errcode='22023'; end if;
    return jsonb_build_object('order_number',orderrow.order_number,'created_at',orderrow.created_at,'items',orderrow.items,'subtotal',orderrow.subtotal,'delivery_fee',orderrow.delivery_fee,'total',orderrow.total);
  end if;
  -- Requests are intentionally open for shoppers; bound duplicate/spam submissions without retaining IPs.
  perform pg_advisory_xact_lock(hashtextextended(ph, 46028));
  if (select count(*) from public.msc_clearance_orders where phone=ph and created_at>now()-interval '10 minutes')>=8 then raise exception 'RATE_LIMIT' using errcode='P0001'; end if;
  if (select count(*) from public.msc_clearance_orders where created_at>now()-interval '1 minute')>=90 then raise exception 'RATE_LIMIT' using errcode='P0001'; end if;
  if jsonb_typeof(p_request->'items') is distinct from 'array' then raise exception 'INVALID_ITEMS' using errcode='22023'; end if;
  item_count:=jsonb_array_length(p_request->'items');
  if item_count<1 or item_count>100 then raise exception 'INVALID_ITEMS' using errcode='22023'; end if;
  for item in select value from jsonb_array_elements(p_request->'items') loop
    if coalesce(item->>'ref','') !~ '^[0-9]{1,7}$' or coalesce(item->>'qty','') !~ '^[0-9]{1,7}$' then raise exception 'INVALID_ITEMS' using errcode='22023'; end if;
    vref:=(item->>'ref')::integer; qty:=(item->>'qty')::integer;
    if vref=any(seen) then raise exception 'DUPLICATE_ITEM' using errcode='22023'; end if;
    seen:=array_append(seen,vref);
    select * into rec from public.msc_clearance_catalog where ref=vref;
    if not found or qty<1 or qty>rec.stock then raise exception 'INVALID_STOCK' using errcode='22023'; end if;
    sub:=sub+rec.price::bigint*qty;
    line_items:=line_items||jsonb_build_array(jsonb_build_object('ref',rec.ref,'name',rec.name,'variant',rec.variant,'qty',qty,'price',rec.price,'line_total',rec.price::bigint*qty));
  end loop;
  fee:=case when del='dispatch' then 2000 else 0 end;
  insert into public.msc_clearance_orders(request_id,order_number,customer,phone,email,delivery,address,comment,items,subtotal,delivery_fee)
  values(rid,'MSC-'||to_char(now() at time zone 'America/Santiago','YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),cust,ph,em,del,addr,comm,line_items,sub,fee)
  on conflict(request_id) do nothing returning * into orderrow;
  if not found then select * into strict orderrow from public.msc_clearance_orders where request_id=rid; end if;
  return jsonb_build_object('order_number',orderrow.order_number,'created_at',orderrow.created_at,'items',orderrow.items,'subtotal',orderrow.subtotal,'delivery_fee',orderrow.delivery_fee,'total',orderrow.total);
end; $$;
revoke all on function public.msc_clearance_submit(jsonb) from public, anon, authenticated;
grant execute on function public.msc_clearance_submit(jsonb) to service_role;
