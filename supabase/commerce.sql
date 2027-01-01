-- IYARA LUXE
-- COMMERCE AND BUSINESS MANAGEMENT DATABASE
-- Run AFTER schema.sql

begin;

do $$
begin
    if exists (
        select 1 from public.products where stock <> 0
    ) then
        raise exception 'Existing stock requires an opening-inventory migration before commerce.sql';
    end if;
end $$;

revoke insert, update
on public.products
from authenticated;

grant insert(id,name,category,price,image,description,active),
update(name,category,price,image,description,active)
on public.products
to authenticated;


-- INVENTORY COSTS

create table public.inventory_costs (
    product_id text primary key references public.products(id),
    value numeric(18,4) not null default 0 check(value >= 0),
    hsn text not null default '',
    gst_rate numeric(5,2) check(gst_rate between 0 and 100)
);


-- INVENTORY MOVEMENTS

create table public.inventory_movements (
    id bigint generated always as identity primary key,
    product_id text not null references public.products(id),
    kind text not null check(
        kind in ('purchase','reserve','release','damage','return')
    ),
    qty integer not null check(qty <> 0),
    value numeric(18,4) not null,
    memo text not null default '',
    actor uuid,
    created_at timestamptz not null default now()
);


-- BUSINESS SETTINGS

create table public.business_settings (
    id boolean primary key default true check(id),
    legal_name text not null default '',
    address text not null default '',
    contact text not null default '',
    state_code text not null default '29',
    gstin text not null default '',
    tax_mode text not null default 'unset'
        check(tax_mode in ('unset','none','gst')),
    shipping numeric(10,2) not null default 0
        check(shipping >= 0),
    shipping_gst numeric(5,2)
        check(shipping_gst between 0 and 100),
    free_shipping_at numeric(10,2)
        check(free_shipping_at > 0),
    checkout_enabled boolean not null default false,
    payment_mode text not null default 'test'
        check(payment_mode in ('test','live')),
    policies jsonb not null default '{}'::jsonb
        check(jsonb_typeof(policies) = 'object')
);

insert into public.business_settings(id)
values(true);

create sequence public.invoice_seq;


-- ORDERS

create table public.orders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id),
    checkout_key uuid not null,
    analytics_session uuid,

    unique(user_id,checkout_key),

    name text not null,
    email text not null,
    phone text not null,
    address text not null,
    city text not null,
    state text not null,
    pin text not null,

    seller jsonb not null,

    subtotal numeric(12,2) not null,
    shipping numeric(12,2) not null,
    tax numeric(12,2) not null,
    total numeric(12,2) not null,

    payment_mode text not null
        check(payment_mode in ('test','live')),

    status text not null default 'pending'
        check(status in (
            'pending','paid','packed','shipped',
            'delivered','cancelled','refund_review','refunded'
        )),

    payment_status text not null default 'pending'
        check(payment_status in (
            'pending','paid','refund_required',
            'partial_refund','refunded'
        )),

    provider_order text unique,
    provider_payment text unique,

    refund_amount numeric(12,2) not null default 0,

    invoice_no text unique,
    paid_at timestamptz,

    carrier text,
    tracking text,
    shipped_at timestamptz,

    package_cost numeric(12,2) check(package_cost >= 0),
    delivery_cost numeric(12,2) check(delivery_cost >= 0),
    payment_fee numeric(12,2) check(payment_fee >= 0),
    extra_cost numeric(12,2) check(extra_cost >= 0),

    stock_released boolean not null default false,

    created_at timestamptz not null default now(),
    expires_at timestamptz not null default now() + interval '30 minutes'
);

create index orders_user
on public.orders(user_id,created_at desc);


-- ORDER PRODUCTS

create table public.order_items (
    order_id uuid references public.orders(id) on delete restrict,
    product_id text references public.products(id),

    name text not null,
    image text not null,

    qty integer not null check(qty between 1 and 99),

    price numeric(12,2) not null,
    cost numeric(18,4) not null,

    hsn text not null,
    gst_rate numeric(5,2) not null,
    tax numeric(12,2) not null,

    primary key(order_id,product_id)
);


-- BUSINESS EXPENSES

create table public.expenses (
    id uuid primary key default gen_random_uuid(),

    kind text not null,
    amount numeric(12,2) not null check(amount > 0),

    description text not null,
    incurred_on date not null,

    created_by uuid not null,
    created_at timestamptz not null default now()
);


-- BUSINESS PARTNERS

create table public.partners (
    id uuid primary key default gen_random_uuid(),

    name text not null,

    share numeric(5,2) not null
        check(share between 0 and 100)
);


-- PARTNERSHIP TRANSACTIONS

create table public.partner_entries (
    id uuid primary key default gen_random_uuid(),

    partner_id uuid not null references public.partners(id),

    kind text not null check(
        kind in (
            'capital','withdrawal',
            'expense_paid','reimbursement'
        )
    ),

    amount numeric(12,2) not null check(amount > 0),

    description text not null,
    occurred_on date not null,

    created_by uuid not null,
    created_at timestamptz not null default now()
);


-- ADMIN ACTIVITY HISTORY

create table public.activity_log (
    id bigint generated always as identity primary key,

    actor uuid,
    action text not null,
    detail text not null,

    created_at timestamptz not null default now()
);


-- VISITOR ANALYTICS

create table public.visitor_events (
    session_id uuid not null,

    kind text not null check(
        kind in ('visit','product_view','cart_add','checkout')
    ),

    product_id text not null default '',
    source text not null default 'direct',

    day date not null default
        (now() at time zone 'Asia/Kolkata')::date,

    primary key(session_id,kind,product_id,day)
);


-- ORDER EMAIL QUEUE

create table public.order_mail (
    id uuid primary key default gen_random_uuid(),

    order_id uuid not null references public.orders(id),

    kind text not null check(
        kind in ('paid','shipped','refunded')
    ),

    unique(order_id,kind),

    status text not null default 'pending'
        check(status in (
            'pending','processing','sent','failed','skipped'
        )),

    attempts integer not null default 0,
    locked_at timestamptz,
    next_attempt timestamptz not null default now()
);


-- DATABASE SECURITY

do $$
declare t text;
begin

    foreach t in array array[
        'inventory_costs',
        'inventory_movements',
        'business_settings',
        'orders',
        'order_items',
        'expenses',
        'partners',
        'partner_entries',
        'activity_log',
        'visitor_events',
        'order_mail'
    ]

    loop

        execute format(
            'alter table public.%I enable row level security',t
        );

        execute format(
            'revoke all on public.%I from anon,authenticated',t
        );

        execute format(
            'grant all on public.%I to service_role',t
        );

    end loop;

end $$;

grant usage,select on sequence
    public.invoice_seq,
    public.inventory_movements_id_seq,
    public.activity_log_id_seq
to service_role;


-- ADMIN ACCESS PROTECTION

create function public.admin_guard()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin

    if not public.is_admin() then
        raise exception 'Admin only';
    end if;

end $$;


-- ADMIN ACTIVITY RECORDING

create function public.log_activity(
    p_action text,
    p_detail text,
    p_actor uuid default auth.uid()
)

returns void
language sql
security definer
set search_path = ''

as $$

    insert into public.activity_log(actor,action,detail)
    values(p_actor,p_action,left(p_detail,500))

$$;


-- RECORD PRODUCT PURCHASE

create function public.admin_purchase(
    p_id text,
    p_qty integer,
    p_unit_cost numeric,
    p_landed_cost numeric,
    p_memo text
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

declare v numeric;

begin

    perform public.admin_guard();

    if p_qty is null
        or p_qty not between 1 and 100000
        or p_unit_cost is null
        or p_unit_cost < 0
        or p_landed_cost is null
        or p_landed_cost < 0

    then
        raise exception 'Invalid purchase';
    end if;

    perform 1
    from public.products
    where id = p_id
    for update;

    if not found then
        raise exception 'Unknown product';
    end if;

    v := round(p_qty * p_unit_cost + p_landed_cost,4);

    insert into public.inventory_costs(product_id,value)
    values(p_id,v)

    on conflict(product_id)
    do update set
        value = public.inventory_costs.value + excluded.value;

    update public.products
    set stock = stock + p_qty
    where id = p_id;

    insert into public.inventory_movements(
        product_id,kind,qty,value,memo,actor
    )
    values(
        p_id,'purchase',p_qty,v,
        left(coalesce(p_memo,''),300),auth.uid()
    );

    perform public.log_activity(
        'purchase',p_id || ' +' || p_qty
    );

end $$;


-- DAMAGED OR LOST PRODUCTS

create function public.admin_damage(
    p_id text,
    p_qty integer,
    p_memo text
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

declare
    s integer;
    v numeric;
    loss numeric;

begin

    perform public.admin_guard();

    select stock into s
    from public.products
    where id = p_id
    for update;

    if p_qty is null
        or p_qty < 1
        or s is null
        or p_qty > s
        or length(trim(coalesce(p_memo,''))) < 2

    then
        raise exception 'Invalid stock adjustment';
    end if;

    select value into v
    from public.inventory_costs
    where product_id = p_id
    for update;

    if v is null then
        raise exception 'Missing cost record';
    end if;

    loss := case
        when p_qty = s then v
        else round(v * p_qty / s,4)
    end;

    update public.inventory_costs
    set value = value - loss
    where product_id = p_id;

    update public.products
    set stock = stock - p_qty
    where id = p_id;

    insert into public.inventory_movements(
        product_id,kind,qty,value,memo,actor
    )
    values(
        p_id,'damage',-p_qty,-loss,
        left(p_memo,300),auth.uid()
    );

    perform public.log_activity(
        'damage',p_id || ' -' || p_qty
    );

end $$;


-- PRODUCT GST DETAILS

create function public.admin_product_tax(
    p_id text,
    p_hsn text,
    p_rate numeric
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    if p_rate is null
        or p_rate not between 0 and 100
        or coalesce(p_hsn,'') !~ '^[0-9]{4,8}$'

    then
        raise exception 'Enter accountant-confirmed HSN and GST rate';
    end if;

    insert into public.inventory_costs(
        product_id,hsn,gst_rate
    )
    values(p_id,p_hsn,p_rate)

    on conflict(product_id)

    do update set
        hsn = excluded.hsn,
        gst_rate = excluded.gst_rate;

    perform public.log_activity('product tax',p_id);

end $$;


-- CUSTOMER CHECKOUT SETTINGS

create function public.store_checkout_settings()

returns jsonb
language sql
stable
security definer
set search_path = ''

as $$

    select jsonb_build_object(
        'shipping',shipping,
        'free_shipping_at',free_shipping_at,
        'enabled',checkout_enabled,
        'payment_mode',payment_mode,
        'policies',policies
    )

    from public.business_settings
    where id

$$;


-- MANAGE BUSINESS SETTINGS

create function public.admin_business_settings(
    p jsonb
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

declare
    m text;
    g text;

begin

    perform public.admin_guard();

    m := p->>'tax_mode';
    g := upper(trim(coalesce(p->>'gstin','')));

    if m = 'gst' and (
        g !~ '^[0-9]{2}[A-Z0-9]{13}$'
        or left(g,2) <> p->>'state_code'
    ) then
        raise exception 'GSTIN and state code do not match';
    end if;

    if p->>'state_code' !~ '^[0-9]{2}$' then
        raise exception 'Invalid state code';
    end if;

    if length(trim(coalesce(p->>'legal_name',''))) < 2
        or length(trim(coalesce(p->>'address',''))) < 10
        or length(trim(coalesce(p->>'contact',''))) < 5

    then
        raise exception 'Enter business identity and contact details';
    end if;

    if p->>'checkout_enabled' = 'true' and (
        m = 'unset'
        or p->>'payment_mode' is null
        or p->>'payment_mode' not in ('test','live')
        or exists(
            select 1
            from unnest(array[
                'shipping','returns','privacy','terms'
            ]) k
            where length(trim(coalesce(p->'policies'->>k,''))) < 20
        )
    ) then
        raise exception 'Confirm tax mode, payment mode and all four policies before enabling checkout';
    end if;

    update public.business_settings

    set

        legal_name = left(trim(p->>'legal_name'),150),

        address = left(trim(p->>'address'),500),

        contact = left(trim(p->>'contact'),180),

        state_code = p->>'state_code',

        gstin = case when m = 'gst' then g else '' end,

        tax_mode = m,

        shipping = (p->>'shipping')::numeric,

        shipping_gst = case
            when m = 'gst' then (p->>'shipping_gst')::numeric
            else 0
        end,

        free_shipping_at =
            nullif(p->>'free_shipping_at','')::numeric,

        checkout_enabled =
            coalesce((p->>'checkout_enabled')::boolean,false),

        payment_mode = p->>'payment_mode',

        policies = p->'policies'

    where id;

    if m = 'gst' and (
        select shipping_gst is null
        from public.business_settings
        where id
    ) then
        raise exception 'Set GST rate for shipping with your accountant';
    end if;

    perform public.log_activity(
        'business settings','Updated'
    );

end $$;


-- CREATE CUSTOMER ORDER AND RESERVE STOCK

create function public.reserve_order(
    p_user uuid,
    p_key uuid,
    p_cart jsonb,
    p_address jsonb,
    p_mode text,
    p_session uuid default null
)

returns public.orders
language plpgsql
security definer
set search_path = ''

as $$

declare

    o public.orders;
    b public.business_settings;
    x record;
    p public.products;
    c public.inventory_costs;

    sub numeric := 0;
    tax_total numeric := 0;
    ship numeric;
    ship_tax numeric;
    line_tax numeric;
    val numeric;
    rt numeric;

    email_value text;
    n integer;
    state_code text;

begin

    perform pg_advisory_xact_lock(
        hashtextextended(p_user::text,0)
    );

    select * into o
    from public.orders
    where user_id = p_user
    and checkout_key = p_key;

    if found then

        if o.name <> trim(coalesce(p_address->>'name',''))
            or o.address <> trim(coalesce(p_address->>'address',''))
            or o.phone <> coalesce(p_address->>'phone','')
            or o.city <> trim(coalesce(p_address->>'city',''))
            or o.state <> coalesce(p_address->>'state','')
            or o.pin <> coalesce(p_address->>'pin','')

        then
            raise exception 'An order already exists with different delivery information. Review My Orders.';
        end if;

        return o;

    end if;

    select email into email_value
    from auth.users
    where id = p_user
    and email_confirmed_at is not null;

    if email_value is null then
        raise exception 'Verified account required';
    end if;

    select * into b
    from public.business_settings
    where id;

    if not b.checkout_enabled
        or b.tax_mode = 'unset'
        or b.payment_mode <> p_mode

    then
        raise exception 'Checkout is not enabled';
    end if;

    if (
        select count(*)
        from public.orders
        where user_id = p_user
        and status = 'pending'
    ) >= 2 then
        raise exception 'Resume or cancel an existing pending order first';
    end if;

    if p_cart is null
        or jsonb_typeof(p_cart) <> 'array'
        or jsonb_array_length(p_cart) not between 1 and 30
    then
        raise exception 'Invalid bag';
    end if;

    if exists(
        select 1
        from jsonb_to_recordset(p_cart) as t(id text,qty integer)
        where id is null
        or qty is null
        or qty not between 1 and 99
    ) then
        raise exception 'Invalid quantity';
    end if;

    if length(trim(coalesce(p_address->>'name',''))) not between 2 and 120
        or coalesce(p_address->>'phone','') !~ '^[0-9]{10}$'
        or length(trim(coalesce(p_address->>'address',''))) not between 8 and 500
        or length(trim(coalesce(p_address->>'city',''))) not between 2 and 100
        or coalesce(p_address->>'pin','') !~ '^[1-9][0-9]{5}$'
        or coalesce(p_address->>'state','') !~ '^[0-9]{2} .{2,80}$'

    then
        raise exception 'Invalid delivery address';
    end if;

    state_code := left(p_address->>'state',2);

    if state_code not in (
        '01','02','03','04','05','06','07','08','09','10',
        '11','12','13','14','15','16','17','18','19','20',
        '21','22','23','24','26','27','29','30','31','32',
        '33','34','35','36','37','38'
    ) then
        raise exception 'Invalid India state';
    end if;


    insert into public.orders(
        user_id,checkout_key,analytics_session,
        name,email,phone,address,city,state,pin,
        seller,subtotal,shipping,tax,total,payment_mode
    )

    values(

        p_user,p_key,p_session,

        trim(p_address->>'name'),

        email_value,

        p_address->>'phone',

        trim(p_address->>'address'),

        trim(p_address->>'city'),

        p_address->>'state',

        p_address->>'pin',

        jsonb_build_object(
            'legal_name',b.legal_name,
            'address',b.address,
            'contact',b.contact,
            'gstin',b.gstin,
            'state_code',b.state_code,
            'tax_mode',b.tax_mode,
            'shipping_gst',coalesce(b.shipping_gst,0)
        ),

        0,0,0,0,p_mode

    )

    returning * into o;


    for x in

        select t.id,sum(t.qty)::integer qty
        from jsonb_to_recordset(p_cart) as t(id text,qty integer)
        group by t.id
        order by t.id

    loop

        select * into p
        from public.products
        where id = x.id
        for update;

        if not found
            or not p.active
            or x.qty > 99
            or p.stock < x.qty

        then
            raise exception 'Stock or product changed; refresh the bag';
        end if;

        select * into c
        from public.inventory_costs
        where product_id = x.id
        for update;

        if not found then
            raise exception 'Missing inventory cost record';
        end if;

        if b.tax_mode = 'gst'
            and (c.gst_rate is null or c.hsn = '')
        then
            raise exception 'GST details for a product are not confirmed';
        end if;

        val := case
            when x.qty = p.stock then c.value
            else round(c.value * x.qty / p.stock,4)
        end;

        rt := case
            when b.tax_mode = 'gst' then c.gst_rate
            else 0
        end;

        line_tax := round(
            p.price * x.qty * rt / (100 + rt),2
        );

        sub := sub + p.price * x.qty;

        tax_total := tax_total + line_tax;

        insert into public.order_items

        values(
            o.id,p.id,p.name,p.image,x.qty,
            p.price,val,c.hsn,rt,line_tax
        );

        update public.inventory_costs
        set value = value - val
        where product_id = p.id;

        update public.products
        set stock = stock - x.qty
        where id = p.id;

        insert into public.inventory_movements(
            product_id,kind,qty,value,memo
        )

        values(
            p.id,'reserve',-x.qty,-val,o.id::text
        );

    end loop;

    ship := case
        when b.free_shipping_at is not null
        and sub >= b.free_shipping_at then 0
        else b.shipping
    end;

    rt := case
        when b.tax_mode = 'gst' then b.shipping_gst
        else 0
    end;

    ship_tax := round(ship * rt / (100 + rt),2);

    update public.orders

    set subtotal = sub,
        shipping = ship,
        tax = tax_total + ship_tax,
        total = sub + ship

    where id = o.id

    returning * into o;

    if o.subtotal < 1
        or o.total < 1
        or o.total > 500000
    then
        raise exception 'Order amount outside supported online range';
    end if;

    return o;

end $$;


-- RESTORE RESERVED OR RETURNED STOCK

create function public.release_order_stock(
    p_id uuid,
    p_kind text
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

declare
    o public.orders;
    x public.order_items;

begin

    select * into o
    from public.orders
    where id = p_id
    for update;

    if not found or o.stock_released then
        return;
    end if;

    if p_kind not in ('release','return') then
        raise exception 'Invalid movement';
    end if;

    for x in

        select *
        from public.order_items
        where order_id = p_id
        order by product_id

    loop

        perform 1
        from public.products
        where id = x.product_id
        for update;

        update public.inventory_costs
        set value = value + x.cost
        where product_id = x.product_id;

        update public.products
        set stock = stock + x.qty
        where id = x.product_id;

        insert into public.inventory_movements(
            product_id,kind,qty,value,memo
        )

        values(
            x.product_id,p_kind,x.qty,x.cost,p_id::text
        );

    end loop;

    update public.orders
    set stock_released = true
    where id = p_id;

end $$;


-- CANCEL EXPIRED UNPAID ORDERS

create function public.expire_orders()

returns integer
language plpgsql
security definer
set search_path = ''

as $$

declare
    x record;
    n integer := 0;

begin

    for x in

        select id
        from public.orders

        where status = 'pending'
        and expires_at < now()

        order by created_at
        limit 30

        for update skip locked

    loop

        update public.orders
        set status = 'cancelled'
        where id = x.id;

        perform public.release_order_stock(
            x.id,'release'
        );

        n := n + 1;

    end loop;

    return n;

end $$;


-- VERIFIED PAYMENT CAPTURE

create function public.record_capture(
    p_provider_order text,
    p_payment text,
    p_amount integer,
    p_currency text,
    p_mode text,
    p_fee numeric
)

returns text
language plpgsql
security definer
set search_path = ''

as $$

declare

    o public.orders;
    next_status text;
    fy integer;
    dt date;

begin

    select * into o
    from public.orders
    where provider_order = p_provider_order
    for update;

    if not found then
        raise exception 'Unknown provider order';
    end if;

    if p_currency <> 'INR'
        or p_amount <> round(o.total * 100)::integer
        or p_mode <> o.payment_mode
    then
        raise exception 'Payment amount or mode mismatch';
    end if;

    if o.provider_payment is not null then

        if o.provider_payment <> p_payment then
            raise exception 'Different payment already recorded';
        end if;

        return o.payment_status;

    end if;

    if o.status <> 'pending'
        or o.stock_released
        or o.expires_at < now()
    then

        if not o.stock_released then
            perform public.release_order_stock(
                o.id,'release'
            );
        end if;

        update public.orders

        set status = 'refund_review',

            payment_status = 'refund_required',

            provider_payment = p_payment,

            paid_at = now(),

            payment_fee = p_fee

        where id = o.id;

        return 'refund_required';

    end if;


    dt := (now() at time zone 'Asia/Kolkata')::date;

    fy := extract(year from dt)::integer -

        case
            when extract(month from dt) < 4 then 1
            else 0
        end;


    update public.orders

    set status = 'paid',

        payment_status = 'paid',

        provider_payment = p_payment,

        paid_at = now(),

        payment_fee = p_fee,

        invoice_no =

            'IY/' ||

            right(fy::text,2) ||

            '/' ||

            lpad(
                nextval('public.invoice_seq')::text,
                7,'0'
            )

    where id = o.id;

    insert into public.order_mail(order_id,kind)

    values(o.id,'paid')

    on conflict do nothing;

    return 'paid';

end $$;


-- PAYMENT REFUNDS

create function public.record_refund(
    p_order text,
    p_payment text,
    p_refund numeric
)

returns text
language plpgsql
security definer
set search_path = ''

as $$

declare o public.orders;

begin

    select * into o

    from public.orders

    where provider_order = p_order
    and provider_payment = p_payment

    for update;

    if not found
        or p_refund is null
        or p_refund <= 0
        or p_refund > o.total
    then
        raise exception 'Unknown or invalid refund';
    end if;

    if p_refund < o.refund_amount then
        return o.payment_status;
    end if;

    update public.orders

    set refund_amount = p_refund,

        status = case
            when p_refund = o.total then 'refunded'
            else 'refund_review'
        end,

        payment_status = case
            when p_refund = o.total then 'refunded'
            else 'partial_refund'
        end

    where id = o.id;

    if p_refund = o.total then

        insert into public.order_mail(order_id,kind)

        values(o.id,'refunded')

        on conflict do nothing;

    end if;

    return case
        when p_refund = o.total then 'refunded'
        else 'partial_refund'
    end;

end $$;


-- ADMIN ORDER STATUS MANAGEMENT

create function public.admin_update_order(
    p_id uuid,
    p_action text,
    p_tracking text default '',
    p_carrier text default ''
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

declare
    o public.orders;
    next_status text;

begin

    perform public.admin_guard();

    select * into o
    from public.orders
    where id = p_id
    for update;

    if not found then
        raise exception 'Order not found';
    end if;


    if p_action = 'cancel_pending'
        and o.status = 'pending'

    then

        update public.orders
        set status = 'cancelled'
        where id = p_id;

        perform public.release_order_stock(
            p_id,'release'
        );


    elsif p_action = 'packed'
        and o.status = 'paid'
        and o.payment_status = 'paid'

    then

        update public.orders
        set status = 'packed'
        where id = p_id;


    elsif p_action = 'shipped'
        and o.status in ('paid','packed')
        and o.payment_status = 'paid'

    then

        if length(trim(p_tracking)) not between 3 and 100
            or length(trim(p_carrier)) not between 2 and 60
        then
            raise exception 'Carrier and tracking number required';
        end if;

        update public.orders

        set status = 'shipped',

            tracking = trim(p_tracking),

            carrier = trim(p_carrier),

            shipped_at = now()

        where id = p_id;

        insert into public.order_mail(order_id,kind)

        values(p_id,'shipped')

        on conflict do nothing;


    elsif p_action = 'delivered'
        and o.status = 'shipped'

    then

        update public.orders
        set status = 'delivered'
        where id = p_id;


    elsif p_action = 'return_to_stock'
        and o.status = 'refunded'
        and not o.stock_released

    then

        perform public.release_order_stock(
            p_id,'return'
        );


    else

        raise exception 'Invalid status transition';

    end if;

    perform public.log_activity(
        'order ' || p_action,p_id::text
    );

end $$;


-- PACKAGING, DELIVERY AND PAYMENT EXPENSES

create function public.admin_order_costs(
    p_id uuid,
    p_pack numeric,
    p_ship numeric,
    p_fee numeric,
    p_extra numeric
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    if p_pack is null
        or p_ship is null
        or p_fee is null
        or p_extra is null
        or least(p_pack,p_ship,p_fee,p_extra) < 0

    then
        raise exception 'Enter actual costs, including zero only when truly zero';
    end if;

    update public.orders

    set package_cost = p_pack,

        delivery_cost = p_ship,

        payment_fee = p_fee,

        extra_cost = p_extra

    where id = p_id
    and provider_payment is not null;

    if not found then
        raise exception 'Payment is not recorded';
    end if;

    perform public.log_activity(
        'order costs',p_id::text
    );

end $$;


-- BUSINESS EXPENSE ENTRY

create function public.admin_expense(
    p_kind text,
    p_amount numeric,
    p_description text,
    p_date date
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    if length(trim(coalesce(p_description,''))) < 2
        or length(trim(coalesce(p_kind,''))) < 2
    then
        raise exception 'Enter an expense description and category';
    end if;

    insert into public.expenses(
        kind,amount,description,incurred_on,created_by
    )

    values(
        left(p_kind,50),
        p_amount,
        left(p_description,300),
        p_date,
        auth.uid()
    );

    perform public.log_activity('expense',p_kind);

end $$;


-- CREATE BUSINESS PARTNER

create function public.admin_partner(
    p_name text,
    p_share numeric
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    lock table public.partners in exclusive mode;

    if length(trim(coalesce(p_name,''))) < 2
        or p_share is null
        or p_share < 0
        or coalesce(
            (select sum(share) from public.partners),0
        ) + p_share > 100

    then
        raise exception 'Partner shares cannot exceed 100 percent';
    end if;

    insert into public.partners(name,share)

    values(left(trim(p_name),100),p_share);

    perform public.log_activity(
        'partner added',trim(p_name)
    );

end $$;


-- PARTNERSHIP CAPITAL AND WITHDRAWALS

create function public.admin_partner_entry(
    p_id uuid,
    p_kind text,
    p_amount numeric,
    p_description text,
    p_date date
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    if length(trim(coalesce(p_description,''))) < 2 then
        raise exception 'Enter a transaction note';
    end if;

    insert into public.partner_entries(
        partner_id,kind,amount,
        description,occurred_on,created_by
    )

    values(
        p_id,
        p_kind,
        p_amount,
        left(p_description,300),
        p_date,
        auth.uid()
    );

    perform public.log_activity(
        'partner ledger',p_id::text || ' ' || p_kind
    );

end $$;


-- WEBSITE VISITOR TRACKING

create function public.record_visitor(
    p_session uuid,
    p_kind text,
    p_product text,
    p_source text
)

returns void
language plpgsql
security definer
set search_path = ''

as $$

begin

    if p_session is null

        or p_kind not in (
            'visit','product_view','cart_add','checkout'
        )

    then
        return;
    end if;

    if p_kind in ('product_view','cart_add')

        and not exists(
            select 1
            from public.products
            where id = p_product and active
        )

    then
        return;
    end if;

    insert into public.visitor_events(
        session_id,kind,product_id,source
    )

    values(

        p_session,

        p_kind,

        case
            when p_kind in ('product_view','cart_add')
                then p_product
            else ''
        end,

        left(
            regexp_replace(
                coalesce(p_source,'direct'),
                '[^a-zA-Z0-9. _-]',
                '',
                'g'
            ),
            100
        )

    )

    on conflict do nothing;

end $$;


-- CUSTOMER'S OWN ORDER HISTORY

create function public.my_orders()

returns jsonb
language sql
stable
security definer
set search_path = ''

as $$

    select coalesce(

        jsonb_agg(

            to_jsonb(o) -

            array[
                'package_cost',
                'delivery_cost',
                'payment_fee',
                'extra_cost',
                'checkout_key',
                'analytics_session',
                'user_id',
                'stock_released',
                'provider_payment'
            ]

            ||

            jsonb_build_object(
                'items',

                (
                    select coalesce(
                        jsonb_agg(to_jsonb(i) - 'cost'),
                        '[]'::jsonb
                    )
                    from public.order_items i
                    where i.order_id = o.id
                )
            )

            order by o.created_at desc

        ),

        '[]'::jsonb

    )

    from (
        select *
        from public.orders
        where user_id = auth.uid()
        order by created_at desc
        limit 100
    ) o

$$;


-- MAIN ADMIN DASHBOARD DATA

create function public.admin_snapshot(
    p_from date,
    p_to date
)

returns jsonb
language plpgsql
stable
security definer
set search_path = ''

as $$

begin

    perform public.admin_guard();

    return jsonb_build_object(

        'settings',

        (
            select to_jsonb(b)
            from public.business_settings b
            where id
        ),


        'inventory',

        (

            select coalesce(

                jsonb_agg(

                    to_jsonb(p) ||

                    jsonb_build_object(

                        'value',coalesce(c.value,0),

                        'hsn',coalesce(c.hsn,''),

                        'gst_rate',c.gst_rate,


                        'purchased',

                        coalesce(
                            (
                                select sum(qty)
                                from public.inventory_movements m
                                where m.product_id = p.id
                                and kind = 'purchase'
                            ),0
                        ),


                        'reserved',

                        coalesce(
                            (
                                select sum(i.qty)
                                from public.order_items i
                                join public.orders o on o.id = i.order_id
                                where i.product_id = p.id
                                and o.status = 'pending'
                                and not o.stock_released
                            ),0
                        ),


                        'sold',

                        coalesce(
                            (
                                select sum(i.qty)
                                from public.order_items i
                                join public.orders o on o.id = i.order_id
                                where i.product_id = p.id
                                and o.payment_mode = 'live'
                                and o.payment_status in (
                                    'paid','partial_refund'
                                )
                            ),0
                        ),


                        'sold_test',

                        coalesce(
                            (
                                select sum(i.qty)
                                from public.order_items i
                                join public.orders o on o.id = i.order_id
                                where i.product_id = p.id
                                and o.payment_mode = 'test'
                                and o.payment_status in (
                                    'paid','partial_refund'
                                )
                            ),0
                        ),


                        'purchase_value',

                        coalesce(
                            (
                                select sum(value)
                                from public.inventory_movements m
                                where m.product_id = p.id
                                and kind = 'purchase'
                            ),0
                        ),


                        'damage_value',

                        coalesce(
                            (
                                select -sum(value)
                                from public.inventory_movements m
                                where m.product_id = p.id
                                and kind = 'damage'
                                and (
                                    created_at at time zone 'Asia/Kolkata'
                                )::date between p_from and p_to
                            ),0
                        )

                    )

                ),

                '[]'::jsonb

            )

            from public.products p

            left join public.inventory_costs c
                on c.product_id = p.id

        ),


        'orders',

        (

            select coalesce(

                jsonb_agg(

                    to_jsonb(o) ||

                    jsonb_build_object(

                        'items',

                        (
                            select coalesce(
                                jsonb_agg(to_jsonb(i)),
                                '[]'::jsonb
                            )
                            from public.order_items i
                            where i.order_id = o.id
                        )

                    )

                    order by o.created_at desc

                ),

                '[]'::jsonb

            )

            from public.orders o

            where (
                coalesce(o.paid_at,o.created_at)
                at time zone 'Asia/Kolkata'
            )::date between p_from and p_to

            or o.status in (
                'pending','paid','packed',
                'shipped','refund_review'
            )

        ),


        'expenses',

        (

            select coalesce(

                jsonb_agg(
                    to_jsonb(e)
                    order by incurred_on desc
                ),

                '[]'::jsonb

            )

            from public.expenses e

            where incurred_on between p_from and p_to

        ),


        'partners',

        (
            select coalesce(
                jsonb_agg(to_jsonb(p)),
                '[]'::jsonb
            )
            from public.partners p
        ),


        'partner_entries',

        (
            select coalesce(
                jsonb_agg(
                    to_jsonb(e)
                    order by occurred_on desc
                ),
                '[]'::jsonb
            )
            from public.partner_entries e
        ),


        'activity',

        (
            select coalesce(
                jsonb_agg(
                    to_jsonb(a)
                    order by created_at desc
                ),
                '[]'::jsonb
            )

            from (
                select *
                from public.activity_log
                order by id desc
                limit 100
            ) a
        ),


        'analytics',

        (

            select jsonb_build_object(

                'sessions',

                count(distinct session_id)
                filter(where kind = 'visit'),

                'views',

                count(*) filter(where kind = 'product_view'),

                'carts',

                count(*) filter(where kind = 'cart_add'),

                'checkouts',

                count(*) filter(where kind = 'checkout'),

                'converted_sessions',

                count(distinct session_id)

                filter(

                    where kind = 'visit'

                    and exists(

                        select 1
                        from public.orders o

                        where o.analytics_session =
                            visitor_events.session_id

                        and o.payment_mode = 'live'

                        and o.paid_at is not null

                        and (
                            o.paid_at at time zone 'Asia/Kolkata'
                        )::date between p_from and p_to

                        and o.payment_status in (
                            'paid','partial_refund'
                        )

                    )

                )

            )

            from public.visitor_events

            where day between p_from and p_to

        ),


        'sources',

        (

            select coalesce(
                jsonb_agg(to_jsonb(s)),
                '[]'::jsonb
            )

            from (

                select source,

                    count(distinct session_id) sessions

                from public.visitor_events

                where kind = 'visit'

                and day between p_from and p_to

                group by source

                order by sessions desc

            ) s

        ),


        'interest',

        (

            select coalesce(
                jsonb_agg(to_jsonb(s)),
                '[]'::jsonb
            )

            from (

                select product_id,

                    count(*) filter(
                        where kind = 'product_view'
                    ) views,

                    count(*) filter(
                        where kind = 'cart_add'
                    ) carts

                from public.visitor_events

                where day between p_from and p_to

                and product_id <> ''

                group by product_id

            ) s

        )

    );

end $$;


-- AUTOMATIC ORDER EMAIL QUEUE

create function public.claim_order_mail()

returns setof public.order_mail
language sql
security definer
set search_path = ''

as $$

    update public.order_mail q

    set status = 'processing',

        attempts = q.attempts + 1,

        locked_at = now()

    where id in (

        select id

        from public.order_mail

        where (

            status = 'pending'

            or (
                status = 'processing'
                and locked_at < now() - interval '10 minutes'
            )

        )

        and attempts < 5

        and next_attempt <= now()

        order by next_attempt

        limit 10

        for update skip locked

    )

    returning q.*

$$;


-- PRODUCT ACTIVITY LOG

create function public.audit_product_edit()

returns trigger
language plpgsql
security definer
set search_path = ''

as $$

begin

    if tg_op = 'INSERT' then

        perform public.log_activity(
            'product created',new.id
        );

    elsif row(
        old.name,old.category,old.price,
        old.image,old.description,old.active
    )

    is distinct from row(
        new.name,new.category,new.price,
        new.image,new.description,new.active
    )

    then

        perform public.log_activity(
            'product edited',new.id
        );

    end if;

    return new;

end $$;


revoke all on function public.audit_product_edit()
from public,anon,authenticated;


create trigger audit_product_changes

after insert or update

on public.products

for each row

execute function public.audit_product_edit();


-- FINAL DATABASE FUNCTION SECURITY

do $$

declare r record;

begin

    for r in

        select
            p.oid::regprocedure signature,
            p.proname

        from pg_proc p

        join pg_namespace n
            on n.oid = p.pronamespace

        where n.nspname = 'public'

        and p.proname in (

            'admin_guard',
            'log_activity',
            'admin_purchase',
            'admin_damage',
            'admin_product_tax',
            'store_checkout_settings',
            'admin_business_settings',
            'reserve_order',
            'release_order_stock',
            'expire_orders',
            'record_capture',
            'record_refund',
            'admin_update_order',
            'admin_order_costs',
            'admin_expense',
            'admin_partner',
            'admin_partner_entry',
            'record_visitor',
            'my_orders',
            'admin_snapshot',
            'claim_order_mail'

        )

    loop

        execute format(
            'revoke all on function %s from public, anon, authenticated',
            r.signature
        );

        execute format(
            'grant execute on function %s to service_role',
            r.signature
        );


        if (

            r.proname like 'admin_%'

            and r.proname <> 'admin_guard'

        )

        or r.proname in (

            'my_orders',
            'store_checkout_settings',
            'record_visitor'

        )

        then

            execute format(
                'grant execute on function %s to authenticated',
                r.signature
            );

        end if;


        if r.proname in (

            'store_checkout_settings',
            'record_visitor'

        )

        then

            execute format(
                'grant execute on function %s to anon',
                r.signature
            );

        end if;

    end loop;

end $$;


-- COMPLETE BUSINESS DATABASE

commit;