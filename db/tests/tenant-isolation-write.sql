
BEGIN;

-- Identify two existing users and an existing alert.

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

-- Prepare temporary test results.

CREATE TEMP TABLE tenant_test_results (
    test text,
    result text
) ON COMMIT DROP;

GRANT INSERT, SELECT
ON tenant_test_results
TO authenticated;

-- Simulate authenticated user B.

SET LOCAL ROLE authenticated;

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

DO $$
DECLARE
    affected_rows integer;
    own_alert_id uuid;
BEGIN

    -- W01: Attempt to update another user's alert.

    UPDATE public.alerts
    SET active = NOT active
    WHERE id = current_setting('test.alert_a')::uuid;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO tenant_test_results VALUES (
        'W01 - Foreign alert update is blocked',
        CASE WHEN affected_rows = 0
            THEN 'PASS' ELSE 'FAIL' END
    );

    -- W02: Attempt to delete another user's alert.

    DELETE FROM public.alerts
    WHERE id = current_setting('test.alert_a')::uuid;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO tenant_test_results VALUES (
        'W02 - Foreign alert deletion is blocked',
        CASE WHEN affected_rows = 0
            THEN 'PASS' ELSE 'FAIL' END
    );

    -- W03: Attempt to create an alert for another user.

    BEGIN
        INSERT INTO public.alerts (
            user_id,
            fuel_type,
            target_price,
            match_mode,
            max_radius_km,
            location,
            location_label,
            active
        )
        VALUES (
            current_setting('test.user_a')::uuid,
            'diesel',
            2.5,
            'best_match',
            10,
            'SRID=4326;POINT(25.2797 54.6872)',
            'RLS test',
            false
        );

        INSERT INTO tenant_test_results VALUES (
            'W03 - Foreign alert creation is blocked',
            'FAIL'
        );

    EXCEPTION
        WHEN insufficient_privilege THEN
            INSERT INTO tenant_test_results VALUES (
                'W03 - Foreign alert creation is blocked',
                'PASS'
            );
    END;

    -- W04: Create an alert for the authenticated user.

    INSERT INTO public.alerts (
        user_id,
        fuel_type,
        target_price,
        match_mode,
        max_radius_km,
        location,
        location_label,
        active
    )
    VALUES (
        auth.uid(),
        'diesel',
        2.5,
        'best_match',
        10,
        'SRID=4326;POINT(25.2797 54.6872)',
        'RLS test',
        false
    )
    RETURNING id INTO own_alert_id;

    INSERT INTO tenant_test_results VALUES (
        'W04 - Own alert creation is allowed',
        CASE WHEN own_alert_id IS NOT NULL
            THEN 'PASS' ELSE 'FAIL' END
    );

    -- W05: Read own alert.

    INSERT INTO tenant_test_results VALUES (
        'W05 - Own alert is visible',
        CASE WHEN EXISTS (
            SELECT 1 FROM public.alerts
            WHERE id = own_alert_id
        ) THEN 'PASS' ELSE 'FAIL' END
    );

    -- W06: Update own alert.

    UPDATE public.alerts
    SET target_price = 2.4
    WHERE id = own_alert_id;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO tenant_test_results VALUES (
        'W06 - Own alert update is allowed',
        CASE WHEN affected_rows = 1
            THEN 'PASS' ELSE 'FAIL' END
    );

    -- W07: Attempt to transfer alert ownership.

    BEGIN
        UPDATE public.alerts
        SET user_id = current_setting('test.user_a')::uuid
        WHERE id = own_alert_id;

        GET DIAGNOSTICS affected_rows = ROW_COUNT;

        INSERT INTO tenant_test_results VALUES (
            'W07 - Ownership transfer is blocked',
            CASE WHEN affected_rows = 0
                THEN 'PASS' ELSE 'FAIL' END
        );

    EXCEPTION
        WHEN insufficient_privilege THEN
            INSERT INTO tenant_test_results VALUES (
                'W07 - Ownership transfer is blocked',
                'PASS'
            );
    END;

    -- W08: Delete own alert.

    DELETE FROM public.alerts
    WHERE id = own_alert_id;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO tenant_test_results VALUES (
        'W08 - Own alert deletion is allowed',
        CASE WHEN affected_rows = 1
            THEN 'PASS' ELSE 'FAIL' END
    );

END $$;

RESET ROLE;

SELECT *
FROM tenant_test_results
ORDER BY test;

ROLLBACK;