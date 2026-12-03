BEGIN;

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    'a882611a-8b4d-4983-87f7-ce712d3444cb',
    true
);

WITH foreign_update AS (
    UPDATE public.user_preferences
    SET price_weight = 60,
        distance_weight = 30,
        freshness_weight = 10
    WHERE user_id = '3e6ce4ae-ef11-40b7-8420-902ca4940f2d'
    RETURNING user_id
),
own_update AS (
    UPDATE public.user_preferences
    SET price_weight = 60,
        distance_weight = 30,
        freshness_weight = 10
    WHERE user_id = 'a882611a-8b4d-4983-87f7-ce712d3444cb'
    RETURNING user_id
)
SELECT
    'P01: Own preferences' AS test,
    COUNT(*) = 1 AS passed
FROM public.user_preferences
WHERE user_id = 'a882611a-8b4d-4983-87f7-ce712d3444cb'

UNION ALL

SELECT
    'P02: Foreign preferences hidden',
    COUNT(*) = 0
FROM public.user_preferences
WHERE user_id = '3e6ce4ae-ef11-40b7-8420-902ca4940f2d'

UNION ALL

SELECT
    'P03: Foreign update blocked',
    COUNT(*) = 0
FROM foreign_update

UNION ALL

SELECT
    'P04: Own update allowed',
    COUNT(*) = 1
FROM own_update

ORDER BY test;

ROLLBACK;