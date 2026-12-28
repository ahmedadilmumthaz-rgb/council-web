-- CreateEnum
CREATE TYPE "AnnouncementType" AS ENUM ('general', 'announcement', 'notices', 'press_releases', 'for_rent', 'seeking_to_rent', 'tournaments', 'procurement_tender');

-- AlterEnum
ALTER TYPE "PublicationCategory" ADD VALUE 'announcement';

-- AlterTable
ALTER TABLE "registration_forms" ADD COLUMN     "announcement_id" UUID;

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "announcement_number" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "type" "AnnouncementType" NOT NULL,
    "summary_en" TEXT NOT NULL DEFAULT '',
    "summary_dv" TEXT NOT NULL DEFAULT '',
    "body_en" TEXT NOT NULL DEFAULT '',
    "body_dv" TEXT NOT NULL DEFAULT '',
    "published_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline" TIMESTAMPTZ(6),
    "registration_deadline" TIMESTAMPTZ(6),
    "tags_en" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags_dv" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_attachments" (
    "id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "announcements_announcement_number_key" ON "announcements"("announcement_number");

-- CreateIndex
CREATE INDEX "announcements_type_idx" ON "announcements"("type");

-- CreateIndex
CREATE INDEX "announcements_published_date_idx" ON "announcements"("published_date" DESC);

-- CreateIndex
CREATE INDEX "announcement_attachments_announcement_id_sort_order_idx" ON "announcement_attachments"("announcement_id", "sort_order");

-- CreateIndex
CREATE INDEX "registration_forms_announcement_id_idx" ON "registration_forms"("announcement_id");

-- AddForeignKey
ALTER TABLE "registration_forms" ADD CONSTRAINT "registration_forms_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_attachments" ADD CONSTRAINT "announcement_attachments_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
