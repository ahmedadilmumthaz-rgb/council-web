-- CreateEnum
CREATE TYPE "ReportType" AS ENUM ('six_monthly', 'annual', 'development_plan', 'wdc', 'lga', 'project_progress', 'other');

-- CreateTable
CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "type" "ReportType" NOT NULL DEFAULT 'other',
    "period_start" DATE NOT NULL,
    "period_end" DATE,
    "summary_en" TEXT NOT NULL DEFAULT '',
    "summary_dv" TEXT NOT NULL DEFAULT '',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file" TEXT,
    "file_name" TEXT,
    "mime_type" TEXT,
    "size" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reports_is_published_published_date_idx" ON "reports"("is_published", "published_date" DESC);

-- CreateIndex
CREATE INDEX "reports_type_idx" ON "reports"("type");
