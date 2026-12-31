import type { Product } from "./data";
export const WHATSAPP_NUMBER: string;
export function orderMessage(
  items: { product: Product; quantity: number }[],
  customer:
    | string
    | {
        name: string;
        email?: string | null;
        phone?: string;
        address?: string;
        city?: string;
        postalCode?: string;
      },
  note?: string,
  brandName?: string,
  orderId?: string,
): string;
export function whatsappLink(message: string, number?: string): string;
