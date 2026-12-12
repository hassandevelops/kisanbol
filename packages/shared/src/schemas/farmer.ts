import { z } from "zod";
import { FARMER_STATUSES, LANGUAGES, WALLET_PROVIDERS } from "../enums";
import { Cnic, PkMobile } from "../identity";

/** Voice agent → API after onboarding. `confirmed` is set only after the farmer said yes to the read-back. */
export const CreateFarmerRequest = z.object({
  phone: PkMobile,
  name: z.string().trim().min(1).max(120),
  language: z.enum(LANGUAGES),
  village: z.string().trim().min(1).max(120),
  tehsil: z.string().trim().min(1).max(120),
  district: z.string().trim().min(1).max(120),
  cnic: Cnic,
  cropSlugs: z.array(z.string().min(1)).max(20),
  landAcres: z.number().positive().max(10_000).optional(),
  walletProvider: z.enum(WALLET_PROVIDERS),
  walletNumber: PkMobile,
  sourceCallId: z.string().min(1),
  confirmed: z.literal(true),
});
export type CreateFarmerRequest = z.infer<typeof CreateFarmerRequest>;

/** What the API returns about a farmer. CNIC and wallet are masked. */
export const Farmer = z.object({
  id: z.string(),
  phone: z.string(),
  name: z.string(),
  language: z.enum(LANGUAGES),
  village: z.string(),
  tehsil: z.string(),
  district: z.string(),
  cnicMasked: z.string(),
  walletProvider: z.enum(WALLET_PROVIDERS),
  walletMasked: z.string(),
  status: z.enum(FARMER_STATUSES),
  createdAt: z.iso.datetime(),
});
export type Farmer = z.infer<typeof Farmer>;
