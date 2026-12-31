export const WHATSAPP_NUMBER = "917488301557";
export function orderMessage(items, customer, note = "", brandName = "JainToyss") {
  const lines = items.map(
    ({ product, quantity }) =>
      `${product.name} [${product.id}] × ${quantity} — ₹${product.price * quantity}`,
  );
  const total = items.reduce(
    (sum, { product, quantity }) => sum + product.price * quantity,
    0,
  );
  return `Hello ${brandName}! I would like to order:\n\n${lines.join("\n")}\n\nProduct total: ₹${total}\nCustomer: ${customer}\n${note ? `Note: ${note}\n` : ""}\nPlease confirm availability, delivery charges and payment details on WhatsApp. I understand this is an order request and payment is not yet confirmed.`;
}
export function whatsappLink(message, number = WHATSAPP_NUMBER) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
