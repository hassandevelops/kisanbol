import { describe, expect, it } from "vitest";
import {
  CreateFarmerRequest,
  CreateListingRequest,
  Cnic,
  formatPaisa,
  kgToGrams,
  lineTotalPaisa,
  maskCnic,
  maundsToGrams,
  normalizePkMobile,
  rupeesToPaisa,
} from "./index";

describe("units", () => {
  it("converts to integer grams and paisa", () => {
    expect(maundsToGrams(2)).toBe(80_000);
    expect(kgToGrams(1.25)).toBe(1250);
    expect(rupeesToPaisa(120.5)).toBe(12_050);
    expect(() => kgToGrams(-1)).toThrow(RangeError);
  });
  it("computes line totals in paisa", () => {
    expect(lineTotalPaisa(80_000, 12_000)).toBe(960_000); // 80 kg at Rs 120 = Rs 9,600
    expect(formatPaisa(960_000)).toBe("Rs 9,600");
  });
});

describe("identity", () => {
  it("normalises Pakistani mobiles to E.164", () => {
    for (const input of ["0300-1234567", "923001234567", "+92 300 1234567", "3001234567"]) {
      expect(normalizePkMobile(input)).toBe("+923001234567");
    }
    expect(normalizePkMobile("042-1234567")).toBeNull();
  });
  it("validates and masks CNIC", () => {
    expect(Cnic.parse("35202-1234567-1")).toBe("3520212345671");
    expect(Cnic.safeParse("35202-123").success).toBe(false);
    expect(maskCnic("3520212345671")).toBe("35202-*******-1");
  });
});

describe("schemas", () => {
  const farmer = {
    phone: "0300-1234567",
    name: "Allah Ditta",
    language: "pa",
    village: "Chak 5",
    tehsil: "Multan Saddar",
    district: "Multan",
    cnic: "36302-1234567-1",
    cropSlugs: ["tomato"],
    walletProvider: "jazzcash",
    walletNumber: "03001234567",
    sourceCallId: "call_1",
    confirmed: true,
  };
  it("accepts a confirmed onboarding and rejects an unconfirmed one", () => {
    expect(CreateFarmerRequest.parse(farmer).phone).toBe("+923001234567");
    expect(CreateFarmerRequest.safeParse({ ...farmer, confirmed: false }).success).toBe(false);
  });
  it("rejects listings with non-integer units or inverted dates", () => {
    const listing = {
      farmerId: "f1",
      cropSlug: "tomato",
      gradeSlug: "a",
      qtyG: 80_000,
      pricePerKgPaisa: 12_000,
      readyFrom: "2026-12-14",
      availableUntil: "2026-12-20",
      sourceCallId: "call_1",
      confirmed: true,
    };
    expect(CreateListingRequest.safeParse(listing).success).toBe(true);
    expect(CreateListingRequest.safeParse({ ...listing, qtyG: 1.5 }).success).toBe(false);
    expect(CreateListingRequest.safeParse({ ...listing, availableUntil: "2026-12-01" }).success).toBe(false);
  });
});
