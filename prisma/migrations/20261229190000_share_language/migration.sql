-- Language used for social/messenger link previews. Dhivehi is the default.
ALTER TABLE "site_settings" ADD COLUMN "share_language" TEXT NOT NULL DEFAULT 'dv';
