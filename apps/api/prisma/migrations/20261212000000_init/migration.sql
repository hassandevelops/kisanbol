-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('ur', 'pa', 'skr', 'sd', 'ps');

-- CreateEnum
CREATE TYPE "FarmerStatus" AS ENUM ('pending_verification', 'verified', 'suspended');

-- CreateEnum
CREATE TYPE "WalletProvider" AS ENUM ('jazzcash', 'easypaisa');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('live', 'sold_out', 'expired', 'withdrawn');

-- CreateEnum
CREATE TYPE "CallChannel" AS ENUM ('phone', 'whatsapp', 'simulator');

-- CreateEnum
CREATE TYPE "CallDirection" AS ENUM ('inbound', 'outbound');

-- CreateEnum
CREATE TYPE "BuyerMode" AS ENUM ('personal', 'business');

-- CreateTable
CREATE TABLE "farmers" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "village" TEXT NOT NULL,
    "tehsil" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "cnic_enc" BYTEA NOT NULL,
    "cnic_hash" TEXT NOT NULL,
    "land_acres" DECIMAL(10,2),
    "wallet_provider" "WalletProvider" NOT NULL,
    "wallet_number" TEXT NOT NULL,
    "status" "FarmerStatus" NOT NULL DEFAULT 'pending_verification',
    "source_call_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crops" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_ur" TEXT NOT NULL,
    "aliases" TEXT[],

    CONSTRAINT "crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_grades" (
    "id" TEXT NOT NULL,
    "crop_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_ur" TEXT NOT NULL,
    "description_en" TEXT NOT NULL,
    "description_ur" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "crop_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mandi_prices" (
    "id" TEXT NOT NULL,
    "crop_id" TEXT NOT NULL,
    "mandi" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "min_paisa_per_kg" INTEGER NOT NULL,
    "max_paisa_per_kg" INTEGER NOT NULL,
    "modal_paisa_per_kg" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'amis_punjab',

    CONSTRAINT "mandi_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_crops" (
    "farmer_id" TEXT NOT NULL,
    "crop_id" TEXT NOT NULL,

    CONSTRAINT "farmer_crops_pkey" PRIMARY KEY ("farmer_id","crop_id")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "crop_id" TEXT NOT NULL,
    "grade_id" TEXT NOT NULL,
    "qty_g" INTEGER NOT NULL,
    "qty_available_g" INTEGER NOT NULL,
    "price_per_kg_paisa" INTEGER NOT NULL,
    "ready_from" DATE NOT NULL,
    "available_until" DATE NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'live',
    "photo_url" TEXT,
    "source_call_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buyers" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" "BuyerMode" NOT NULL DEFAULT 'personal',
    "business_name" TEXT,
    "ntn" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "buyers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calls" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT,
    "caller_phone" TEXT NOT NULL,
    "channel" "CallChannel" NOT NULL,
    "direction" "CallDirection" NOT NULL,
    "recording_key" TEXT,
    "transcript" TEXT,
    "intent_summary" TEXT,
    "outcome" TEXT,
    "cost_micros" BIGINT NOT NULL DEFAULT 0,
    "handed_off" BOOLEAN NOT NULL DEFAULT false,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "farmers_phone_key" ON "farmers"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "farmers_cnic_hash_key" ON "farmers"("cnic_hash");

-- CreateIndex
CREATE UNIQUE INDEX "crops_slug_key" ON "crops"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "crop_grades_crop_id_slug_key" ON "crop_grades"("crop_id", "slug");

-- CreateIndex
CREATE INDEX "mandi_prices_district_date_idx" ON "mandi_prices"("district", "date");

-- CreateIndex
CREATE UNIQUE INDEX "mandi_prices_crop_id_mandi_date_key" ON "mandi_prices"("crop_id", "mandi", "date");

-- CreateIndex
CREATE INDEX "listings_crop_id_status_idx" ON "listings"("crop_id", "status");

-- CreateIndex
CREATE INDEX "listings_farmer_id_idx" ON "listings"("farmer_id");

-- CreateIndex
CREATE UNIQUE INDEX "buyers_phone_key" ON "buyers"("phone");

-- CreateIndex
CREATE INDEX "calls_farmer_id_idx" ON "calls"("farmer_id");

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_source_call_id_fkey" FOREIGN KEY ("source_call_id") REFERENCES "calls"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_grades" ADD CONSTRAINT "crop_grades_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mandi_prices" ADD CONSTRAINT "mandi_prices_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_crops" ADD CONSTRAINT "farmer_crops_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_crops" ADD CONSTRAINT "farmer_crops_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "crop_grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_source_call_id_fkey" FOREIGN KEY ("source_call_id") REFERENCES "calls"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calls" ADD CONSTRAINT "calls_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
