
BEGIN;


REVOKE TRUNCATE, TRIGGER, REFERENCES
ON TABLE
    public.alerts,
    public.notifications_log,
    public.telegram_links,
    public.stations,
    public.station_prices,
    public.municipalities,
    public.cron_heartbeats,
    public.lea_reminder_log
FROM PUBLIC, anon, authenticated;


REVOKE INSERT, UPDATE, DELETE,
       TRUNCATE, TRIGGER, REFERENCES
ON TABLE public.current_prices
FROM PUBLIC, anon, authenticated;


REVOKE INSERT
ON TABLE public.telegram_links
FROM PUBLIC, anon, authenticated;

REVOKE INSERT (
    user_id,
    link_token,
    chat_id,
    linked_at,
    created_at
)
ON TABLE public.telegram_links
FROM PUBLIC, anon, authenticated;

GRANT INSERT (user_id)
ON TABLE public.telegram_links
TO authenticated;


REVOKE INSERT, UPDATE, DELETE
ON TABLE public.notifications_log
FROM PUBLIC, anon, authenticated;

-- PostGIS objects are owned by supabase_admin.
-- Their privileges require separate administrative remediation.

COMMIT;
