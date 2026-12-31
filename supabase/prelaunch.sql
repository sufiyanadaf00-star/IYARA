begin;

-- CHECK WHETHER LIVE ORDERING IS OPEN

create or replace function public.store_is_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$

    select coalesce(

        (
            select checkout_enabled
                and payment_mode = 'live'
                and tax_mode <> 'unset'

            from public.business_settings
            where id
        ),

        false

    )

    and now() >=
        timestamptz '2027-01-15 00:00:00+05:30';

$$;

revoke all on function public.store_is_open()
from public, anon, authenticated;

grant execute on function public.store_is_open()
to service_role;


-- PUBLIC CHECKOUT SETTINGS

create or replace function public.store_checkout_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$

    select jsonb_build_object(

        'shipping', shipping,

        'free_shipping_at', free_shipping_at,

        'enabled',

        case

            when payment_mode = 'live'
                then public.store_is_open()

            else checkout_enabled

        end,

        'payment_mode', payment_mode,

        'policies', policies,

        'open_for_orders', public.store_is_open()

    )

    from public.business_settings
    where id;

$$;


-- PREVENT EARLY ACTIVATION OF LIVE CHECKOUT

create or replace function public.guard_opening_settings()
returns trigger
language plpgsql
set search_path = ''
as $$

begin

    if new.checkout_enabled

        and new.payment_mode = 'live'

        and now() <
            timestamptz '2027-01-15 00:00:00+05:30'

    then

        raise exception
            'Live checkout cannot be enabled before 15 January 2027.';

    end if;

    return new;

end;

$$;

drop trigger if exists iyara_opening_settings
on public.business_settings;

create trigger iyara_opening_settings

before insert or update
on public.business_settings

for each row

execute function public.guard_opening_settings();

revoke all on function public.guard_opening_settings()
from public, anon, authenticated;


-- PROTECT REAL AND TEST ORDERS

create or replace function public.guard_launch_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$

begin

    if new.payment_mode = 'live'
        and not public.store_is_open()

    then

        raise exception
            'Online ordering is not open yet';

    end if;


    if new.payment_mode = 'test'

        and not exists (

            select 1

            from public.admin_users

            where user_id = new.user_id

        )

    then

        raise exception
            'Test orders are for admins only';

    end if;

    return new;

end;

$$;


-- SAVE FREE CUSTOMER BOOKINGS

create or replace function public.request_restock(
    p_product_id text
)

returns void

language plpgsql

security definer

set search_path = ''

as $$

declare

    v_user uuid := auth.uid();

    v_stock integer;

    v_active boolean;

begin

    if v_user is null

        or not exists (

            select 1

            from auth.users

            where id = v_user

                and email_confirmed_at is not null

                and email is not null

        )

    then

        raise exception
            'Please sign in with a verified email.';

    end if;


    select stock, active

    into v_stock, v_active

    from public.products

    where id = p_product_id

    for share;


    if not found or not v_active then

        raise exception
            'This product is unavailable.';

    end if;


    if public.store_is_open()
        and v_stock > 0

    then

        raise exception
            'This jewellery is already available to order. Refresh the page.';

    end if;


    insert into public.restock_requests(

        user_id,

        product_id

    )

    values (

        v_user,

        p_product_id

    )

    on conflict (user_id, product_id)

    where status in ('waiting', 'queued')

    do nothing;

end;

$$;


-- AUTOMATIC EMAIL QUEUE

create or replace function public.claim_mail_jobs(
    p_limit integer default 15
)

returns setof public.mail_jobs

language plpgsql

security definer

set search_path = ''

as $$

begin

    if not public.store_is_open() then

        return;

    end if;


    with queued as (

        update public.restock_requests r

        set status = 'queued'

        from public.products p

        where r.product_id = p.id

            and r.status = 'waiting'

            and p.active

            and p.stock > 0

        returning

            r.id,

            r.user_id,

            r.product_id

    )

    insert into public.mail_jobs(

        kind,

        user_id,

        product_id,

        request_id

    )

    select

        'restock',

        user_id,

        product_id,

        id

    from queued

    on conflict (request_id)

    do nothing;


    return query

    update public.mail_jobs j

    set

        status = 'processing',

        attempts = j.attempts + 1,

        locked_at = now()

    where j.id in (

        select q.id

        from public.mail_jobs q

        join public.products p

            on p.id = q.product_id

        where (

            q.status = 'pending'

            or (

                q.status = 'processing'

                and q.locked_at <
                    now() - interval '10 minutes'

            )

        )

        and q.next_attempt <= now()

        and q.attempts < 5

        and p.active

        and p.stock > 0

        and public.store_is_open()

        order by q.created_at

        limit greatest(1, least(p_limit, 30))

        for update of q skip locked

    )

    returning j.*;

end;

$$;


revoke all on function public.claim_mail_jobs(integer)

from public, anon, authenticated;

grant execute on function public.claim_mail_jobs(integer)

to service_role;


-- ADMIN DASHBOARD — PRODUCT BOOKING COUNTS

create or replace function public.admin_booking_demand()

returns table (

    name text,

    pending bigint,

    notified bigint,

    cancelled bigint

)

language plpgsql

security definer

set search_path = ''

as $$

begin

    perform public.admin_guard();

    return query

    select

        p.name,

        count(*) filter (

            where r.status in ('waiting', 'queued')

        ),

        count(*) filter (

            where r.status = 'notified'

        ),

        count(*) filter (

            where r.status = 'cancelled'

        )

    from public.products p

    join public.restock_requests r

        on r.product_id = p.id

    group by p.id, p.name

    order by 2 desc, p.name;

end;

$$;


revoke all on function public.admin_booking_demand()

from public, anon, authenticated;

grant execute on function public.admin_booking_demand()

to authenticated;

commit;