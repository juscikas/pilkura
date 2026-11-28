
BEGIN;

SELECT set_config(
    'test.user_a',
    (SELECT user_id::text FROM public.alerts LIMIT 1),
    true
);

SELECT set_config(
    'test.alert_a',
    (
        SELECT id::text
        FROM public.alerts
        WHERE user_id::text = current_setting('test.user_a')
        LIMIT 1
    ),
    true
);

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    current_setting('test.user_a'),
    true
);

SELECT set_config(
    'request.jwt.claims',
    json_build_object(
        'sub', current_setting('test.user_a'),
        'role', 'authenticated'
    )::text,
    true
);

SELECT
    'A01 - Own alert is visible' AS test,
    CASE WHEN EXISTS (
        SELECT 1 FROM public.alerts
        WHERE id::text = current_setting('test.alert_a')
    ) THEN 'PASS' ELSE 'FAIL' END AS result

UNION ALL

SELECT
    'A02 - No foreign alerts',
    CASE WHEN NOT EXISTS (
        SELECT 1 FROM public.alerts
        WHERE user_id <> auth.uid()
    ) THEN 'PASS' ELSE 'FAIL' END

UNION ALL

SELECT
    'A03 - No foreign Telegram links',
    CASE WHEN NOT EXISTS (
        SELECT 1 FROM public.telegram_links
        WHERE user_id <> auth.uid()
    ) THEN 'PASS' ELSE 'FAIL' END

UNION ALL

SELECT
    'A04 - Own notification history is visible',
    CASE WHEN EXISTS (
        SELECT 1 FROM public.notifications_log
        WHERE alert_id::text = current_setting('test.alert_a')
    ) THEN 'PASS' ELSE 'FAIL' END

UNION ALL

SELECT
    'A05 - Own Telegram link is visible',
    CASE WHEN EXISTS (
        SELECT 1 FROM public.telegram_links
        WHERE user_id = auth.uid()
    ) THEN 'PASS' ELSE 'FAIL' END;

RESET ROLE;

ROLLBACK;