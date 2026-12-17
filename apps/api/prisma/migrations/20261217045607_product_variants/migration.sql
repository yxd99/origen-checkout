-- CreateTable
CREATE TABLE "product_variants" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "options" JSONB NOT NULL DEFAULT '[]',
    "price_in_cents" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_variants_stock_check" CHECK ("stock" >= 0),
    CONSTRAINT "product_variants_price_check" CHECK ("price_in_cents" > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_sku_key" ON "product_variants"("sku");

-- CreateIndex
CREATE INDEX "product_variants_product_id_position_idx" ON "product_variants"("product_id", "position");

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing product becomes a single variant with its price and stock
INSERT INTO "product_variants" ("id", "product_id", "sku", "price_in_cents", "stock", "updated_at")
SELECT gen_random_uuid(), "id", "slug", "price_in_cents", "stock", CURRENT_TIMESTAMP
FROM "products";

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "product_name" TEXT,
ADD COLUMN "variant_id" UUID,
ADD COLUMN "variant_label" TEXT;

-- Backfill: existing transactions point to the variant created from their product
UPDATE "transactions" AS t
SET "variant_id" = v."id", "product_name" = p."name"
FROM "products" AS p
JOIN "product_variants" AS v ON v."product_id" = p."id"
WHERE t."product_id" = p."id";

-- AlterTable
ALTER TABLE "transactions" ALTER COLUMN "product_name" SET NOT NULL,
ALTER COLUMN "variant_id" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "products" DROP COLUMN "price_in_cents",
DROP COLUMN "stock";

-- AlterTable
ALTER TABLE "deliveries" ADD COLUMN "municipality_code" CHAR(5);
