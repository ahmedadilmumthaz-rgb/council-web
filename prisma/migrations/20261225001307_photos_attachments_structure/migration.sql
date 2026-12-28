-- AlterTable
ALTER TABLE "people" ADD COLUMN     "photo_file" TEXT;

-- CreateTable
CREATE TABLE "sitting_attachments" (
    "id" UUID NOT NULL,
    "sitting_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sitting_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_units" (
    "id" UUID NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_dv" TEXT NOT NULL,
    "role_en" TEXT NOT NULL DEFAULT '',
    "role_dv" TEXT NOT NULL DEFAULT '',
    "parent_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sitting_attachments_sitting_id_sort_order_idx" ON "sitting_attachments"("sitting_id", "sort_order");

-- CreateIndex
CREATE INDEX "org_units_parent_id_sort_order_idx" ON "org_units"("parent_id", "sort_order");

-- AddForeignKey
ALTER TABLE "sitting_attachments" ADD CONSTRAINT "sitting_attachments_sitting_id_fkey" FOREIGN KEY ("sitting_id") REFERENCES "sittings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
