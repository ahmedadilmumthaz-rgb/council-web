-- CreateTable
CREATE TABLE "page_heroes" (
    "page" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'none',
    "media_asset_id" UUID,
    "video_url" TEXT NOT NULL DEFAULT '',
    "height" TEXT NOT NULL DEFAULT 'default',
    "background" TEXT NOT NULL DEFAULT '',
    "text_color" TEXT NOT NULL DEFAULT '',
    "overlay_color" TEXT NOT NULL DEFAULT '#0c1f2a',
    "overlay_opacity" INTEGER NOT NULL DEFAULT 65,
    "focal_x" INTEGER NOT NULL DEFAULT 50,
    "focal_y" INTEGER NOT NULL DEFAULT 50,
    "title_en" TEXT NOT NULL DEFAULT '',
    "title_dv" TEXT NOT NULL DEFAULT '',
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "page_heroes_pkey" PRIMARY KEY ("page")
);

-- AddForeignKey
ALTER TABLE "page_heroes" ADD CONSTRAINT "page_heroes_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
