begin;
alter table orders add column fulfillment text not null default 'preparing'
 check(fulfillment in ('preparing','shipped','delivered')), add column tracking text;
create table order_mail(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references orders,
 kind text not null check(kind in ('receipt','reminder','shipped','delivered')),
 due_at timestamptz not null default now(), attempts integer not null default 0,
 sent_at timestamptz, unique(order_id,kind)
);
alter table order_mail enable row level security;
grant select,insert,update on order_mail to service_role;
create function queue_order_mail() returns trigger language plpgsql as $$
begin
 if new.status='paid' and old.status='pending' then
  insert into order_mail(order_id,kind) values(new.id,'receipt');
  insert into order_mail(order_id,kind,due_at) values(new.id,'reminder',now()+interval '24 hours');
 elsif new.status='paid' and old.fulfillment<>new.fulfillment then
  insert into order_mail(order_id,kind) values(new.id,new.fulfillment);
 end if;
 return new;
end $$;
create trigger queue_mail after update on orders for each row execute function queue_order_mail();
create function claim_mail(batch_size int) returns setof order_mail language sql as $$
 update order_mail set attempts=attempts+1,due_at=now()+interval '5 minutes'
 where id in (select m.id from order_mail m join orders o on o.id=m.order_id
 where m.due_at<=now() and m.sent_at is null and m.attempts<12 and o.status='paid'
 and (m.kind<>'reminder' or o.fulfillment='preparing')
 order by m.due_at limit batch_size for update of m skip locked)
 returning *;
$$;
revoke execute on function claim_mail,queue_order_mail from public,anon,authenticated;
grant execute on function claim_mail,queue_order_mail to service_role;
commit;
