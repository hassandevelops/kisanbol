import type { CreateFarmerRequest, CreateListingRequest } from "@kisanbol/shared";

export type CropInfo = { slug: string; nameEn: string; nameUr: string; grades: { slug: string; nameEn: string; nameUr: string }[] };
export type FarmerContext = { farmer: { id: string; name: string; district: string }; crops: { slug: string }[] };
export type MandiPrice = { modalPaisaPerKg: number; suggestedPaisaPerKg: number; mandi: string };

/** The voice agent's tools: every save goes through the API, never the database. */
export interface AgentApi {
  startCall(callerPhone: string): Promise<{ id: string }>;
  farmerByPhone(phone: string): Promise<FarmerContext | null>;
  crops(): Promise<CropInfo[]>;
  mandiPrice(cropSlug: string, district: string): Promise<MandiPrice | null>;
  createFarmer(body: CreateFarmerRequest): Promise<{ id: string; name: string; district: string }>;
  createListing(body: CreateListingRequest): Promise<{ id: string }>;
}

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function httpAgentApi(baseUrl: string, serviceToken: string): AgentApi {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${serviceToken}`, "content-type": "application/json", ...init.headers },
      signal: AbortSignal.timeout(5000),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: { code: string; message: string } };
    if (!res.ok) throw new ApiError(res.status, body.error?.code ?? "http_error", body.error?.message ?? `HTTP ${res.status}`);
    return body as T;
  }
  return {
    startCall: (callerPhone) =>
      call("/internal/agent/calls", { method: "POST", body: JSON.stringify({ callerPhone, channel: "simulator", direction: "inbound" }) }),
    farmerByPhone: (phone) =>
      call<FarmerContext>(`/internal/agent/farmers/by-phone/${encodeURIComponent(phone)}`).catch((e) => {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }),
    crops: () => call<{ crops: CropInfo[] }>("/v1/crops").then((r) => r.crops),
    // Mandi price is a module: if it fails, the farmer names his own price.
    mandiPrice: (cropSlug, district) =>
      call<MandiPrice>(`/internal/agent/mandi-price?cropId=${cropSlug}&district=${encodeURIComponent(district)}`).catch(() => null),
    createFarmer: (body) => call("/internal/agent/farmers", { method: "POST", body: JSON.stringify(body) }),
    createListing: (body) => call("/internal/agent/listings", { method: "POST", body: JSON.stringify(body) }),
  };
}
