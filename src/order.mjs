export const WHATSAPP_NUMBER = "917488301557";
export function orderMessage(
  items,
  customer,
  note = "",
  brandName = "JainToyss",
  orderId = "",
) {
  const lines = items.map(
    ({ product, quantity }) =>
      `${product.name} [${product.id}] × ${quantity} — ₹${product.price * quantity}`,
  );
  const total = items.reduce(
    (sum, { product, quantity }) => sum + product.price * quantity,
    0,
  );
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  const contact =
    typeof customer === "string"
      ? `Customer: ${customer}`
      : [
          `Customer: ${clean(customer.name) || "Customer"}`,
          clean(customer.email) && `Email: ${clean(customer.email)}`,
          clean(customer.phone) && `Phone: ${clean(customer.phone)}`,
          clean(customer.address) &&
            `Delivery address: ${clean(customer.address)}`,
          clean(customer.city) && `City: ${clean(customer.city)}`,
          clean(customer.postalCode) &&
            `PIN code: ${clean(customer.postalCode)}`,
        ]
          .filter(Boolean)
          .join("\n");
  return `Hello ${brandName}! I would like to order:${orderId ? `\nOrder ID: ${orderId}` : ""}\n\n${lines.join("\n")}\n\nProduct total: ₹${total}\n${contact}\n${note ? `Note: ${note}\n` : ""}\nPlease confirm availability, delivery charges and payment details on WhatsApp. I understand this is an order request and payment is not yet confirmed.`;
}
export function whatsappLink(message, number = WHATSAPP_NUMBER) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
