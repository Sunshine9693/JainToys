export const ORDER_STATUSES: readonly string[];
export const ORDER_PROGRESS: readonly string[];
export function canCancelOrder(status: string, admin?: boolean): boolean;
export function stockChangesForCancellation(
  order: {
    status: string;
    stockDeducted: boolean;
    stockRestored?: boolean;
    items: { productId: string; name: string; quantity: number }[];
  },
  products: Record<string, { stock: number }>,
): { id: string; stock: number }[];
export function stockChangesForConfirmation(
  order: {
    status: string;
    stockDeducted: boolean;
    items: { productId: string; name: string; quantity: number }[];
  },
  products: Record<string, { stock: number }>,
): { id: string; stock: number }[];
export function canAdvanceOrder(from: string, to: string): boolean;
