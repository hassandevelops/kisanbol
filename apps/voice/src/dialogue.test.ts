import type { CreateFarmerRequest, CreateListingRequest } from "@kisanbol/shared";
import { describe, expect, it } from "vitest";
import type { AgentApi, CropInfo } from "./api-client";
import { Dialogue } from "./dialogue";

const tomato: CropInfo = {
  slug: "tomato",
  nameEn: "Tomato",
  nameUr: "ٹماٹر",
  grades: [
    { slug: "big-red", nameEn: "Big and red", nameUr: "بڑے اور لال" },
    { slug: "mixed-medium", nameEn: "Mixed", nameUr: "ملے جلے" },
  ],
};

function fakeApi(existing = false) {
  const saved: { farmers: CreateFarmerRequest[]; listings: CreateListingRequest[] } = { farmers: [], listings: [] };
  const api: AgentApi = {
    startCall: async () => ({ id: "call_1" }),
    farmerByPhone: async () => (existing ? { farmer: { id: "f1", name: "Aslam", district: "Multan" }, crops: [] } : null),
    crops: async () => [tomato],
    mandiPrice: async () => ({ modalPaisaPerKg: 10_000, suggestedPaisaPerKg: 11_500, mandi: "Multan" }),
    createFarmer: async (b) => (saved.farmers.push(b), { id: "f1", name: b.name, district: b.district }),
    createListing: async (b) => (saved.listings.push(b), { id: "l1" }),
  };
  return { api, saved };
}

describe("dialogue", () => {
  it("onboards a new farmer with read-back, then lists produce in maunds", async () => {
    const { api, saved } = fakeApi();
    const d = new Dialogue(api, "+923001234567");
    await d.start();
    for (const answer of ["Aslam", "Chak 5", "Shujabad", "Multan", "۳۶۳۰۲۱۲۳۴۵۶۷۱", "tamatar", "1"]) await d.turn(answer);
    const summary = await d.turn("yahi number");
    expect(summary.en).toMatch(/3 6 3 0 2 1 2 3 4 5 6 7 1/); // CNIC read back digit by digit
    expect(saved.farmers).toHaveLength(0); // nothing saved before confirmation
    await d.turn("haan");
    expect(saved.farmers[0]).toMatchObject({ cnic: "3630212345671", walletNumber: "+923001234567", walletProvider: "jazzcash", confirmed: true });

    await d.turn("ji"); // list now
    await d.turn("ٹماٹر");
    await d.turn("2 mann");
    const price = await d.turn("1");
    expect(price.en).toMatch(/Rs 115/);
    await d.turn("120");
    expect(saved.listings).toHaveLength(0);
    await d.turn("haan");
    expect(saved.listings[0]).toMatchObject({ cropSlug: "tomato", gradeSlug: "big-red", qtyG: 80_000, pricePerKgPaisa: 12_000, sourceCallId: "call_1" });
  });

  it("greets a known farmer by name and hands off after two misunderstandings", async () => {
    const { api } = fakeApi(true);
    const d = new Dialogue(api, "+923001234567");
    expect((await d.start()).en).toMatch(/Aslam/);
    expect((await d.turn("mangoes?")).handoff).toBeUndefined();
    expect((await d.turn("???")).handoff).toBe(true);
  });
});
