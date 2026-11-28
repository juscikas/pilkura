BEGIN;

ALTER TABLE public.telegram_links
ADD CONSTRAINT telegram_links_link_token_unique
UNIQUE (link_token);

COMMIT;