import { maskCnic, type CreateFarmerRequest, type Farmer } from "@kisanbol/shared";
import { Prisma } from "../generated/prisma/client";
import { encryptCnic, hashCnic } from "./crypto/cnic";
import type { Db } from "./db";
import { CoreError } from "./errors";

export type CnicKeys = { encKey: Buffer; hashKey: Buffer };

const maskPhone = (e164: string) => `${e164.slice(0, 6)}*****${e164.slice(-2)}`;

type FarmerRecord = Prisma.FarmerGetPayload<object>;

export function toFarmerDto(f: FarmerRecord, cnicDigits?: string): Farmer {
  return {
    id: f.id,
    phone: f.phone,
    name: f.name,
    language: f.language,
    village: f.village,
    tehsil: f.tehsil,
    district: f.district,
    // The plain CNIC is never read back for display; mask from input when available.
    cnicMasked: cnicDigits ? maskCnic(cnicDigits) : "*****-*******-*",
    walletProvider: f.walletProvider,
    walletMasked: maskPhone(f.walletNumber),
    status: f.status,
    createdAt: f.createdAt.toISOString(),
  };
}

/** Creates the farmer from a confirmed onboarding call. Status starts as pending_verification. */
export async function createFarmer(db: Db, keys: CnicKeys, input: CreateFarmerRequest): Promise<Farmer> {
  const crops = await db.crop.findMany({ where: { slug: { in: input.cropSlugs } }, select: { id: true, slug: true } });
  const missing = input.cropSlugs.filter((s) => !crops.some((c) => c.slug === s));
  if (missing.length) throw new CoreError("unknown_crop", 422, `Unknown crops: ${missing.join(", ")}`);

  const call = await db.call.findUnique({ where: { id: input.sourceCallId }, select: { id: true } });
  if (!call) throw new CoreError("unknown_call", 422, "sourceCallId does not exist.");

  try {
    const farmer = await db.$transaction(async (tx) => {
      const created = await tx.farmer.create({
        data: {
          phone: input.phone,
          name: input.name,
          language: input.language,
          village: input.village,
          tehsil: input.tehsil,
          district: input.district,
          cnicEnc: new Uint8Array(encryptCnic(input.cnic, keys.encKey)),
          cnicHash: hashCnic(input.cnic, keys.hashKey),
          landAcres: input.landAcres,
          walletProvider: input.walletProvider,
          walletNumber: input.walletNumber,
          sourceCallId: input.sourceCallId,
          crops: { create: crops.map((c) => ({ cropId: c.id })) },
        },
      });
      await tx.call.update({ where: { id: input.sourceCallId }, data: { farmerId: created.id } });
      return created;
    });
    return toFarmerDto(farmer, input.cnic);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new CoreError("farmer_exists", 409, "A farmer with this phone or CNIC is already registered.");
    }
    throw err;
  }
}

/** What the voice agent loads at the start of a call so the farmer never repeats himself. */
export async function getFarmerContext(db: Db, phone: string) {
  const farmer = await db.farmer.findUnique({
    where: { phone },
    include: {
      crops: { include: { crop: { select: { slug: true, nameEn: true, nameUr: true } } } },
      listings: {
        orderBy: { createdAt: "desc" },
        take: 3,
        include: { crop: { select: { slug: true } }, grade: { select: { slug: true } } },
      },
    },
  });
  if (!farmer) return null;
  return {
    farmer: toFarmerDto(farmer),
    crops: farmer.crops.map((fc) => fc.crop),
    recentListings: farmer.listings.map((l) => ({
      id: l.id,
      cropSlug: l.crop.slug,
      gradeSlug: l.grade.slug,
      qtyAvailableG: l.qtyAvailableG,
      pricePerKgPaisa: l.pricePerKgPaisa,
      status: l.status,
    })),
  };
}
