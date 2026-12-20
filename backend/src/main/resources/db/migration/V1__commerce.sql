create table accounts (
  id bigint generated always as identity primary key,
  email varchar(200) not null unique check (email=lower(email)),
  display_name varchar(80) not null,
  password_hash varchar(256) not null,
  role varchar(10) not null check (role in ('ADMIN','CUSTOMER')),
  enabled boolean not null default true,
  revision bigint not null default 0,
  created_at timestamptz not null default clock_timestamp()
);

create table products (
  id bigint generated always as identity primary key,
  sku varchar(32) not null unique,
  name varchar(100) not null,
  category varchar(50) not null,
  description varchar(300) not null,
  price bigint not null check (price between 1 and 100000000),
  active boolean not null default true,
  stock integer not null default 0 check (stock between 0 and 1000000),
  revision bigint not null default 0
);
create index products_filter on products(active,category,price);

create table campaign (
  id integer primary key check (id=1),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  threshold integer not null check (threshold between 1 and 1000),
  enabled boolean not null,
  check (starts_at < ends_at)
);
insert into campaign values (1,now(),now()+interval '7 days',3,false);

create table orders (
  id bigint generated always as identity primary key,
  account_id bigint not null references accounts,
  request_key uuid not null,
  request_body varchar(1600) not null,
  registered_at timestamptz not null,
  status varchar(10) not null check (status in ('PLACED','FULFILLED','CANCELLED')),
  random_order boolean not null,
  base_percent integer not null check (base_percent in (0,10,50)),
  extra_percent integer not null check (extra_percent in (0,5)),
  subtotal bigint not null check (subtotal > 0),
  discount bigint not null check (discount = round(subtotal*(base_percent+extra_percent)/100.0)),
  total bigint generated always as (subtotal-discount) stored,
  note varchar(250) not null default '',
  unique(account_id,request_key)
);
create index orders_customer on orders(account_id,status,id desc);

create table order_items (
  order_id bigint not null references orders,
  product_id bigint not null references products,
  name varchar(100) not null,
  sku varchar(32) not null,
  unit_price bigint not null check (unit_price>0),
  quantity integer not null check (quantity between 1 and 100),
  primary key(order_id,product_id)
);
create table stock_movements (
  id bigint generated always as identity primary key,
  product_id bigint not null references products,
  actor_id bigint not null references accounts,
  order_id bigint references orders,
  delta integer not null check (delta<>0),
  balance integer not null check (balance>=0),
  reason varchar(140) not null,
  created_at timestamptz not null default clock_timestamp()
);
create index movement_product on stock_movements(product_id,id desc);
create table audit_log (
  id bigint generated always as identity primary key,
  actor_id bigint references accounts,
  action varchar(50) not null,
  subject varchar(80) not null,
  detail varchar(500) not null default '',
  created_at timestamptz not null default clock_timestamp()
);

create function immutable_history() returns trigger language plpgsql as $$
begin
  raise exception 'El historial es de solo inserción';
end $$;
create trigger audit_immutable before update or delete or truncate on audit_log
for each statement execute function immutable_history();
create trigger movements_immutable before update or delete or truncate on stock_movements
for each statement execute function immutable_history();
