BEGIN;

CREATE TABLE public.user_preferences (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    price_weight integer NOT NULL DEFAULT 60
        CHECK (price_weight BETWEEN 0 AND 100),

    distance_weight integer NOT NULL DEFAULT 30
        CHECK (distance_weight BETWEEN 0 AND 100),

    freshness_weight integer NOT NULL DEFAULT 10
        CHECK (freshness_weight BETWEEN 0 AND 100),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT valid_weights_sum CHECK (
        price_weight + distance_weight + freshness_weight = 100
    )
);

ALTER TABLE public.user_preferences
    ENABLE ROW LEVEL SECURITY;

CREATE POLICY preferences_select_own
ON public.user_preferences
FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE POLICY preferences_insert_own
ON public.user_preferences
FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY preferences_update_own
ON public.user_preferences
FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

REVOKE ALL ON TABLE public.user_preferences
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.user_preferences
TO authenticated;

COMMIT;