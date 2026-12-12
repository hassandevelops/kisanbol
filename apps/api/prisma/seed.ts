// pnpm --filter @kisanbol/api db:seed [-- --demo]
// Crops + grades always (idempotent). --demo adds sample farmers and listings for demos.
import { loadConfig } from "../src/config";
import { createDb } from "../src/core/db";
import { createFarmer } from "../src/core/farmers";
import { createListing } from "../src/core/listings";
import { seedCrops } from "../src/modules/crops/seed.ts";

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
const keys = { encKey: Buffer.from(config.CNIC_ENC_KEY, "base64"), hashKey: Buffer.from(config.CNIC_HASH_KEY, "base64") };

const result = await seedCrops(db);
console.log(`crops: ${result.crops}, grades: ${result.grades}`);

if (process.argv.includes("--demo")) {
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const crops = await db.crop.findMany({ include: { grades: { orderBy: { sortOrder: "asc" } } } });
  const demo = [
    { phone: "+923001110001", name: "Allah Ditta", village: "Chak 5 Faiz", tehsil: "Multan Saddar", district: "Multan", cnic: "3630211111111", language: "skr" as const },
    { phone: "+923001110002", name: "Ghulam Rasool", village: "Basti Malook", tehsil: "Shujabad", district: "Multan", cnic: "3630222222222", language: "pa" as const },
    { phone: "+923001110003", name: "Shahida Bibi", village: "Qadirpur Raan", tehsil: "Multan Saddar", district: "Multan", cnic: "3630233333333", language: "ur" as const },
  ];
  for (const [i, f] of demo.entries()) {
    if (await db.farmer.findUnique({ where: { phone: f.phone } })) continue;
    const call = await db.call.create({ data: { callerPhone: f.phone, channel: "simulator", direction: "inbound", outcome: "demo_seed" } });
    const myCrops = crops.slice(i * 2, i * 2 + 2);
    const farmer = await createFarmer(db, keys, {
      ...f,
      cropSlugs: myCrops.map((c) => c.slug),
      walletProvider: i % 2 ? "easypaisa" : "jazzcash",
      walletNumber: f.phone,
      sourceCallId: call.id,
      confirmed: true,
    });
    for (const [j, crop] of myCrops.entries()) {
      await createListing(db, {
        farmerId: farmer.id,
        cropSlug: crop.slug,
        gradeSlug: crop.grades[0]!.slug,
        qtyG: (200 + 150 * j + 100 * i) * 1000,
        pricePerKgPaisa: (90 + 25 * j + 10 * i) * 100,
        readyFrom: day(j),
        availableUntil: day(7 + j),
        sourceCallId: call.id,
        confirmed: true,
      });
    }
    if (i === 0) await db.farmer.update({ where: { id: farmer.id }, data: { status: "verified" } });
  }
  console.log(`demo farmers: ${await db.farmer.count()}, listings: ${await db.listing.count()}`);
}
await db.$disconnect();
