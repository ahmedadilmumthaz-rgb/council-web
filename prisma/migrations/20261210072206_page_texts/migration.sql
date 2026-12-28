-- CreateEnum
CREATE TYPE "PageKey" AS ENUM ('home', 'about');

-- CreateTable
CREATE TABLE "page_texts" (
    "id" UUID NOT NULL,
    "page" "PageKey" NOT NULL,
    "key" TEXT NOT NULL,
    "value_en" TEXT NOT NULL,
    "value_dv" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "page_texts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "page_texts_page_key_key" ON "page_texts"("page", "key");
