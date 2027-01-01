export type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice: number;
  age: string;
  image: string;
  color: string;
  badge: string;
  description: string;
  stock: number;
  lastStockReturnId?: string;
};
export const categories = [
  "All toys",
  "Soft toys",
  "Learning & play",
  "Wooden toys",
  "Gifts & bundles",
  "Baby & toddler",
];
export const seedProducts: Product[] = [
  {
    id: "honey-bear",
    name: "Honey Bear",
    category: "Soft toys",
    price: 799,
    originalPrice: 999,
    age: "0+ years",
    image:
      "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=600&q=85",
    color: "#f2e3ca",
    badge: "BESTSELLER",
    description:
      "Meet their new best friend. A wonderfully soft, honey-coloured teddy made for big hugs and little adventures.",
    stock: 24,
  },
  {
    id: "rainbow-stacker",
    name: "Little Rainbow Stacker",
    category: "Wooden toys",
    price: 649,
    originalPrice: 849,
    age: "1–3 years",
    image:
      "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=85",
    color: "#e4ecdf",
    badge: "LITTLE FAVOURITE",
    description:
      "A colourful introduction to stacking, balancing and imaginative play. A happy addition to a little explorer’s toy shelf.",
    stock: 16,
  },
  {
    id: "bunny",
    name: "Cuddle Bunny",
    category: "Soft toys",
    price: 599,
    originalPrice: 799,
    age: "0+ years",
    image:
      "https://images.unsplash.com/photo-1556012018-50c5c0da73bf?auto=format&fit=crop&w=600&q=85",
    color: "#eedfdb",
    badge: "",
    description:
      "Floppy ears, a sweet little face and the softest cuddles. A lovely companion for storytime and everyday adventures.",
    stock: 18,
  },
  {
    id: "wonder-blocks",
    name: "Wonder Blocks Set",
    category: "Learning & play",
    price: 899,
    originalPrice: 1199,
    age: "3–5 years",
    image:
      "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=600&q=85",
    color: "#e1e8ee",
    badge: "NEW",
    description:
      "Build a tiny town or a very tall tower. A colourful collection of building blocks to inspire curious minds.",
    stock: 12,
  },
  {
    id: "gift-box",
    name: "Little Joy Gift Box",
    category: "Gifts & bundles",
    price: 1299,
    originalPrice: 1599,
    age: "1–3 years",
    image:
      "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=600&q=85",
    color: "#f0dfd3",
    badge: "GIFT READY",
    description:
      "A thoughtful little bundle of surprises. Message us to choose an age-appropriate gift for your little one.",
    stock: 8,
  },
  {
    id: "baby-friend",
    name: "Baby’s First Friend",
    category: "Baby & toddler",
    price: 499,
    originalPrice: 649,
    age: "0+ years",
    image:
      "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=600&q=85",
    color: "#e1ebe4",
    badge: "",
    description:
      "A small and snuggly companion for their first adventures. Ask us for available colours and care details.",
    stock: 20,
  },
];
