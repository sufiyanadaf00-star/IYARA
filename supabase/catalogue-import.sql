begin;

do $$
begin
    if exists (
        select 1
        from public.business_settings
        where checkout_enabled
        and payment_mode = 'live'
    ) then
        raise exception 'Disable live checkout before importing products.';
    end if;
end $$;

alter table public.products
alter column price drop not null;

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
        timestamptz '2027-01-15 00:00:00+05:30'
    and not exists (
        select 1
        from public.products
        where active
        and (price is null or price < 1)
    );
$$;

revoke all on function public.store_is_open()
from public, anon, authenticated;

grant execute on function public.store_is_open()
to service_role;

insert into public.products (
    id,
    name,
    category,
    price,
    stock,
    image,
    description,
    active
)
values

('iyara-photo-amara-crystal-heart-bangle', 'Amara Crystal Heart Bangle', 'Bracelets', NULL, 0, 'assets/images/Amara-Crystal-Heart-Bangle.jpg', '', true),
('iyara-photo-amore-heart-pendant-set', 'Amore Heart Pendant Set', 'Pendant Sets', NULL, 0, 'assets/images/Amore-Heart-Pendant-Set.jpg', '', true),
('iyara-photo-amour-puffed-heart-necklace', 'Amour Puffed Heart Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Amour-Puffed-Heart-Necklace.jpg', '', true),
('iyara-photo-aurelia-filigree-bangle', 'Aurelia Filigree Bangle', 'Bracelets', NULL, 0, 'assets/images/Aurelia-Filigree-Bangle.jpg', '', true),
('iyara-photo-azure-clover-vine-bracelet', 'Azure Clover Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Azure-Clover-Vine-Bracelet.jpg', '', true),
('iyara-photo-blush-bloom-vine-bracelet', 'Blush Bloom Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Blush-Bloom-Vine-Bracelet.jpg', '', true),
('iyara-photo-blush-butterfly-pendant-set', 'Blush Butterfly Pendant Set', 'Pendant Sets', NULL, 0, 'assets/images/Blush-Butterfly-Pendant-Set.jpg', '', true),
('iyara-photo-blush-ribbon-necklace', 'Blush Ribbon Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Blush-Ribbon-Necklace.jpg', '', true),
('iyara-photo-celeste-crystal-loop-earrings', 'Celeste Crystal Loop Earrings', 'Earrings', NULL, 0, 'assets/images/Celeste-Crystal-Loop-Earrings.jpg', '', true),
('iyara-photo-champagne-butterfly-pendant-set', 'Champagne Butterfly Pendant Set', 'Pendant Sets', NULL, 0, 'assets/images/Champagne-Butterfly-Pendant-Set.jpg', '', true),
('iyara-photo-champagne-orbit-drop-earrings', 'Champagne Orbit Drop Earrings', 'Earrings', NULL, 0, 'assets/images/Champagne-Orbit-Drop-Earrings.jpg', '', true),
('iyara-photo-clover-royale-bangle', 'Clover Royale Bangle', 'Bracelets', NULL, 0, 'assets/images/Clover-Royale-Bangle.jpg', '', true),
('iyara-photo-coquette-beaded-bow-necklace', 'Coquette Beaded Bow Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Coquette-Beaded-Bow-Necklace.jpg', '', true),
('iyara-photo-crimson-blossom-bracelet', 'Crimson Blossom Bracelet', 'Bracelets', NULL, 0, 'assets/images/Crimson-Blossom-Bracelet.jpg', '', true),
('iyara-photo-crimson-leaf-vine-bracelet', 'Crimson Leaf Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Crimson-Leaf-Vine-Bracelet.jpg', '', true),
('iyara-photo-duo-pearl-loop-earrings', 'Duo Pearl Loop Earrings', 'Earrings', NULL, 0, 'assets/images/Duo-Pearl-Loop-Earrings.jpg', '', true),
('iyara-photo-emerald-butterfly-pendant-set', 'Emerald Butterfly Pendant Set', 'Pendant Sets', NULL, 0, 'assets/images/Emerald-Butterfly-Pendant-Set.jpg', '', true),
('iyara-photo-emerald-leaf-vine-bracelet', 'Emerald Leaf Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Emerald-Leaf-Vine-Bracelet.jpg', '', true),
('iyara-photo-emerald-ribbon-necklace', 'Emerald Ribbon Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Emerald-Ribbon-Necklace.jpg', '', true),
('iyara-photo-emerald-velvet-pendant-necklace', 'Emerald Velvet Pendant Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Emerald-Velvet-Pendant-Necklace.jpg', '', true),
('iyara-photo-eternity-infinity-necklace', 'Eternity Infinity Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Eternity-Infinity-Necklace.jpg', '', true),
('iyara-photo-garnet-garden-vine-bracelet', 'Garnet Garden Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Garnet-Garden-Vine-Bracelet.jpg', '', true),
('iyara-photo-gilded-geometry-bangle', 'Gilded Geometry Bangle', 'Bracelets', NULL, 0, 'assets/images/Gilded-Geometry-Bangle.jpg', '', true),
('iyara-photo-luna-pearl-halo-studs', 'Luna Pearl Halo Studs', 'Earrings', NULL, 0, 'assets/images/Luna-Pearl-Halo-Studs.jpg', '', true),
('iyara-photo-lustre-bow-tassel-earrings', 'Lustre Bow Tassel Earrings', 'Earrings', NULL, 0, 'assets/images/Lustre-Bow-Tassel-Earrings.jpg', '', true),
('iyara-photo-midnight-butterfly-studs', 'Midnight Butterfly Studs', 'Earrings', NULL, 0, 'assets/images/Midnight-Butterfly-Studs.jpg', '', true),
('iyara-photo-noir-amour-heart-necklace', 'Noir Amour Heart Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Noir-Amour-Heart-Necklace.jpg', '', true),
('iyara-photo-noir-bow-studs', 'Noir Bow Studs', 'Earrings', NULL, 0, 'assets/images/Noir-Bow-Studs.jpg', '', true),
('iyara-photo-open-heart-pendant-necklace', 'Open Heart Pendant Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Open-Heart-Pendant-Necklace.jpg', '', true),
('iyara-photo-pearl-butterfly-curve-earrings', 'Pearl Butterfly Curve Earrings', 'Earrings', NULL, 0, 'assets/images/Pearl-Butterfly-Curve-Earrings.jpg', '', true),
('iyara-photo-pearl-lotus-curve-earrings', 'Pearl Lotus Curve Earrings', 'Earrings', NULL, 0, 'assets/images/Pearl-Lotus-Curve-Earrings.jpg', '', true),
('iyara-photo-pearl-ribbon-studs', 'Pearl Ribbon Studs', 'Earrings', NULL, 0, 'assets/images/Pearl-Ribbon-Studs.jpg', '', true),
('iyara-photo-petite-bow-heart-necklace', 'Petite Bow Heart Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Petite-Bow-Heart-Necklace.jpg', '', true),
('iyara-photo-petite-garden-butterfly-set', 'Petite Garden Butterfly Set', 'Pendant Sets', NULL, 0, 'assets/images/Petite-Garden-Butterfly-Set.jpg', '', true),
('iyara-photo-regal-lattice-bangle', 'Regal Lattice Bangle', 'Bracelets', NULL, 0, 'assets/images/Regal-Lattice-Bangle.jpg', '', true),
('iyara-photo-rouge-marble-oval-watch', 'Rouge Marble Oval Watch', 'Watches', NULL, 0, 'assets/images/Rouge-Marble-Oval-Watch.jpg', '', true),
('iyara-photo-satin-bow-heart-necklace', 'Satin Bow Heart Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Satin-Bow-Heart-Necklace.jpg', '', true),
('iyara-photo-serena-pearl-drop-earrings', 'Serena Pearl Drop Earrings', 'Earrings', NULL, 0, 'assets/images/Serena-Pearl-Drop-Earrings.jpg', '', true),
('iyara-photo-signature-mariner-bracelet', 'Signature Mariner Bracelet', 'Bracelets', NULL, 0, 'assets/images/Signature-Mariner-Bracelet.jpg', '', true),
('iyara-photo-silver-rouge-vine-bracelet', 'Silver Rouge Vine Bracelet', 'Bracelets', NULL, 0, 'assets/images/Silver-Rouge-Vine-Bracelet.jpg', '', true),
('iyara-photo-solitaire-snake-chain-necklace', 'Solitaire Snake Chain Necklace', 'Pendant Necklaces', NULL, 0, 'assets/images/Solitaire-Snake-Chain-Necklace.jpg', '', true),
('iyara-photo-trinity-crystal-belt-bangle', 'Trinity Crystal Belt Bangle', 'Bracelets', NULL, 0, 'assets/images/Trinity-Crystal-Belt-Bangle.jpg', '', true),
('iyara-photo-verde-marble-oval-watch', 'Verde Marble Oval Watch', 'Watches', NULL, 0, 'assets/images/Verde-Marble-Oval-Watch.jpg', '', true)
on conflict (id) do nothing;

commit;

select category, count(*) as products
from public.products
where id like 'iyara-photo-%'
group by category
order by category;
