-- CreateEnum
CREATE TYPE "OrganisationVersionStatus" AS ENUM ('draft', 'submitted', 'changes_requested', 'published', 'archived');

-- CreateTable
CREATE TABLE "organisation_units" (
    "id" UUID NOT NULL,
    "code" TEXT,
    "name_en" TEXT NOT NULL,
    "name_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'department',
    "parent_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organisation_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisation_positions" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "code" TEXT,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'officer',
    "is_leadership" BOOLEAN NOT NULL DEFAULT false,
    "reports_to_position_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organisation_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position_assignments" (
    "id" UUID NOT NULL,
    "position_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "assignment_type" TEXT NOT NULL DEFAULT 'permanent',
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "position_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisation_versions" (
    "id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title_en" TEXT NOT NULL DEFAULT '',
    "title_dv" TEXT NOT NULL DEFAULT '',
    "status" "OrganisationVersionStatus" NOT NULL DEFAULT 'draft',
    "snapshot" JSONB,
    "change_summary" TEXT NOT NULL DEFAULT '',
    "created_by_name" TEXT NOT NULL DEFAULT '',
    "submitted_at" TIMESTAMPTZ(6),
    "submitted_by_name" TEXT NOT NULL DEFAULT '',
    "approved_at" TIMESTAMPTZ(6),
    "approved_by_name" TEXT NOT NULL DEFAULT '',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organisation_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organisation_units_code_key" ON "organisation_units"("code");
CREATE INDEX "organisation_units_parent_id_sort_order_idx" ON "organisation_units"("parent_id", "sort_order");
CREATE UNIQUE INDEX "organisation_positions_code_key" ON "organisation_positions"("code");
CREATE INDEX "organisation_positions_unit_id_sort_order_idx" ON "organisation_positions"("unit_id", "sort_order");
CREATE INDEX "organisation_positions_reports_to_position_id_idx" ON "organisation_positions"("reports_to_position_id");
CREATE INDEX "position_assignments_position_id_is_current_idx" ON "position_assignments"("position_id", "is_current");
CREATE INDEX "position_assignments_person_id_is_current_idx" ON "position_assignments"("person_id", "is_current");
CREATE UNIQUE INDEX "organisation_versions_version_number_key" ON "organisation_versions"("version_number");
CREATE INDEX "organisation_versions_status_idx" ON "organisation_versions"("status");
CREATE INDEX "organisation_versions_published_at_idx" ON "organisation_versions"("published_at");

-- One current holder per position (vacant positions simply have no current row).
CREATE UNIQUE INDEX "position_assignments_one_current_per_position"
    ON "position_assignments"("position_id") WHERE "is_current" = true;

-- AddForeignKey
ALTER TABLE "organisation_units" ADD CONSTRAINT "organisation_units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "organisation_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organisation_positions" ADD CONSTRAINT "organisation_positions_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "organisation_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organisation_positions" ADD CONSTRAINT "organisation_positions_reports_to_position_id_fkey" FOREIGN KEY ("reports_to_position_id") REFERENCES "organisation_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "organisation_positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
