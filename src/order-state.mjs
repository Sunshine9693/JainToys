export const ORDER_PROGRESS = [
  "pending",
  "confirmed",
  "processing",
  "delivered",
];
export const ORDER_STATUSES = [...ORDER_PROGRESS, "cancelled"];

export function stockChangesForConfirmation(order, products) {
  if (order.status !== "pending" || order.stockDeducted) return [];
  if (
    !Array.isArray(order.items) ||
    !order.items.length ||
    order.items.length > 10
  )
    throw new Error("Invalid order items.");
  const seen = new Set();
  return order.items.map((item) => {
    if (
      seen.has(item.productId) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1
    )
      throw new Error("Invalid or duplicate order items.");
    seen.add(item.productId);
    const product = products[item.productId];
    if (!product)
      throw new Error(
        `${item.name} is no longer in the catalog. This order cannot be confirmed.`,
      );
    if (!Number.isSafeInteger(product.stock) || product.stock < item.quantity)
      throw new Error(
        `Not enough stock for ${item.name}. Available: ${product.stock}.`,
      );
    return { id: item.productId, stock: product.stock - item.quantity };
  });
}

export function canAdvanceOrder(from, to) {
  return (
    ORDER_PROGRESS.indexOf(to) === ORDER_PROGRESS.indexOf(from) + 1 &&
    ORDER_PROGRESS.includes(from) &&
    ORDER_PROGRESS.includes(to)
  );
}

export function canCancelOrder(status, admin = false) {
  return (
    status === "pending" ||
    status === "confirmed" ||
    (admin && status === "processing")
  );
}

export function stockChangesForCancellation(order, products) {
  if (order.status === "cancelled") return [];
  if (!canCancelOrder(order.status, true))
    throw new Error(
      "Delivered orders cannot be cancelled. Please arrange a return with the shop.",
    );
  if (!order.stockDeducted) return [];
  if (order.stockRestored)
    throw new Error("Stock has already been restored for this order.");
  if (
    !Array.isArray(order.items) ||
    !order.items.length ||
    order.items.length > 10
  )
    throw new Error("Invalid order items.");
  const seen = new Set();
  return order.items.map((item) => {
    if (
      seen.has(item.productId) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1
    )
      throw new Error("Invalid or duplicate order items.");
    seen.add(item.productId);
    const product = products[item.productId];
    if (!product)
      throw new Error(
        `${item.name} is no longer in the catalog. Ask the shop to restore this product record before cancellation.`,
      );
    if (
      !Number.isSafeInteger(product.stock) ||
      product.stock < 0 ||
      product.stock + item.quantity > 1000000
    )
      throw new Error(
        `Stock for ${item.name} needs to be corrected by the shop before cancellation.`,
      );
    return { id: item.productId, stock: product.stock + item.quantity };
  });
}
