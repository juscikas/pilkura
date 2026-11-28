
BEGIN;

SELECT set_config(
    'test.user_a',
    (SELECT user_id::text FROM public.alerts LIMIT 1),
    true
);

SELECT set_config(
    'test.user_b',
    (
        SELECT id::text
        FROM auth.users
        WHERE id::text <> current_setting('test.user_a')
        ORDER BY id
        LIMIT 1
    ),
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

CREATE TEMP TABLE rpc_test_results (
    test text,
    result text
) ON COMMIT DROP;

GRANT INSERT, SELECT
ON rpc_test_results
TO authenticated;

-- Authenticate as alert owner.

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

INSERT INTO rpc_test_results
SELECT
    'R01 - Owner receives recommendations',
    CASE WHEN COUNT(*) > 0
        THEN 'PASS' ELSE 'FAIL' END
FROM public.get_alert_candidates_v2(
    current_setting('test.alert_a')::uuid
);

INSERT INTO rpc_test_results
SELECT
    'R02 - Recommendations belong to owner',
    CASE WHEN COUNT(*) > 0
        AND bool_and(
            user_id = auth.uid()
            AND alert_id = current_setting('test.alert_a')::uuid
        )
        THEN 'PASS' ELSE 'FAIL' END
FROM public.get_alert_candidates_v2(
    current_setting('test.alert_a')::uuid
);

INSERT INTO rpc_test_results
SELECT
    'R03 - Recommendations respect target price',
    CASE WHEN COUNT(*) > 0
        AND bool_and(
            price > 0 AND price <= target_price
        )
        THEN 'PASS' ELSE 'FAIL' END
FROM public.get_alert_candidates_v2(
    current_setting('test.alert_a')::uuid
);

INSERT INTO rpc_test_results
SELECT
    'R04 - Recommendations contain fresh prices',
    CASE WHEN COUNT(*) > 0
        AND bool_and(
            reported_at IS NOT NULL
            AND reported_at >= now() - interval '7 days'
            AND reported_at <= now()
        )
        THEN 'PASS' ELSE 'FAIL' END
FROM public.get_alert_candidates_v2(
    current_setting('test.alert_a')::uuid
);

-- Authenticate as another user.

SELECT set_config(
    'request.jwt.claim.sub',
    current_setting('test.user_b'),
    true
);

SELECT set_config(
    'request.jwt.claims',
    json_build_object(
        'sub', current_setting('test.user_b'),
        'role', 'authenticated'
    )::text,
    true
);

INSERT INTO rpc_test_results
SELECT
    'R05 - Foreign user receives no recommendations',
    CASE WHEN COUNT(*) = 0
        THEN 'PASS' ELSE 'FAIL' END
FROM public.get_alert_candidates_v2(
    current_setting('test.alert_a')::uuid
);

RESET ROLE;

SELECT *
FROM rpc_test_results
ORDER BY test;

ROLLBACK;