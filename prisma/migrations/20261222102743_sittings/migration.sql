-- CreateEnum
CREATE TYPE "SittingBody" AS ENUM ('council', 'wdc');

-- CreateEnum
CREATE TYPE "SittingType" AS ENUM ('regular', 'special', 'emergency');

-- CreateEnum
CREATE TYPE "SittingStatus" AS ENUM ('draft', 'scheduled', 'in_progress', 'completed', 'postponed', 'adjourned', 'cancelled', 'archived');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('present', 'absent', 'on_leave', 'excused');

-- CreateTable
CREATE TABLE "sittings" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "body" "SittingBody" NOT NULL,
    "type" "SittingType" NOT NULL DEFAULT 'regular',
    "status" "SittingStatus" NOT NULL DEFAULT 'draft',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "sitting_date" DATE NOT NULL,
    "start_time" TEXT NOT NULL DEFAULT '',
    "end_time" TEXT NOT NULL DEFAULT '',
    "venue" TEXT NOT NULL DEFAULT '',
    "presiding_person_id" UUID,
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "minutes_en" TEXT NOT NULL DEFAULT '',
    "minutes_dv" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sittings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sitting_agenda_items" (
    "id" UUID NOT NULL,
    "sitting_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "reference" TEXT NOT NULL DEFAULT '',
    "title_en" TEXT NOT NULL,
    "title_dv" TEXT NOT NULL,
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "responsible_person_id" UUID,
    "outcome_en" TEXT NOT NULL DEFAULT '',
    "outcome_dv" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "is_public" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sitting_agenda_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sitting_attendance" (
    "id" UUID NOT NULL,
    "sitting_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'present',
    "remarks" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "sitting_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sittings_reference_key" ON "sittings"("reference");

-- CreateIndex
CREATE INDEX "sittings_body_sitting_date_idx" ON "sittings"("body", "sitting_date");

-- CreateIndex
CREATE INDEX "sittings_is_public_sitting_date_idx" ON "sittings"("is_public", "sitting_date" DESC);

-- CreateIndex
CREATE INDEX "sitting_agenda_items_sitting_id_sort_order_idx" ON "sitting_agenda_items"("sitting_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "sitting_attendance_sitting_id_person_id_key" ON "sitting_attendance"("sitting_id", "person_id");

-- AddForeignKey
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_presiding_person_id_fkey" FOREIGN KEY ("presiding_person_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitting_agenda_items" ADD CONSTRAINT "sitting_agenda_items_sitting_id_fkey" FOREIGN KEY ("sitting_id") REFERENCES "sittings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitting_agenda_items" ADD CONSTRAINT "sitting_agenda_items_responsible_person_id_fkey" FOREIGN KEY ("responsible_person_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitting_attendance" ADD CONSTRAINT "sitting_attendance_sitting_id_fkey" FOREIGN KEY ("sitting_id") REFERENCES "sittings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sitting_attendance" ADD CONSTRAINT "sitting_attendance_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;
