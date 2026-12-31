import type { Product } from "./data";
export const WHATSAPP_NUMBER: string;
export function orderMessage(
  items: { product: Product; quantity: number }[],
  customer: string,
  note?: string,
  brandName?: string,
): string;
export function whatsappLink(message: string, number?: string): string;
