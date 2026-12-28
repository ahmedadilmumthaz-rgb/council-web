-- CreateTable
CREATE TABLE "services" (
    "id" UUID NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "eligibility_en" TEXT NOT NULL DEFAULT '',
    "eligibility_dv" TEXT NOT NULL DEFAULT '',
    "required_documents_en" TEXT NOT NULL DEFAULT '',
    "required_documents_dv" TEXT NOT NULL DEFAULT '',
    "procedure_en" TEXT NOT NULL DEFAULT '',
    "procedure_dv" TEXT NOT NULL DEFAULT '',
    "fees_en" TEXT NOT NULL DEFAULT '',
    "fees_dv" TEXT NOT NULL DEFAULT '',
    "processing_time_en" TEXT NOT NULL DEFAULT '',
    "processing_time_dv" TEXT NOT NULL DEFAULT '',
    "department_en" TEXT NOT NULL DEFAULT '',
    "department_dv" TEXT NOT NULL DEFAULT '',
    "contact_email" TEXT NOT NULL DEFAULT '',
    "contact_phone" TEXT NOT NULL DEFAULT '',
    "online_url" TEXT NOT NULL DEFAULT '',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "services_is_published_sort_order_idx" ON "services"("is_published", "sort_order");
