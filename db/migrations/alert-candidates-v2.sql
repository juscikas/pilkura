
BEGIN;

CREATE OR REPLACE FUNCTION public.get_alert_candidates_v2(
    p_alert_id uuid
)
RETURNS TABLE (
    alert_id uuid,
    user_id uuid,
    match_mode text,
    fuel_type text,
    target_price numeric,
    station_id uuid,
    company text,
    address text,
    municipality text,
    price numeric,
    distance_km double precision,
    reported_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
    SELECT
        a.id AS alert_id,
        a.user_id,
        a.match_mode,
        a.fuel_type,
        a.target_price,
        s.id AS station_id,
        s.company,
        s.address,
        s.municipality,
        cp.price,
        st_distance(a.location, s.location) / 1000.0
            AS distance_km,
        cp.reported_at
    FROM alerts a
    JOIN stations s
        ON st_dwithin(
            a.location,
            s.location,
            a.max_radius_km * 1000
        )
    JOIN current_prices cp
        ON cp.station_id = s.id
        AND cp.fuel_type = a.fuel_type
    WHERE a.id = p_alert_id
        AND a.user_id = auth.uid()
        AND a.active = true
        AND cp.price <= a.target_price
        AND cp.price > 0
        AND cp.reported_at >= now() - interval '7 days'
        AND cp.reported_at <= now()
        AND (a.brand IS NULL OR s.company = a.brand);
$function$;

REVOKE ALL ON FUNCTION
    public.get_alert_candidates_v2(uuid)
FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION
    public.get_alert_candidates_v2(uuid)
TO authenticated;

COMMIT;