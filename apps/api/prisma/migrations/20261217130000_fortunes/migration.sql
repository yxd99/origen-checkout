CREATE TABLE "fortunes" (
    "id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fortunes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "fortunes_message_key" ON "fortunes"("message");

ALTER TABLE "transactions" ADD COLUMN "fortune_id" UUID;

ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fortune_id_fkey" FOREIGN KEY ("fortune_id") REFERENCES "fortunes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
