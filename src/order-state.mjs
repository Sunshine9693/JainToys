export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "delivered",
];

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
    ORDER_STATUSES.indexOf(to) === ORDER_STATUSES.indexOf(from) + 1 &&
    ORDER_STATUSES.includes(from)
  );
}
