-- CreateTable
CREATE TABLE "island_stats" (
    "id" UUID NOT NULL,
    "label_en" TEXT NOT NULL,
    "label_dv" TEXT NOT NULL,
    "value_en" TEXT NOT NULL DEFAULT '',
    "value_dv" TEXT NOT NULL DEFAULT '',
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_dv" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT 'users',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "island_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "island_stats_is_active_sort_order_idx" ON "island_stats"("is_active", "sort_order");

-- Default island statistic cards shown below the Home hero.
-- Values start as an em dash placeholder and are edited in Admin -> Home.
INSERT INTO "island_stats"
  ("id", "label_en", "label_dv", "value_en", "value_dv", "description_en", "description_dv", "icon", "sort_order", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'Total population', 'ޖުމްލަ އާބާދީ', '—', '—', 'Community size', 'މުޖުތަމަޢުގެ ބޮޑުމިން', 'users', 0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Male / female population', 'ފިރިހެނުން / އަންހެނުން އާބާދީ', '—', '—', 'Demographics', 'ޑިމޮގްރަފީސް', 'user-round', 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Registered / operating businesses', 'ރަޖިސްޓަރީކޮށްފައިވާ / ހިންގަމުންދާ ވިޔަފާރިތައް', '—', '—', 'Economic activity', 'އިޤްތިޞާދީ ޙަރަކާތް', 'store', 2, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Foreign residents', 'ގައުމުން ބޭރުގެ ރައްޔިތުން', '—', '—', 'Workforce and demographics', 'މަސައްކަތްތެރިންނާއި ޑިމޮގްރަފީސް', 'globe', 3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Households', 'ގޭގެ', '—', '—', 'Residential profile', 'ގޭގެ ޕްރޮފައިލް', 'home', 4, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Island land area', 'ރަށުގެ ބިމުގެ ސަރަހައްދު', '—', '—', 'Geography and development', 'ޖުގްރާފީއާއި ތަރައްޤީ', 'map', 5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
