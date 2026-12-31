import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";

export type ShopCategory = {
  name: string;
  sub: string;
  symbol: string;
  color: string;
  image: string;
};
export const defaultSite = {
  brandName: "JainToyss",
  announcementLeft: "A little play. A lot of happiness.",
  announcementRight: "Thoughtful toys, delivered with love",
  heroEyebrow: "SMALL WONDERS. BIG SMILES.",
  heroTitle: "Little world",
  heroTitleSecond: "of happiness",
  heroDescription:
    "For tiny hands, curious minds\nand the biggest little imaginations.",
  heroImage: "/hero-toys.png",
  heroImageAlt: "A golden teddy bear beside a trolley of colourful wooden toys",
  heroButton: "Let’s play",
  heroButtonCategory: "All toys",
  heroNote: "A new favourite is waiting.",
  heroSticker: "Made for\nhappy little hearts",
  heroBottom: "PLAY MORE. GROW MORE. SMILE MORE.",
  categoryEyebrow: "FIND THEIR KIND OF FUN",
  categoryTitle: "Small toys. Endless possibilities",
  shopEyebrow: "TRIED, LOVED & CUDDLED",
  shopTitle: "Little favourites, big on joy",
  storyEyebrow: "HELLO FROM JAINTOYSS",
  storyTitle: "Childhood is little.\nThe memories aren’t.",
  storyBody:
    "We believe the best toys don’t just fill a toy box. They fill a childhood with stories, discoveries and those lovely, can’t-stop-giggling moments.",
  storyBodySecond:
    "That’s why we’re building a little world of thoughtfully chosen playthings, one happy heart at a time.",
  storyImage: "/hero-toys.png",
  storyTag: "a little play goes a long way ♡",
  contactEyebrow: "LITTLE QUESTIONS? WE’RE ALL EARS.",
  contactTitle: "Let’s find their next favourite.",
  contactDescription:
    "Need a gift idea or help placing an order? Just say hello.",
  email: "jaintoysswale@gmail.com",
  phone: "+91 74883 01557",
  whatsappNumber: "917488301557",
  address:
    "Opp. Churi Market, Kadam Kuan,\nnear Shivalaya Mandir,\nPatna–3, Bihar",
  businessHours: "",
  footerTagline: "Little things. Happy hearts.\nA whole lot of play.",
  deliveryPolicy:
    "Please contact us on WhatsApp to confirm availability, delivery area, delivery charges and estimated delivery time before paying.",
  returnPolicy:
    "Please discuss return eligibility and any concerns with us on WhatsApp before confirming your order.",
  showCategories: true,
  showStory: true,
  showWhatsApp: true,
  showPromises: true,
  themeAccent: "#df8c73",
  themeButton: "#2e4940",
  themeBackground: "#faf9f5",
  promises: [
    { title: "Picked with care", sub: "For your little ones" },
    { title: "Play with purpose", sub: "A little learning in every toy" },
    {
      title: "Happiness, gift-wrapped",
      sub: "Little gifts. Lasting memories.",
    },
    { title: "Just a WhatsApp away", sub: "We’re happy to help" },
  ],
  categories: [
    {
      name: "Soft toys",
      sub: "Their new cuddle buddy",
      symbol: "🧸",
      color: "mint",
      image: "",
    },
    {
      name: "Learning & play",
      sub: "Big ideas start small",
      symbol: "🧩",
      color: "peach",
      image: "",
    },
    {
      name: "Wooden toys",
      sub: "Simply made for play",
      symbol: "🌈",
      color: "sage",
      image: "",
    },
    {
      name: "Gifts & bundles",
      sub: "A little box of joy",
      symbol: "🎁",
      color: "pink",
      image: "",
    },
    {
      name: "Baby & toddler",
      sub: "Firsts to fall in love with",
      symbol: "🦕",
      color: "blue",
      image: "",
    },
  ] as ShopCategory[],
  revision: 0,
  updatedAt: "",
};
export type SiteSettings = typeof defaultSite;
export function useSiteSettings() {
  const [site, setSite] = useState<SiteSettings>(defaultSite);
  const [ready, setReady] = useState(!db);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "site", "config"),
      (snapshot) => {
        setSite({ ...defaultSite, ...(snapshot.data() || {}) } as SiteSettings);
        setReady(true);
        setError("");
      },
      () => {
        setReady(true);
        setError(
          "Website settings could not be loaded. Please reconnect before publishing.",
        );
      },
    );
  }, []);
  return { site, ready, error };
}
