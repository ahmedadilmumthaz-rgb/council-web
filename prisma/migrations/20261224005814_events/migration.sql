-- CreateEnum
CREATE TYPE "EventCategory" AS ENUM ('community', 'cultural', 'sports', 'official', 'workshop', 'other');

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "category" "EventCategory" NOT NULL DEFAULT 'other',
    "event_date" DATE NOT NULL,
    "start_time" TEXT NOT NULL DEFAULT '',
    "end_time" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_is_published_event_date_idx" ON "events"("is_published", "event_date" DESC);

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");
