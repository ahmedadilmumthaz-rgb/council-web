-- CreateTable
CREATE TABLE "translation_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "provider" TEXT NOT NULL DEFAULT 'openai',
    "api_key" TEXT NOT NULL DEFAULT '',
    "model" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "translation_settings_pkey" PRIMARY KEY ("id")
);
