-- IYARA LUXE
-- MAIN DATABASE SETUP

begin;

-- ========================================
-- ADMIN ACCOUNTS
-- ========================================

create table public.admin_users (
    user_id uuid primary key
    references auth.users(id)
    on delete cascade
);

alter table public.admin_users
enable row level security;

revoke all on public.admin_users
from anon, authenticated;

grant select, insert, update, delete
on public.admin_users
to service_role;


create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$

    select exists (
        select 1
        from public.admin_users
        where user_id = (select auth.uid())
    );

$$;

revoke all on function public.is_admin()
from public, anon, authenticated;

grant execute on function public.is_admin()
to authenticated;


-- ========================================
-- PRODUCTS
-- ========================================

create table public.products (

    id text primary key
        check (length(id) between 1 and 120),

    name text not null
        check (length(name) between 1 and 180),

    category text not null
        check (
            category in (
                'Earrings',
                'Pendant Necklaces',
                'Pendant Sets',
                'Bracelets',
                'Watches'
            )
        ),

    price numeric(10,2) not null
        check (price >= 1),

    stock integer not null default 0
        check (stock >= 0),

    image text not null default '',

    description text not null default ''
        check (length(description) <= 5000),

    active boolean not null default false,

    published_at timestamptz,

    created_at timestamptz not null default now()

);


alter table public.products
enable row level security;

revoke all on public.products
from anon, authenticated;

grant select on public.products
to anon, authenticated;

grant insert, update on public.products
to authenticated;

grant all on public.products
to service_role;


create policy "Public visible products"

on public.products

for select

to anon, authenticated

using (active);


create policy "Admin reads all products"

on public.products

for select

to authenticated

using ((select public.is_admin()));


create policy "Admin creates products"

on public.products

for insert

to authenticated

with check ((select public.is_admin()));


create policy "Admin updates products"

on public.products

for update

to authenticated

using ((select public.is_admin()))

with check ((select public.is_admin()));


-- ========================================
-- WEBSITE PHOTOS AND BANNERS
-- ========================================

create table public.store_settings (

    id text primary key

        check (id in ('photos','banners')),

    value jsonb not null

        check (jsonb_typeof(value) = 'object')

);

alter table public.store_settings
enable row level security;

revoke all on public.store_settings
from anon, authenticated;

grant select on public.store_settings
to anon, authenticated;

grant insert, update on public.store_settings
to authenticated;

grant all on public.store_settings
to service_role;


create policy "Public storefront settings"

on public.store_settings

for select

to anon, authenticated

using (true);


create policy "Admin creates settings"

on public.store_settings

for insert

to authenticated

with check ((select public.is_admin()));


create policy "Admin updates settings"

on public.store_settings

for update

to authenticated

using ((select public.is_admin()))

with check ((select public.is_admin()));


-- ========================================
-- CUSTOMER EMAIL PREFERENCES
-- ========================================

create table public.mail_preferences (

    user_id uuid primary key
        references auth.users(id)
        on delete cascade,

    enabled boolean not null default false,

    unsubscribe_token uuid not null unique
        default gen_random_uuid(),

    updated_at timestamptz not null default now()

);


alter table public.mail_preferences
enable row level security;

revoke all on public.mail_preferences
from anon, authenticated;

grant select (user_id, enabled)
on public.mail_preferences
to authenticated;

grant all on public.mail_preferences
to service_role;


create policy "Read own preferences"

on public.mail_preferences

for select

to authenticated

using ((select auth.uid()) = user_id);


create function public.set_newsletter(
    p_enabled boolean
)

returns void

language plpgsql

security definer

set search_path = ''

as $$

declare

    v_user uuid := auth.uid();

begin

    if v_user is null or not exists (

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


    insert into public.mail_preferences (

        user_id,
        enabled

    )

    values (

        v_user,
        p_enabled

    )

    on conflict (user_id)

    do update set

        enabled = excluded.enabled,

        updated_at = now();

end;

$$;


revoke all on function public.set_newsletter(boolean)
from public, anon, authenticated;

grant execute on function public.set_newsletter(boolean)
to authenticated;


-- ========================================
-- CUSTOMER BOOKINGS AND STOCK ALERTS
-- ========================================

create table public.restock_requests (

    id uuid primary key
        default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id)
        on delete cascade,

    product_id text not null
        references public.products(id)
        on delete cascade,

    status text not null default 'waiting'

        check (

            status in (

                'waiting',
                'queued',
                'notified',
                'cancelled'

            )

        ),

    created_at timestamptz not null
        default now()

);


create unique index restock_one_open

on public.restock_requests(user_id, product_id)

where status in ('waiting', 'queued');


alter table public.restock_requests
enable row level security;

revoke all on public.restock_requests
from anon, authenticated;

grant select on public.restock_requests
to authenticated;

grant all on public.restock_requests
to service_role;


create policy "Read own alerts"

on public.restock_requests

for select

to authenticated

using ((select auth.uid()) = user_id);


-- SAVE STOCK ALERT

create function public.request_restock(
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

    if v_user is null or not exists (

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


    if v_stock > 0 then

        raise exception
            'This product is already in stock.';

    end if;


    insert into public.restock_requests (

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


revoke all on function public.request_restock(text)
from public, anon, authenticated;

grant execute on function public.request_restock(text)
to authenticated;


-- CANCEL CUSTOMER ALERT

create function public.cancel_restock(
    p_request_id uuid
)

returns void

language sql

security definer

set search_path = ''

as $$

    update public.restock_requests

    set status = 'cancelled'

    where id = p_request_id

    and user_id = (select auth.uid())

    and status in ('waiting', 'queued');

$$;


revoke all on function public.cancel_restock(uuid)
from public, anon, authenticated;

grant execute on function public.cancel_restock(uuid)
to authenticated;


-- ========================================
-- AUTOMATIC EMAIL JOBS
-- ========================================

create table public.mail_jobs (

    id uuid primary key
        default gen_random_uuid(),

    kind text not null
        check (kind in ('new_arrival', 'restock')),

    user_id uuid not null
        references auth.users(id)
        on delete cascade,

    product_id text not null
        references public.products(id)
        on delete cascade,

    request_id uuid unique
        references public.restock_requests(id)
        on delete cascade,

    status text not null default 'pending'

        check (

            status in (

                'pending',
                'processing',
                'sent',
                'cancelled',
                'failed'

            )

        ),

    attempts integer not null default 0,

    next_attempt timestamptz not null default now(),

    locked_at timestamptz,

    sent_at timestamptz,

    provider_id text,

    created_at timestamptz not null default now()

);


create unique index arrival_once

on public.mail_jobs(user_id, product_id)

where kind = 'new_arrival';


create index mail_jobs_pending

on public.mail_jobs(status, next_attempt);


alter table public.mail_jobs
enable row level security;

revoke all on public.mail_jobs
from anon, authenticated;

grant all on public.mail_jobs
to service_role;


-- ========================================
-- PRODUCT PUBLICATION
-- ========================================

create function public.mark_publication()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

begin

    if tg_op = 'UPDATE' then

        new.published_at := old.published_at;

        new.created_at := old.created_at;

    else

        new.published_at := null;

        new.created_at := now();

    end if;


    if new.active

       and new.stock > 0

       and new.published_at is null

    then

        new.published_at := now();

    end if;


    return new;

end;

$$;


revoke all on function public.mark_publication()
from public, anon, authenticated;


create trigger products_publication

before insert or update

on public.products

for each row

execute function public.mark_publication();


-- ========================================
-- EMAIL TRIGGER FOR NEW ARRIVALS AND RESTOCK
-- ========================================

create function public.enqueue_product_mail()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

declare

    v_first boolean := false;

    v_restock boolean := false;

begin

    if tg_op = 'INSERT' then

        v_first := new.published_at is not null;

    else

        v_first :=

            old.published_at is null

            and new.published_at is not null;


        v_restock :=

            new.active

            and new.stock > 0

            and (old.stock = 0 or not old.active);

    end if;


    if v_first then

        insert into public.mail_jobs (

            kind,

            user_id,

            product_id

        )

        select

            'new_arrival',

            user_id,

            new.id

        from public.mail_preferences

        where enabled

        on conflict (user_id, product_id)

        where kind = 'new_arrival'

        do nothing;

    end if;


    if v_restock then

        with queued as (

            update public.restock_requests

            set status = 'queued'

            where product_id = new.id

            and status = 'waiting'

            returning id, user_id

        )

        insert into public.mail_jobs (

            kind,

            user_id,

            product_id,

            request_id

        )

        select

            'restock',

            user_id,

            new.id,

            id

        from queued

        on conflict (request_id)

        do nothing;

    end if;


    return new;

end;

$$;


revoke all on function public.enqueue_product_mail()
from public, anon, authenticated;


create trigger products_enqueue_mail

after insert or update

on public.products

for each row

execute function public.enqueue_product_mail();


-- ========================================
-- EMAIL QUEUE PROCESSING
-- ========================================

create function public.claim_mail_jobs(
    p_limit integer default 15
)

returns setof public.mail_jobs

language sql

security definer

set search_path = ''

as $$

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

        order by q.created_at

        limit greatest(1, least(p_limit,30))

        for update of q skip locked

    )

    returning j.*;

$$;


revoke all on function public.claim_mail_jobs(integer)
from public, anon, authenticated;

grant execute on function public.claim_mail_jobs(integer)
to service_role;


-- ========================================
-- CONFIRM SUCCESSFUL EMAIL
-- ========================================

create function public.complete_mail_job(

    p_id uuid,

    p_attempt integer,

    p_provider_id text

)

returns boolean

language plpgsql

security definer

set search_path = ''

as $$

declare

    v_request uuid;

begin

    update public.mail_jobs

    set

        status = 'sent',

        sent_at = now(),

        provider_id = p_provider_id,

        locked_at = null

    where id = p_id

    and status = 'processing'

    and attempts = p_attempt

    returning request_id into v_request;


    if not found then

        return false;

    end if;


    if v_request is not null then

        update public.restock_requests

        set status = 'notified'

        where id = v_request

        and status = 'queued';

    end if;


    return true;

end;

$$;


revoke all on function public.complete_mail_job(
    uuid,
    integer,
    text
)

from public, anon, authenticated;


grant execute on function public.complete_mail_job(
    uuid,
    integer,
    text
)

to service_role;


-- ========================================
-- ADMIN EMAIL REPORTS
-- ========================================

create function public.admin_mail_stats()

returns jsonb

language plpgsql

security definer

set search_path = ''

as $$

begin

    if not public.is_admin() then

        raise exception 'Admin only';

    end if;


    return jsonb_build_object(

        'subscribers',

        (

            select count(*)

            from public.mail_preferences

            where enabled

        ),

        'waiting',

        (

            select count(*)

            from public.restock_requests

            where status in ('waiting', 'queued')

        ),

        'sent',

        (

            select count(*)

            from public.mail_jobs

            where status = 'sent'

        ),

        'failed',

        (

            select count(*)

            from public.mail_jobs

            where status = 'failed'

        ),

        'queued',

        (

            select count(*)

            from public.mail_jobs

            where status in ('pending', 'processing')

        )

    );

end;

$$;


revoke all on function public.admin_mail_stats()
from public, anon, authenticated;

grant execute on function public.admin_mail_stats()
to authenticated;


-- ========================================
-- PRODUCT PHOTO STORAGE
-- ========================================

insert into storage.buckets (

    id,

    name,

    public,

    file_size_limit,

    allowed_mime_types

)

values (

    'iyara-photos',

    'iyara-photos',

    true,

    5242880,

    array[

        'image/jpeg',

        'image/png',

        'image/webp'

    ]

)

on conflict (id) do nothing;


create policy "IYARA admin photo upload"

on storage.objects

for insert

to authenticated

with check (

    bucket_id = 'iyara-photos'

    and (select public.is_admin())

);


create policy "IYARA admin photo read"

on storage.objects

for select

to authenticated

using (

    bucket_id = 'iyara-photos'

    and (select public.is_admin())

);


-- ========================================
-- COMPLETE DATABASE SETUP
-- ========================================

commit;