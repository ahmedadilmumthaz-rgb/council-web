-- Font style settings are independent of uploaded font files so sizes and
-- line heights can be adjusted even when a slot uses the default typeface.
CREATE TABLE "site_font_styles" (
    "id" UUID NOT NULL,
    "slot" "FontSlot" NOT NULL,
    "size_percent" INTEGER NOT NULL DEFAULT 100,
    "line_height" DOUBLE PRECISION,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_font_styles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "site_font_styles_slot_key" ON "site_font_styles"("slot");

-- The earlier columns on site_fonts were only usable with an uploaded file.
ALTER TABLE "site_fonts" DROP COLUMN IF EXISTS "size_percent";
ALTER TABLE "site_fonts" DROP COLUMN IF EXISTS "line_height";
