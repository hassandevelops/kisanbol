import { z } from "zod";
import { LISTING_STATUSES } from "../enums";

const ListingFields = {
  cropSlug: z.string().min(1),
  gradeSlug: z.string().min(1).max(40),
  qtyG: z.number().int().positive(),
  pricePerKgPaisa: z.number().int().positive(),
  readyFrom: z.iso.date(),
  availableUntil: z.iso.date(),
};

/** Voice agent → API. Quantities already converted to grams, prices to paisa. */
export const CreateListingRequest = z
  .object({
    farmerId: z.string().min(1),
    ...ListingFields,
    sourceCallId: z.string().min(1),
    confirmed: z.literal(true),
  })
  .refine((l) => l.availableUntil >= l.readyFrom, { message: "availableUntil is before readyFrom", path: ["availableUntil"] });
export type CreateListingRequest = z.infer<typeof CreateListingRequest>;

export const Listing = z.object({
  id: z.string(),
  farmerId: z.string(),
  ...ListingFields,
  qtyAvailableG: z.number().int().nonnegative(),
  status: z.enum(LISTING_STATUSES),
  createdAt: z.iso.datetime(),
});
export type Listing = z.infer<typeof Listing>;
