-- Committee memberships can now represent external members from other
-- government institutions without creating a Council staff/people record.
ALTER TABLE "committee_memberships" ALTER COLUMN "person_id" DROP NOT NULL;

ALTER TABLE "committee_memberships"
    ADD COLUMN "external_name_en" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "external_name_dv" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "external_title_en" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "external_title_dv" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "external_organisation_en" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "external_organisation_dv" TEXT NOT NULL DEFAULT '';
