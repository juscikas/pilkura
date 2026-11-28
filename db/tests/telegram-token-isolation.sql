BEGIN;

CREATE TEMP TABLE telegram_test_results (
    test text,
    result text
) ON COMMIT DROP;

DO $$
DECLARE
    test_user_id uuid;
    original_token uuid;
    rotated_token uuid;
    affected_rows integer;
BEGIN
    SELECT user_id, link_token
    INTO test_user_id, original_token
    FROM public.telegram_links
    WHERE chat_id IS NULL
    LIMIT 1;

    IF test_user_id IS NULL THEN
        RAISE EXCEPTION
            'No pending Telegram link available for testing';
    END IF;

    UPDATE public.telegram_links
    SET
        chat_id = 123456789,
        linked_at = now(),
        link_token = gen_random_uuid()
    WHERE link_token = original_token
        AND chat_id IS NULL;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO telegram_test_results VALUES (
        'T01 - Pending token can be used',
        CASE WHEN affected_rows = 1
            THEN 'PASS' ELSE 'FAIL' END
    );

    SELECT link_token
    INTO rotated_token
    FROM public.telegram_links
    WHERE user_id = test_user_id;

    INSERT INTO telegram_test_results VALUES (
        'T02 - Token is rotated after linking',
        CASE WHEN rotated_token <> original_token
            THEN 'PASS' ELSE 'FAIL' END
    );

    UPDATE public.telegram_links
    SET
        chat_id = 987654321,
        linked_at = now(),
        link_token = gen_random_uuid()
    WHERE link_token = original_token
        AND chat_id IS NULL;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO telegram_test_results VALUES (
        'T03 - Original token cannot be reused',
        CASE WHEN affected_rows = 0
            THEN 'PASS' ELSE 'FAIL' END
    );

    UPDATE public.telegram_links
    SET
        chat_id = 987654321,
        linked_at = now(),
        link_token = gen_random_uuid()
    WHERE link_token = rotated_token
        AND chat_id IS NULL;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    INSERT INTO telegram_test_results VALUES (
        'T04 - Linked account cannot be overwritten',
        CASE WHEN affected_rows = 0
            THEN 'PASS' ELSE 'FAIL' END
    );

    INSERT INTO telegram_test_results VALUES (
        'T05 - Original chat association is preserved',
        CASE WHEN EXISTS (
            SELECT 1
            FROM public.telegram_links
            WHERE user_id = test_user_id
                AND chat_id = 123456789
        ) THEN 'PASS' ELSE 'FAIL' END
    );

END $$;

SELECT *
FROM telegram_test_results
ORDER BY test;

ROLLBACK;