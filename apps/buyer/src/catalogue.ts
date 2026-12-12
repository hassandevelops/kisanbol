import { useEffect, useState } from "react";
import { growers as demoGrowers, produce as demoProduce } from "./demo";

// Live catalogue from the API (GET /v1/listings), mapped to the shape the screens already use.
// Falls back to the demo fixtures when the API is unreachable, and says so.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export type Grower = { id: string; name: readonly string[]; village: readonly string[]; verified: boolean };
export type Produce = {
  id: string;
  name: readonly string[];
  category: string;
  price_per_kg_paisa: number;
  qty_available_g?: number;
  grower: number;
  art: string;
  color: string;
};

type ListingCard = {
  listingId: string;
  farmerId: string;
  farmerName: string;
  village: string | null;
  district: string | null;
  verified: boolean;
  cropSlug: string;
  cropNameEn: string;
  cropNameUr: string;
  gradeNameEn: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
};

const LOOK: Record<string, { art: string; color: string; category: string }> = {
  tomato: { art: "🍅", color: "#f4dfcc", category: "vegetables" },
  onion: { art: "🧅", color: "#ece4ee", category: "vegetables" },
  potato: { art: "🥔", color: "#efe6d2", category: "vegetables" },
  okra: { art: "🌿", color: "#e1e9d3", category: "vegetables" },
  brinjal: { art: "🍆", color: "#e6def0", category: "vegetables" },
  spinach: { art: "🥬", color: "#dcebd6", category: "vegetables" },
  mango: { art: "🥭", color: "#f7e8bb", category: "fruit" },
};

export function toCatalogue(items: ListingCard[]): { growers: Grower[]; produce: Produce[] } {
  const growers: Grower[] = [];
  const index = new Map<string, number>();
  const produce = items.map((l) => {
    if (!index.has(l.farmerId)) {
      const place = [l.village, l.district].filter(Boolean).join(", ");
      index.set(l.farmerId, growers.length);
      growers.push({ id: l.farmerId, name: [l.farmerName, l.farmerName], village: [place, place], verified: l.verified });
    }
    const look = LOOK[l.cropSlug] ?? { art: "🧺", color: "#eeeeea", category: "vegetables" };
    return {
      id: l.listingId,
      name: [`${l.cropNameEn} (${l.gradeNameEn})`, l.cropNameUr] as const,
      category: look.category,
      price_per_kg_paisa: l.pricePerKgPaisa,
      qty_available_g: l.qtyAvailableG,
      grower: index.get(l.farmerId)!,
      art: look.art,
      color: look.color,
    };
  });
  return { growers, produce };
}

export function useCatalogue() {
  const [state, setState] = useState<{ growers: readonly Grower[]; produce: readonly Produce[]; live: boolean }>({
    growers: demoGrowers,
    produce: demoProduce,
    live: false,
  });
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/v1/listings?pageSize=50`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((page: { items: ListingCard[] }) => {
        if (!cancelled && page.items.length) setState({ ...toCatalogue(page.items), live: true });
      })
      .catch(() => {}); // keep demo data; the banner tells the user
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
