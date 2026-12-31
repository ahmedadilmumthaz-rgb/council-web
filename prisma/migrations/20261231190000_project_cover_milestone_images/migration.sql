-- Optional cover photo for a project and multiple photos attached to each milestone.
ALTER TABLE "projects" ADD COLUMN "cover_media_id" UUID;

CREATE TABLE "milestone_images" (
    "id" UUID NOT NULL,
    "milestone_id" UUID NOT NULL,
    "media_asset_id" UUID NOT NULL,
    "caption_en" TEXT NOT NULL DEFAULT '',
    "caption_dv" TEXT NOT NULL DEFAULT '',
    "alt_text" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestone_images_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "projects_cover_media_id_idx" ON "projects"("cover_media_id");
CREATE UNIQUE INDEX "milestone_images_milestone_id_media_asset_id_key" ON "milestone_images"("milestone_id", "media_asset_id");
CREATE INDEX "milestone_images_milestone_id_sort_order_idx" ON "milestone_images"("milestone_id", "sort_order");

ALTER TABLE "projects" ADD CONSTRAINT "projects_cover_media_id_fkey" FOREIGN KEY ("cover_media_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "milestone_images" ADD CONSTRAINT "milestone_images_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "milestone_images" ADD CONSTRAINT "milestone_images_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
