-- Position groups and individual post slots. Existing positions are preserved
-- as one-slot groups; their ids are reused for the new group so reporting lines
-- (reports_to_position_id -> reports_to_group_id) and assignments keep working.

-- CreateTable
CREATE TABLE "organisation_position_groups" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "code" TEXT,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'officer',
    "is_leadership" BOOLEAN NOT NULL DEFAULT false,
    "counts_in_establishment" BOOLEAN NOT NULL DEFAULT true,
    "grade_range" TEXT NOT NULL DEFAULT '',
    "employment_type" TEXT NOT NULL DEFAULT 'permanent',
    "reports_to_group_id" UUID,
    "effective_from" DATE,
    "effective_to" DATE,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organisation_position_groups_pkey" PRIMARY KEY ("id")
);

-- Backfill one group per existing position (group id reuses the position id).
INSERT INTO "organisation_position_groups" (
    "id", "unit_id", "code", "title_en", "title_dv", "description_en", "description_dv",
    "category", "is_leadership", "counts_in_establishment", "grade_range", "employment_type",
    "reports_to_group_id", "sort_order", "is_active", "created_at", "updated_at"
)
SELECT
    p."id", p."unit_id", p."code", p."title_en", p."title_dv", p."description_en", p."description_dv",
    p."category", p."is_leadership", true, '', 'permanent',
    p."reports_to_position_id", p."sort_order", p."is_active", p."created_at", CURRENT_TIMESTAMP
FROM "organisation_positions" p;

-- Add the slot columns to the existing positions table.
ALTER TABLE "organisation_positions"
    ADD COLUMN "group_id" UUID,
    ADD COLUMN "post_number" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "grade" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "employment_type" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "effective_from" DATE,
    ADD COLUMN "effective_to" DATE;

UPDATE "organisation_positions" SET "group_id" = "id";

ALTER TABLE "organisation_positions" ALTER COLUMN "group_id" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "organisation_position_groups_code_key" ON "organisation_position_groups"("code");
CREATE INDEX "organisation_position_groups_unit_id_sort_order_idx" ON "organisation_position_groups"("unit_id", "sort_order");
CREATE INDEX "organisation_position_groups_reports_to_group_id_idx" ON "organisation_position_groups"("reports_to_group_id");
CREATE UNIQUE INDEX "organisation_positions_group_id_post_number_key" ON "organisation_positions"("group_id", "post_number");

-- AddForeignKey
ALTER TABLE "organisation_position_groups" ADD CONSTRAINT "organisation_position_groups_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "organisation_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organisation_position_groups" ADD CONSTRAINT "organisation_position_groups_reports_to_group_id_fkey" FOREIGN KEY ("reports_to_group_id") REFERENCES "organisation_position_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organisation_positions" ADD CONSTRAINT "organisation_positions_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "organisation_position_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
