// UI fixtures only. Replace with packages/shared schemas and HTTP when available.
export const growers = [
  {
    id: "demo-aslam",
    name: ["Muhammad Aslam", "محمد اسلم"],
    village: ["Shujabad, Multan", "شجاع آباد، ملتان"],
    verified: true,
  },
  {
    id: "demo-razia",
    name: ["Razia Bibi", "رضیہ بی بی"],
    village: ["Jalalpur Pirwala", "جلال پور پیروالا"],
    verified: false,
  },
];
export const produce = [
  {
    id: "demo-tomato",
    name: ["Farm tomatoes", "کھیت کے ٹماٹر"],
    category: "vegetables",
    price_per_kg_paisa: 12000,
    grower: 0,
    art: "🍅",
    color: "#f4dfcc",
  },
  {
    id: "demo-onion",
    name: ["Red onions", "سرخ پیاز"],
    category: "vegetables",
    price_per_kg_paisa: 8000,
    grower: 1,
    art: "🧅",
    color: "#ece4ee",
  },
  {
    id: "demo-okra",
    name: ["Fresh okra", "تازہ بھنڈی"],
    category: "vegetables",
    price_per_kg_paisa: 16000,
    grower: 0,
    art: "🌿",
    color: "#e1e9d3",
  },
  {
    id: "demo-mango",
    name: ["Sweet mangoes", "میٹھے آم"],
    category: "fruit",
    price_per_kg_paisa: 22000,
    grower: 1,
    art: "🥭",
    color: "#f7e8bb",
  },
] as const;
// Display adapters for fixtures; use the shared unit helpers once Hassan publishes them.
export const money = (paisa: number, language: "en" | "ur") =>
  new Intl.NumberFormat(language === "ur" ? "ur-PK" : "en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(paisa / 100);
export const weight = (grams: number, language: "en" | "ur") =>
  new Intl.NumberFormat(language === "ur" ? "ur-PK" : "en-PK", {
    style: "unit",
    unit: "kilogram",
  }).format(grams / 1000);
