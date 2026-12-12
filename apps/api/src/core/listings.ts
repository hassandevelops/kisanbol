import type { CreateListingRequest, Listing } from "@kisanbol/shared";
import type { Db } from "./db";
import { CoreError } from "./errors";

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Creates a live listing from a confirmed call. Grade must belong to the crop. */
export async function createListing(db: Db, input: CreateListingRequest): Promise<Listing> {
  const farmer = await db.farmer.findUnique({ where: { id: input.farmerId }, select: { id: true, status: true } });
  if (!farmer) throw new CoreError("unknown_farmer", 404, "Farmer not found.");
  if (farmer.status === "suspended") throw new CoreError("farmer_suspended", 403, "Farmer is suspended.");

  const grade = await db.cropGrade.findFirst({
    where: { slug: input.gradeSlug, crop: { slug: input.cropSlug } },
    select: { id: true, cropId: true },
  });
  if (!grade) throw new CoreError("unknown_grade", 422, `No grade "${input.gradeSlug}" for crop "${input.cropSlug}".`);

  const l = await db.listing.create({
    data: {
      farmerId: farmer.id,
      cropId: grade.cropId,
      gradeId: grade.id,
      qtyG: input.qtyG,
      qtyAvailableG: input.qtyG,
      pricePerKgPaisa: input.pricePerKgPaisa,
      readyFrom: new Date(`${input.readyFrom}T00:00:00.000Z`),
      availableUntil: new Date(`${input.availableUntil}T00:00:00.000Z`),
      sourceCallId: input.sourceCallId,
    },
  });
  return {
    id: l.id,
    farmerId: l.farmerId,
    cropSlug: input.cropSlug,
    gradeSlug: input.gradeSlug,
    qtyG: l.qtyG,
    qtyAvailableG: l.qtyAvailableG,
    pricePerKgPaisa: l.pricePerKgPaisa,
    readyFrom: isoDate(l.readyFrom),
    availableUntil: isoDate(l.availableUntil),
    status: l.status,
    createdAt: l.createdAt.toISOString(),
  };
}
