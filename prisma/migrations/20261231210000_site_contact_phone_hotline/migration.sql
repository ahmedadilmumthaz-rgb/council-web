-- Contact number and optional hotline shown in the site footer / contact details.
ALTER TABLE "site_settings" ADD COLUMN "phone" TEXT;
ALTER TABLE "site_settings" ADD COLUMN "hotline" TEXT;
