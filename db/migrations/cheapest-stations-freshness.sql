
-- Exclude outdated fuel prices from homepage recommendations.
-- Only prices reported within the last 7 days are eligible.
-- Historical prices remain unchanged.

CREATE OR REPLACE FUNCTION public.get_cheapest_stations(
    p_limit integer DEFAULT 5
)
RETURNS TABLE(
    fuel_type text,
    company text,
    address text,
    municipality text,
    price numeric,
    reported_at timestamp with time zone
)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
    select fuel_type, company, address, municipality, price, reported_at
    from (
        select
            cp.fuel_type,
            s.company,
            s.address,
            s.municipality,
            cp.price,
            cp.reported_at,
            row_number() over (
                partition by cp.fuel_type
                order by cp.price asc
            ) as rn
        from current_prices cp
        join stations s on s.id = cp.station_id
        where cp.reported_at >= now() - interval '7 days'
    ) ranked
    where rn <= p_limit
    order by fuel_type, price asc;
$function$;