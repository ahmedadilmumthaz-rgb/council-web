-- CreateTable
CREATE TABLE "workflow_states" (
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "workflow_states_pkey" PRIMARY KEY ("entity_type","entity_id")
);

-- CreateTable
CREATE TABLE "workflow_actions" (
    "id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "from_status" TEXT NOT NULL,
    "to_status" TEXT NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "user_id" UUID,
    "username" TEXT NOT NULL,
    "snapshot" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workflow_states_status_updated_at_idx" ON "workflow_states"("status", "updated_at");

-- CreateIndex
CREATE INDEX "workflow_actions_entity_type_entity_id_created_at_idx" ON "workflow_actions"("entity_type", "entity_id", "created_at" DESC);
