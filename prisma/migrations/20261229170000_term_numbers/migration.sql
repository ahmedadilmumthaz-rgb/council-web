-- Term numbers are counted separately per body (Council, WDC, Staff).
-- Existing terms keep their custom name and a NULL number until edited.
ALTER TABLE "terms" ADD COLUMN "number" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "terms_body_number_key" ON "terms"("body", "number");
