export const LANGUAGES = ["ur", "pa", "skr", "sd", "ps"] as const; // Urdu, Punjabi, Saraiki, Sindhi, Pashto
export type Language = (typeof LANGUAGES)[number];

export const ROLES = ["buyer", "ops", "field_agent"] as const;
export type Role = (typeof ROLES)[number];

export const FARMER_STATUSES = ["pending_verification", "verified", "suspended"] as const;
export type FarmerStatus = (typeof FARMER_STATUSES)[number];

export const WALLET_PROVIDERS = ["jazzcash", "easypaisa"] as const;
export type WalletProvider = (typeof WALLET_PROVIDERS)[number];

export const LISTING_STATUSES = ["live", "sold_out", "expired", "withdrawn"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const ORDER_STATUSES = [
  "pending_farmer",
  "accepted",
  "rejected",
  "reassigned",
  "cancelled",
  "pickup_scheduled",
  "picked_up",
  "in_transit",
  "delivered",
  "completed",
  "disputed",
  "resolved",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CALL_CHANNELS = ["phone", "whatsapp", "simulator"] as const;
export type CallChannel = (typeof CALL_CHANNELS)[number];
