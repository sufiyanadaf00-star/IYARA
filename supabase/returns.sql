begin;

alter table public.orders
add column return_cost numeric(12,2)
default 0 check (return_cost >= 0);


-- RETURN AND CANCELLATION RECORDS

create table public.order_cases (

    id uuid primary key default gen_random_uuid(),

    order_id uuid not null
        references public.orders(id),

    kind text not null
        check (kind in (
            'cancel',
            'return',
            'exchange',
            'ndr',
            'rto'
        )),

    state text not null default 'requested'
        check (state in (
            'requested',
            'approved',
            'booked',
            'in_transit',
            'received',
            'refund_pending',
            'resolved',
            'declined'
        )),

    reason text not null
        check (length(reason) between 5 and 1000),

    note text not null default ''
        check (length(note) <= 1000),

    carrier text not null default ''
        check (length(carrier) <= 60),

    awb text not null default ''
        check (length(awb) <= 100),

    reverse_cost numeric(12,2)
        check (reverse_cost >= 0),

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()

);


-- PREVENT DUPLICATE ACTIVE REQUESTS

create unique index one_active_case_per_order
on public.order_cases(order_id)

where state not in ('resolved', 'declined');


-- SECURITY

alter table public.order_cases
enable row level security;

revoke all on public.order_cases
from public, anon, authenticated;

grant all on public.order_cases
to service_role;


-- PRIVATE RETURN PHOTO STORAGE

insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)

values (
    'iyara-return-proof',
    'iyara-return-proof',
    false,
    5242880,
    array['image/jpeg','image/png','image/webp']
);


create function public.can_access_case_photo(
    p_name text,
    p_write boolean
)

returns boolean

language sql stable
security definer
set search_path = ''

as $$

    select exists (

        select 1

        from public.order_cases c

        join public.orders o
        on o.id = c.order_id

        where c.id::text = split_part(p_name, '/', 1)

        and p_name ~
            '^[0-9a-f-]{36}/proof[.](jpg|png|webp)$'

        and (

            case when p_write then

                o.user_id = auth.uid()

                and c.state not in ('resolved','declined')

            else

                o.user_id = auth.uid()

                or public.is_admin()

            end

        )

    );

$$;


revoke all on function
public.can_access_case_photo(text,boolean)

from public, anon, authenticated;


grant execute on function
public.can_access_case_photo(text,boolean)

to authenticated;


create policy "Case owner uploads evidence"

on storage.objects

for insert to authenticated

with check (

    bucket_id = 'iyara-return-proof'

    and public.can_access_case_photo(name,true)

);


create policy "Case parties read evidence"

on storage.objects

for select to authenticated

using (

    bucket_id = 'iyara-return-proof'

    and public.can_access_case_photo(name,false)

);


-- CREATE CUSTOMER REQUEST

create function public.open_order_case(

    p_order uuid,

    p_kind text,

    p_reason text

)

returns uuid

language plpgsql

security definer

set search_path = ''

as $$

declare

    o public.orders;

    cid uuid;

    k text := p_kind;

begin

    if auth.uid() is null then

        raise exception 'Sign in first';

    end if;


    select * into o

    from public.orders

    where id = p_order

    for update;


    if not found

    or (
        o.user_id <> auth.uid()

        and not public.is_admin()
    )

    then

        raise exception 'Order not available';

    end if;


    if k in ('ndr','rto') then

        perform public.admin_guard();

        if o.status <> 'shipped' then

            raise exception 'Order must be dispatched';

        end if;


    elsif k = 'cancel' then

        if o.status not in (
            'pending','paid','packed','shipped'
        )

        then

            raise exception 'Please contact customer support';

        end if;


        if o.status = 'shipped' then

            k := 'rto';

        end if;


    elsif k in ('return','exchange') then

        if o.status <> 'delivered'

        or o.payment_status <> 'paid'

        then

            raise exception
            'Only confirmed delivered orders are eligible for this request';

        end if;


    else

        raise exception 'Invalid request type';

    end if;


    if exists (

        select 1

        from public.order_cases

        where order_id = p_order

        and state not in ('resolved','declined')

    )

    then

        raise exception
        'There is already a request for this order';

    end if;


    insert into public.order_cases (
        order_id,
        kind,
        reason
    )

    values (
        p_order,
        k,
        trim(coalesce(p_reason,''))
    )

    returning id into cid;


    -- CANCEL UNPAID RESERVATION

    if k = 'cancel'

    and o.status = 'pending'

    then

        update public.orders

        set status = 'cancelled'

        where id = p_order;


        perform public.release_order_stock(
            p_order,
            'release'
        );

    end if;


    update public.orders

    set return_cost = null

    where id = p_order;


    perform public.log_activity(
        'order case opened',
        cid::text
    );


    return cid;

end;

$$;


-- READ RETURN REQUESTS

create function public.list_order_cases(

    p_ids uuid[] default null

)

returns jsonb

language plpgsql stable

security definer

set search_path = ''

as $$

declare

    a boolean := public.is_admin();

begin

    if auth.uid() is null then

        raise exception 'Sign in first';

    end if;


    return coalesce((

        select jsonb_agg(

            (
                case when a then

                    to_jsonb(c)

                else

                    to_jsonb(c) - 'reverse_cost'

                end
            )

            || jsonb_build_object(

                'order_code',
                coalesce(
                    o.invoice_no,
                    'IY-' || upper(left(o.id::text,8))
                ),

                'order_status', o.status,

                'payment_status', o.payment_status,

                'payment_mode', o.payment_mode,

                'shipped', o.shipped_at is not null,

                'refund_amount', o.refund_amount,

                'total', o.total,

                'proof', (

                    select name

                    from storage.objects

                    where bucket_id = 'iyara-return-proof'

                    and split_part(name,'/',1) = c.id::text

                    order by name

                    limit 1

                )

            )

            order by c.created_at desc

        )

        from public.order_cases c

        join public.orders o

        on o.id = c.order_id

        where (
            a or o.user_id = auth.uid()
        )

        and (
            p_ids is null
            or c.order_id = any(p_ids)
        )

    ), '[]'::jsonb);

end;

$$;


-- ADMIN REQUEST MANAGEMENT

create function public.update_order_case(

    p_id uuid,

    p_action text,

    p_note text default '',

    p_carrier text default '',

    p_awb text default '',

    p_cost numeric default null

)

returns void

language plpgsql

security definer

set search_path = ''

as $$

declare

    c public.order_cases;

    o public.orders;

    nxt text;

    oid uuid;

begin

    perform public.admin_guard();


    select order_id into oid

    from public.order_cases

    where id = p_id;


    if not found then

        raise exception 'Request not found';

    end if;


    select * into o

    from public.orders

    where id = oid

    for update;


    select * into c

    from public.order_cases

    where id = p_id

    for update;


    if c.state in ('resolved','declined') then

        raise exception 'Request is closed';

    end if;


    nxt := c.state;


    -- SAVE ACTUAL RETURN COST

    if p_action = 'cost' then

        if p_cost is null or p_cost < 0 then

            raise exception 'Enter the actual return cost';

        end if;


        update public.order_cases

        set reverse_cost = p_cost

        where id = p_id;


    -- APPROVE

    elsif p_action = 'approve'

    and c.state = 'requested'

    then

        nxt := 'approved';


    -- DECLINE

    elsif p_action = 'decline'

    and c.state in ('requested','approved')

    and not (
        c.kind = 'cancel'
        and o.status = 'cancelled'
    )

    then

        if length(trim(coalesce(p_note,''))) < 5 then

            raise exception
            'Explain the decision to the customer';

        end if;


        if c.reverse_cost is null then

            update public.order_cases

            set reverse_cost = 0

            where id = p_id;

        end if;


        nxt := 'declined';


    -- CONVERT FAILED DELIVERY INTO RTO

    elsif p_action = 'rto'

    and c.kind = 'ndr'

    and c.state in ('requested','approved')

    then

        update public.order_cases

        set kind = 'rto'

        where id = p_id;


        nxt := 'approved';


    -- SUCCESSFUL REDELIVERY

    elsif p_action = 'retry_done'

    and c.kind = 'ndr'

    and c.state in ('requested','approved')

    and o.status = 'delivered'

    then

        nxt := 'resolved';


    -- RETURN BOOKING

    elsif p_action = 'book'

    and c.state = 'approved'

    and c.kind in ('rto','return','exchange')

    then

        if length(trim(coalesce(p_carrier,'')))
            not between 2 and 60

        or length(trim(coalesce(p_awb,'')))
            not between 3 and 100

        then

            raise exception
            'Enter the actual courier and return AWB';

        end if;


        update public.order_cases

        set

            carrier = trim(p_carrier),

            awb = trim(p_awb)

        where id = p_id;


        nxt := 'booked';


    -- RETURN MOVEMENT

    elsif p_action = 'transit'

    and c.state = 'booked'

    then

        nxt := 'in_transit';


    -- CONFIRM PHYSICAL RECEIPT

    elsif p_action = 'received'

    and c.state in ('booked','in_transit')

    then

        nxt := 'received';


    -- REFUND REVIEW

    elsif p_action = 'refund'

    and (

        c.state = 'received'

        or (

            c.state = 'approved'

            and c.kind = 'cancel'

            and o.shipped_at is null

        )

    )

    then

        nxt := 'refund_pending';


    -- CLOSE ONLY AFTER VERIFIED REFUND

    elsif p_action = 'close'

    and c.state = 'refund_pending'

    then

        if not (

            o.payment_status = 'refunded'

            or (

                o.status = 'cancelled'

                and o.payment_status = 'pending'

                and o.provider_payment is null

            )

        )

        then

            raise exception
            'Verify the full refund or unpaid cancellation before closing';

        end if;


        nxt := 'resolved';


    else

        raise exception 'Invalid request status change';

    end if;


    if nxt = 'resolved'

    and c.reverse_cost is null

    then

        raise exception
        'Save actual return cost first (zero only if none)';

    end if;


    update public.order_cases

    set

        state = nxt,

        note = case

            when trim(coalesce(p_note,'')) <> ''

            then trim(p_note)

            else note

        end,

        updated_at = now()

    where id = p_id;


    -- ADD RETURN EXPENSE TO ORDER ACCOUNTS

    update public.orders

    set return_cost = (

        select case

            when count(*) filter (
                where reverse_cost is null
            ) > 0

            then null

            else coalesce(sum(reverse_cost),0)

        end

        from public.order_cases

        where order_id = oid

    )

    where id = oid;


    perform public.log_activity(

        'order case ' || p_action,

        p_id::text

    );

end;

$$;


-- PREVENT DISPATCH OF CANCELLED ORDERS
-- PREVENT PREMATURE RESTOCKING

create function public.guard_case_dispatch()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

begin

    if new.status in ('packed','shipped')

    and new.status <> old.status

    and exists (

        select 1

        from public.order_cases

        where order_id = old.id

        and kind = 'cancel'

        and state not in ('resolved','declined')

    )

    then

        raise exception
        'Resolve the customer cancellation before dispatch';

    end if;


    if new.stock_released

    and not old.stock_released

    and old.shipped_at is not null

    and exists (

        select 1

        from public.order_cases

        where order_id = old.id

        and kind in ('return','exchange','rto')

        and state in (

            'requested',

            'approved',

            'booked',

            'in_transit'

        )

    )

    then

        raise exception
        'Confirm physical return before restoring stock';

    end if;


    return new;

end;

$$;


create trigger order_case_guard

before update on public.orders

for each row

execute function public.guard_case_dispatch();


-- KEEP PRIVATE COSTS HIDDEN FROM CUSTOMERS

create or replace function public.my_orders()

returns jsonb

language sql stable

security definer

set search_path = ''

as $$

    select coalesce(

        jsonb_agg(

            to_jsonb(o) - array[

                'package_cost',

                'delivery_cost',

                'payment_fee',

                'extra_cost',

                'return_cost',

                'checkout_key',

                'analytics_session',

                'user_id',

                'stock_released',

                'provider_payment'

            ]

            || jsonb_build_object(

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

    ) o;

$$;


-- FUNCTION PERMISSIONS

revoke all on function
public.open_order_case(uuid,text,text)

from public, anon, authenticated;


revoke all on function
public.list_order_cases(uuid[])

from public, anon, authenticated;


revoke all on function
public.update_order_case(uuid,text,text,text,text,numeric)

from public, anon, authenticated;


revoke all on function
public.guard_case_dispatch()

from public, anon, authenticated;


grant execute on function

    public.open_order_case(uuid,text,text),

    public.list_order_cases(uuid[]),

    public.update_order_case(uuid,text,text,text,text,numeric)

to authenticated;


-- PREVENT LIVE ORDERS BEFORE JANUARY 15

create or replace function public.guard_launch_date()

returns trigger

language plpgsql

set search_path = ''

as $$

begin

    if new.payment_mode = 'live'

    and now() <
        timestamptz '2027-01-15 00:00:00+05:30'

    then

        raise exception
        'Online ordering is not open yet';

    end if;


    return new;

end;

$$;


create trigger iyara_launch_gate

before insert on public.orders

for each row

execute function public.guard_launch_date();


revoke all on function
public.guard_launch_date()

from public, anon, authenticated;


commit;