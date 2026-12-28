-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "address_dv" TEXT,
ADD COLUMN     "address_en" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "hours_dv" TEXT,
ADD COLUMN     "hours_en" TEXT,
ADD COLUMN     "logo_file" TEXT,
ADD COLUMN     "logo_name" TEXT,
ADD COLUMN     "office_name_dv" TEXT,
ADD COLUMN     "office_name_en" TEXT,
ADD COLUMN     "site_name_dv" TEXT,
ADD COLUMN     "site_name_en" TEXT,
ADD COLUMN     "tagline_dv" TEXT,
ADD COLUMN     "tagline_en" TEXT;

-- CreateTable
CREATE TABLE "nav_items" (
    "id" UUID NOT NULL,
    "label_en" TEXT NOT NULL,
    "label_dv" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "external" BOOLEAN NOT NULL DEFAULT false,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "nav_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nav_items_sort_order_idx" ON "nav_items"("sort_order");
