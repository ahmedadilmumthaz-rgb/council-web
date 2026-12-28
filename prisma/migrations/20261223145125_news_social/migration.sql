-- CreateEnum
CREATE TYPE "NewsCategory" AS ENUM ('general', 'council', 'development', 'community', 'event', 'visit');

-- CreateEnum
CREATE TYPE "SocialPlatform" AS ENUM ('facebook', 'youtube', 'instagram', 'x', 'tiktok', 'linkedin', 'viber', 'whatsapp');

-- CreateTable
CREATE TABLE "news_articles" (
    "id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "summary_en" TEXT NOT NULL DEFAULT '',
    "summary_dv" TEXT NOT NULL DEFAULT '',
    "body_en" TEXT NOT NULL DEFAULT '',
    "body_dv" TEXT NOT NULL DEFAULT '',
    "category" "NewsCategory" NOT NULL DEFAULT 'general',
    "published_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "author" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "news_articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_links" (
    "id" UUID NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "url" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "social_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "news_articles_is_published_published_date_idx" ON "news_articles"("is_published", "published_date" DESC);

-- CreateIndex
CREATE INDEX "news_articles_category_idx" ON "news_articles"("category");

-- CreateIndex
CREATE INDEX "social_links_sort_order_idx" ON "social_links"("sort_order");
