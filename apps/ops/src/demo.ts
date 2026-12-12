// Synthetic UI fixtures. Replace with validated shared-contract API responses.
export const farmers = [
  {
    id: "demo-1",
    name: ["Muhammad Aslam", "محمد اسلم"],
    village: ["Shujabad", "شجاع آباد"],
    crops: ["Tomatoes · Okra", "ٹماٹر · بھنڈی"],
    verified: true,
  },
  {
    id: "demo-2",
    name: ["Razia Bibi", "رضیہ بی بی"],
    village: ["Jalalpur Pirwala", "جلال پور پیروالا"],
    crops: ["Onions · Potatoes", "پیاز · آلو"],
    verified: false,
  },
  {
    id: "demo-3",
    name: ["Abdul Rehman", "عبدالرحمٰن"],
    village: ["Qadirpur Rawan", "قادر پور راواں"],
    crops: ["Mangoes", "آم"],
    verified: false,
  },
];
export const orders = [
  {
    id: "DEMO-104",
    farmer: 0,
    qty: 20000,
    crop: ["Tomatoes", "ٹماٹر"],
    status: "accepted",
  },
  {
    id: "DEMO-105",
    farmer: 1,
    qty: 50000,
    crop: ["Onions", "پیاز"],
    status: "scheduled",
  },
  {
    id: "DEMO-106",
    farmer: 0,
    qty: 5000,
    crop: ["Okra", "بھنڈی"],
    status: "transit",
  },
] as const;
