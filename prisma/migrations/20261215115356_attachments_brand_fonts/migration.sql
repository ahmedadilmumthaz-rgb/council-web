-- CreateEnum
CREATE TYPE "FontSlot" AS ENUM ('title', 'subtitle', 'heading', 'body', 'dhivehi');

-- CreateTable
CREATE TABLE "publication_attachments" (
    "id" UUID NOT NULL,
    "publication_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publication_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_fonts" (
    "id" UUID NOT NULL,
    "slot" "FontSlot" NOT NULL,
    "name" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "site_fonts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "publication_attachments_publication_id_sort_order_idx" ON "publication_attachments"("publication_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "site_fonts_slot_key" ON "site_fonts"("slot");

-- AddForeignKey
ALTER TABLE "publication_attachments" ADD CONSTRAINT "publication_attachments_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing Dhivehi font as the dhivehi slot (if configured).
INSERT INTO "site_fonts" ("id", "slot", "name", "file", "format", "updated_at")
SELECT gen_random_uuid(), 'dhivehi'::"FontSlot", COALESCE("dhivehi_font_name", 'Custom Dhivehi font'), "dhivehi_font_file", COALESCE("dhivehi_font_format", 'truetype'), NOW()
FROM "site_settings"
WHERE id = 'site' AND "dhivehi_font_file" IS NOT NULL
ON CONFLICT ("slot") DO NOTHING;
