-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PublicationCategory" AS ENUM ('law', 'regulation', 'guideline');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('in_force', 'amended', 'repealed', 'open_consultation', 'draft');

-- CreateEnum
CREATE TYPE "ProjectSector" AS ENUM ('transport', 'energy', 'water', 'education', 'health', 'public_buildings', 'digital');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('on_track', 'delayed', 'completed', 'at_risk');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('complete', 'in_progress', 'not_started', 'delayed');

-- CreateTable
CREATE TABLE "publications" (
    "id" UUID NOT NULL,
    "doc_number" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "category" "PublicationCategory" NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'in_force',
    "summary_en" TEXT NOT NULL DEFAULT '',
    "summary_dv" TEXT NOT NULL DEFAULT '',
    "body_en" TEXT NOT NULL DEFAULT '',
    "body_dv" TEXT NOT NULL DEFAULT '',
    "published_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_date" DATE,
    "tags_en" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags_dv" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "sector" "ProjectSector" NOT NULL,
    "district_en" TEXT NOT NULL DEFAULT '',
    "district_dv" TEXT NOT NULL DEFAULT '',
    "contractor_en" TEXT NOT NULL DEFAULT '',
    "contractor_dv" TEXT NOT NULL DEFAULT '',
    "award_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "award_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" DATE,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "status" "ProjectStatus" NOT NULL DEFAULT 'on_track',
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "status" "MilestoneStatus" NOT NULL DEFAULT 'not_started',
    "due_date" DATE,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "publications_doc_number_key" ON "publications"("doc_number");

-- CreateIndex
CREATE INDEX "publications_category_idx" ON "publications"("category");

-- CreateIndex
CREATE INDEX "publications_status_idx" ON "publications"("status");

-- CreateIndex
CREATE INDEX "publications_published_date_idx" ON "publications"("published_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "projects_reference_key" ON "projects"("reference");

-- CreateIndex
CREATE INDEX "projects_sector_idx" ON "projects"("sector");

-- CreateIndex
CREATE INDEX "projects_status_idx" ON "projects"("status");

-- CreateIndex
CREATE INDEX "milestones_project_id_sort_order_idx" ON "milestones"("project_id", "sort_order");

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

