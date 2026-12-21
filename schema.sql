create table customers(id uuid primary key references auth.users,email text not null,admin boolean default false,blocked boolean default false);
create table products(id text primary key,name text not null, description text not null, price integer not null check(price>0), stock integer not null check(stock>=0), image text not null,sizes text[] not null,active boolean default true);
create table orders(id uuid primary key,owner uuid references customers not null,items jsonb not null,total integer not null,status text not null default 'pending',created_at timestamptz default now(),address jsonb);
alter table customers enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
create function reserve(oid uuid, uid uuid, lines jsonb) returns orders language plpgsql as $$
declare l jsonb; p products; q int; result orders; amount int:=0; basket jsonb:='[]';
begin
for l in select value from jsonb_array_elements(lines) order by value->>'id' loop
 q:=(l->>'qty')::int;
 update products set stock=stock-q where id=l->>'id' and active and stock>=q and q>0 and (l->>'size')=any(sizes) returning * into p;
 if not found then raise exception 'Stock o talla no disponible'; end if;
 basket:=basket||jsonb_build_object('id',p.id,'size',l->>'size','qty',q,'name',p.name,'price',p.price);
 amount:=amount+q*p.price;
end loop;
if amount<=0 then raise exception 'Pedido vacío'; end if;
insert into orders(id,owner,items,total) values(oid,uid,basket,amount) returning * into result;
return result;
end $$;
create function settle(oid uuid,paid boolean,shipping jsonb) returns void language plpgsql as $$
declare l jsonb; basket jsonb;
begin
update orders set status=case when paid then 'paid' else 'expired' end,address=shipping where id=oid and status='pending' returning items into basket;
if not paid then
 for l in select value from jsonb_array_elements(basket) loop
 update products set stock=stock+(l->>'qty')::int where id=l->>'id';
 end loop;
end if;
end $$;
revoke execute on function reserve,settle from public,anon,authenticated;
grant execute on function reserve,settle to service_role;
grant select,insert,update on products,customers,orders to service_role;
