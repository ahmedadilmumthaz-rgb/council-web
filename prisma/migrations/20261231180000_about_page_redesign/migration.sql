-- The About page moved from the old policy-page copy (Office of Public Information,
-- Gazette cards, corrections notice, two prose paragraphs) to structured
-- institutional sections stored under new PageText keys. Remove obsolete About
-- overrides so the redesigned defaults appear; the new sections remain editable
-- in the CMS.
DELETE FROM "page_texts" WHERE "page" = 'about';
