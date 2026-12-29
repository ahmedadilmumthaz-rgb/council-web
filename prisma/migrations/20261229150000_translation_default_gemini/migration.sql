-- Default translation provider is now Google AI Studio (Gemini Interactions API).
ALTER TABLE "translation_settings" ALTER COLUMN "provider" SET DEFAULT 'gemini';
