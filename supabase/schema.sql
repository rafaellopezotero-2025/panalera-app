-- Pegar completo en Supabase > SQL Editor > Run

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text,
  notes text,
  status text not null default 'pendiente'
    check (status in ('pendiente','entregado','cancelado')),
  total numeric(12,2) not null default 0,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id),
  name text not null,
  price numeric(12,2) not null,
  quantity int not null check (quantity > 0)
);

-- Crea el pedido y sus items en un solo paso.
-- Los precios se toman de la tabla products (no del celular).
create or replace function create_order(
  p_customer text, p_phone text, p_notes text, p_items jsonb
) returns uuid
language plpgsql security invoker as $$
declare v_order uuid;
begin
  insert into orders (customer_name, phone, notes)
  values (p_customer, p_phone, p_notes)
  returning id into v_order;

  insert into order_items (order_id, product_id, name, price, quantity)
  select v_order, p.id, p.name, p.price, (i->>'quantity')::int
  from jsonb_array_elements(p_items) i
  join products p on p.id = (i->>'product_id')::uuid;

  update orders
  set total = (select coalesce(sum(price * quantity), 0)
               from order_items where order_id = v_order)
  where id = v_order;

  return v_order;
end $$;

-- Seguridad: solo usuarios logueados (tus empleados) pueden leer y escribir
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "empleados products" on products
  for all to authenticated using (true) with check (true);
create policy "empleados orders" on orders
  for all to authenticated using (true) with check (true);
create policy "empleados items" on order_items
  for all to authenticated using (true) with check (true);

-- Actualización en vivo entre celulares
alter publication supabase_realtime add table orders;
-- =====================================================================
-- v2: stock, roles (admin / empleado) y permisos
-- Si ya habías corrido la v1, pegá SOLO este archivo en el SQL Editor.
-- =====================================================================

-- ---------- Stock ----------
alter table products add column if not exists stock int not null default 0 check (stock >= 0);
alter table products add column if not exists min_stock int not null default 3;

-- ---------- Roles ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'empleado' check (role in ('admin','empleado'))
);

insert into profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- Si todavía no hay ningún admin, el primer usuario creado pasa a serlo
update profiles set role = 'admin'
where id = (select id from auth.users order by created_at limit 1)
  and not exists (select 1 from profiles where role = 'admin');

-- Cada usuario nuevo queda como 'empleado' (el primero de todos, como admin)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, role)
  values (
    new.id, new.email,
    case when exists (select 1 from profiles where role = 'admin')
         then 'empleado' else 'admin' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Permisos (RLS) ----------
alter table profiles enable row level security;
drop policy if exists "ver perfil" on profiles;
create policy "ver perfil" on profiles
  for select to authenticated using (id = auth.uid() or is_admin());

-- Productos: todos leen, solo el admin escribe
drop policy if exists "empleados products" on products;
drop policy if exists "ver productos" on products;
drop policy if exists "admin escribe productos" on products;
create policy "ver productos" on products
  for select to authenticated using (true);
create policy "admin escribe productos" on products
  for all to authenticated using (is_admin()) with check (is_admin());

-- Pedidos: todos leen y actualizan estado; se crean SOLO con create_order();
-- solo el admin puede borrar
drop policy if exists "empleados orders" on orders;
drop policy if exists "ver pedidos" on orders;
drop policy if exists "actualizar pedidos" on orders;
drop policy if exists "admin borra pedidos" on orders;
create policy "ver pedidos" on orders
  for select to authenticated using (true);
create policy "actualizar pedidos" on orders
  for update to authenticated using (true) with check (true);
create policy "admin borra pedidos" on orders
  for delete to authenticated using (is_admin());

-- Items: solo lectura desde la app
drop policy if exists "empleados items" on order_items;
drop policy if exists "ver items" on order_items;
create policy "ver items" on order_items
  for select to authenticated using (true);

-- ---------- Crear pedido: valida y descuenta stock ----------
create or replace function create_order(
  p_customer text, p_phone text, p_notes text, p_items jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order uuid;
  r record;
  v_name text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  for r in
    select (i->>'product_id')::uuid as pid, sum((i->>'quantity')::int) as qty
    from jsonb_array_elements(p_items) i
    group by 1
  loop
    if r.qty <= 0 then raise exception 'Cantidad inválida'; end if;

    update products set stock = stock - r.qty
    where id = r.pid and active and stock >= r.qty;

    if not found then
      select name into v_name from products where id = r.pid;
      raise exception 'Stock insuficiente: %', coalesce(v_name, 'producto inexistente');
    end if;
  end loop;

  insert into orders (customer_name, phone, notes)
  values (p_customer, p_phone, p_notes)
  returning id into v_order;

  insert into order_items (order_id, product_id, name, price, quantity)
  select v_order, p.id, p.name, p.price, (i->>'quantity')::int
  from jsonb_array_elements(p_items) i
  join products p on p.id = (i->>'product_id')::uuid;

  update orders
  set total = (select coalesce(sum(price * quantity), 0)
               from order_items where order_id = v_order)
  where id = v_order;

  return v_order;
end $$;

-- ---------- Cancelar / reabrir: devuelve o vuelve a descontar stock ----------
create or replace function orders_status_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if new.status is distinct from old.status then
    if (new.status = 'cancelado' or old.status = 'cancelado') and not is_admin() then
      raise exception 'Solo un administrador puede cancelar o reabrir pedidos';
    end if;

    if new.status = 'cancelado' then
      for it in select product_id, quantity from order_items where order_id = new.id loop
        update products set stock = stock + it.quantity where id = it.product_id;
      end loop;
    elsif old.status = 'cancelado' then
      for it in select product_id, quantity from order_items where order_id = new.id loop
        update products set stock = stock - it.quantity
        where id = it.product_id and stock >= it.quantity;
        if not found then
          raise exception 'No hay stock suficiente para reabrir el pedido';
        end if;
      end loop;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists orders_status_guard on orders;
create trigger orders_status_guard
  before update on orders
  for each row execute function orders_status_guard();

-- ---------- Ajustar stock a mano (solo admin) ----------
create or replace function adjust_stock(p_product uuid, p_delta int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo un administrador puede ajustar el stock'; end if;
  update products set stock = greatest(0, stock + p_delta) where id = p_product;
end $$;

-- Stock en vivo entre celulares
do $$ begin
  alter publication supabase_realtime add table products;
exception when duplicate_object then null;
end $$;
