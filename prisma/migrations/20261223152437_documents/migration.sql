-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('guideline', 'regulation', 'policy', 'council_publication', 'wdc_publication', 'form', 'circular', 'official_notice', 'manual', 'other');

-- CreateEnum
CREATE TYPE "DocumentVisibility" AS ENUM ('public', 'restricted', 'internal');

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "category" "DocumentCategory" NOT NULL DEFAULT 'other',
    "document_date" DATE NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "visibility" "DocumentVisibility" NOT NULL DEFAULT 'internal',
    "file" TEXT,
    "file_name" TEXT,
    "mime_type" TEXT,
    "size" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "documents_reference_key" ON "documents"("reference");

-- CreateIndex
CREATE INDEX "documents_visibility_document_date_idx" ON "documents"("visibility", "document_date" DESC);

-- CreateIndex
CREATE INDEX "documents_category_idx" ON "documents"("category");
