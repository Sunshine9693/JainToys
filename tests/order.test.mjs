import test from "node:test";
import assert from "node:assert/strict";
import { orderMessage, whatsappLink } from "../src/order.mjs";
test("WhatsApp order includes item IDs, quantities, calculated totals, customer and unconfirmed payment notice", () => {
  const text = orderMessage(
    [
      { product: { id: "bear", name: "Honey Bear", price: 799 }, quantity: 2 },
      { product: { id: "blocks", name: "Blocks", price: 649 }, quantity: 1 },
    ],
    "Asha (asha@example.com)",
    "Gift for Aarav",
  );
  assert.ok(text.includes("Honey Bear [bear] × 2 — ₹1598"));
  assert.ok(text.includes("Product total: ₹2247"));
  assert.ok(text.includes("Asha (asha@example.com)"));
  assert.ok(text.includes("Gift for Aarav"));
  assert.ok(text.includes("payment is not yet confirmed"));
});
test("WhatsApp uses requested Indian number and safely encodes the message", () => {
  const text = "Hello & toys? 🌈\n₹799";
  const link = new URL(whatsappLink(text));
  assert.equal(link.origin, "https://wa.me");
  assert.equal(link.pathname, "/917488301557");
  assert.equal(link.searchParams.get("text"), text);
});
