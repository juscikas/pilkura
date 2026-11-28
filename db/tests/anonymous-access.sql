
BEGIN;

CREATE TEMP TABLE anonymous_test_results (
    test text,
    result text
) ON COMMIT DROP;

GRANT INSERT, SELECT
ON anonymous_test_results
TO anon;

SET LOCAL ROLE anon;

SELECT set_config(
    'request.jwt.claim.sub',
    '',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"role":"anon"}',
    true
);

DO $$
BEGIN

    INSERT INTO anonymous_test_results VALUES (
        'N01 - Public stations are visible',
        CASE WHEN EXISTS (
            SELECT 1 FROM public.stations
        ) THEN 'PASS' ELSE 'FAIL' END
    );

    INSERT INTO anonymous_test_results VALUES (
        'N02 - Public fuel prices are visible',
        CASE WHEN EXISTS (
            SELECT 1 FROM public.current_prices
        ) THEN 'PASS' ELSE 'FAIL' END
    );

    BEGIN
        INSERT INTO anonymous_test_results VALUES (
            'N03 - Private alerts are hidden',
            CASE WHEN NOT EXISTS (
                SELECT 1 FROM public.alerts
            ) THEN 'PASS' ELSE 'FAIL' END
        );
    EXCEPTION
        WHEN insufficient_privilege THEN
            INSERT INTO anonymous_test_results VALUES (
                'N03 - Private alerts are hidden',
                'PASS'
            );
    END;

    BEGIN
        INSERT INTO anonymous_test_results VALUES (
            'N04 - Telegram links are hidden',
            CASE WHEN NOT EXISTS (
                SELECT 1 FROM public.telegram_links
            ) THEN 'PASS' ELSE 'FAIL' END
        );
    EXCEPTION
        WHEN insufficient_privilege THEN
            INSERT INTO anonymous_test_results VALUES (
                'N04 - Telegram links are hidden',
                'PASS'
            );
    END;

    BEGIN
        INSERT INTO anonymous_test_results VALUES (
            'N05 - Notification history is hidden',
            CASE WHEN NOT EXISTS (
                SELECT 1 FROM public.notifications_log
            ) THEN 'PASS' ELSE 'FAIL' END
        );
    EXCEPTION
        WHEN insufficient_privilege THEN
            INSERT INTO anonymous_test_results VALUES (
                'N05 - Notification history is hidden',
                'PASS'
            );
    END;

    INSERT INTO anonymous_test_results VALUES (
        'N06 - Private recommendation RPC is blocked',
        CASE WHEN NOT has_function_privilege(
            current_user,
            'public.get_alert_candidates_v2(uuid)',
            'EXECUTE'
        ) THEN 'PASS' ELSE 'FAIL' END
    );

    INSERT INTO anonymous_test_results VALUES (
        'N07 - Public recommendation RPC is available',
        CASE WHEN EXISTS (
            SELECT 1
            FROM public.get_cheapest_stations(5)
        ) THEN 'PASS' ELSE 'FAIL' END
    );

END $$;

RESET ROLE;

SELECT *
FROM anonymous_test_results
ORDER BY test;

ROLLBACK;