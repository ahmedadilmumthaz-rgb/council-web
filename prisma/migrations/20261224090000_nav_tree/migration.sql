-- AlterTable
ALTER TABLE "nav_items" ADD COLUMN "item_key" TEXT,
ADD COLUMN "is_group" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "parent_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "nav_items_item_key_key" ON "nav_items"("item_key");

-- AddForeignKey
ALTER TABLE "nav_items" ADD CONSTRAINT "nav_items_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "nav_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
