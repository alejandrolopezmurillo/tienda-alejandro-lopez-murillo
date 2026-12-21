create schema if not exists store_private;
revoke all on schema store_private from public,anon,authenticated;
create function store_private.sync_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.customers(id,email) values(new.id,new.email)
 on conflict(id) do update set email=excluded.email;
 return new;
end $$;
create trigger sync_store_profile after insert or update of email on auth.users for each row when(new.email is not null) execute function store_private.sync_profile();
revoke execute on function store_private.sync_profile from public,anon,authenticated;
create function store_private.admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.customers where id=(select auth.uid()) and admin and not blocked);
$$;
revoke execute on function store_private.admin from public,anon;
grant usage on schema store_private to authenticated;
grant execute on function store_private.admin to authenticated;
revoke all on products,customers,orders,order_mail from anon,authenticated;
grant select on products to anon,authenticated;
grant select on customers,orders to authenticated;
grant insert,update on products to authenticated;
grant update(blocked) on customers to authenticated;
create policy catalog on products for select to anon,authenticated using(active);
create policy stock_admin on products for all to authenticated using((select store_private.admin())) with check((select store_private.admin()));
create policy profile on customers for select to authenticated using(id=(select auth.uid()) or (select store_private.admin()));
create policy block_account on customers for update to authenticated using(id<>(select auth.uid()) and (select store_private.admin()));
create policy order_history on orders for select to authenticated using(
 (owner=(select auth.uid()) and exists(select 1 from customers where id=(select auth.uid()) and not blocked))
 or (select store_private.admin()));
create index customer_orders_idx on orders(owner,created_at desc);
create index mail_due_idx on order_mail(due_at) where sent_at is null and attempts<12;
alter function public.reserve set search_path=public,pg_temp;
alter function public.settle set search_path=public,pg_temp;
alter function public.queue_order_mail set search_path=public,pg_temp;
alter function public.claim_mail set search_path=public,pg_temp;
