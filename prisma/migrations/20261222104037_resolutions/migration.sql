-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('draft', 'approved', 'implemented', 'deferred', 'cancelled');

-- CreateTable
CREATE TABLE "resolutions" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "sitting_id" UUID,
    "agenda_item_id" UUID,
    "decision_date" DATE NOT NULL,
    "status" "ResolutionStatus" NOT NULL DEFAULT 'draft',
    "responsible_en" TEXT NOT NULL DEFAULT '',
    "responsible_dv" TEXT NOT NULL DEFAULT '',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "resolutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resolution_updates" (
    "id" UUID NOT NULL,
    "resolution_id" UUID NOT NULL,
    "note_en" TEXT NOT NULL,
    "note_dv" TEXT NOT NULL,
    "update_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resolution_updates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resolutions_reference_key" ON "resolutions"("reference");

-- CreateIndex
CREATE INDEX "resolutions_sitting_id_idx" ON "resolutions"("sitting_id");

-- CreateIndex
CREATE INDEX "resolutions_is_public_decision_date_idx" ON "resolutions"("is_public", "decision_date" DESC);

-- CreateIndex
CREATE INDEX "resolution_updates_resolution_id_update_date_idx" ON "resolution_updates"("resolution_id", "update_date");

-- AddForeignKey
ALTER TABLE "resolutions" ADD CONSTRAINT "resolutions_sitting_id_fkey" FOREIGN KEY ("sitting_id") REFERENCES "sittings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolutions" ADD CONSTRAINT "resolutions_agenda_item_id_fkey" FOREIGN KEY ("agenda_item_id") REFERENCES "sitting_agenda_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolution_updates" ADD CONSTRAINT "resolution_updates_resolution_id_fkey" FOREIGN KEY ("resolution_id") REFERENCES "resolutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
