import type { Product } from "./data";
import type { SiteSettings } from "./site";
export type ShoppingFilters = {
  maxPrice: number | null;
  minPrice: number | null;
  age: number | null;
  category: string | null;
};
export const emptyShoppingFilters: ShoppingFilters;
export type ShoppingReply = {
  text: string;
  links: { label: string; href: string }[];
  productIds: string[];
  filters: ShoppingFilters;
};
export function shoppingReply(
  message: string,
  products: Product[],
  site: SiteSettings,
  previous?: ShoppingFilters,
  options?: { signedIn?: boolean; catalogReady?: boolean },
): ShoppingReply;
