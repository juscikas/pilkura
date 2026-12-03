BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_lea_prices_unique
ON public.station_prices (
    station_id,
    fuel_type,
    reported_at
)
WHERE source = 'lea';

COMMIT;