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
test("saved order ID is included so the admin can match the WhatsApp request", () => {
  const text = orderMessage([], "Customer", "", "JainToyss", "order123");
  assert.ok(text.includes("Order ID: order123"));
});
test("saved profile contact and complete delivery details reach the WhatsApp draft", () => {
  const text = orderMessage(
    [{ product: { id: "blocks", name: "Blocks", price: 649 }, quantity: 2 }],
    {
      name: " Asha ",
      email: "asha@example.com",
      phone: "+91 90000 00000",
      address: "Flat 2, Main Road\nNear temple",
      city: "Patna",
      postalCode: "800003",
    },
    "Please gift wrap",
    "JainToyss",
  );
  const decoded = new URL(whatsappLink(text)).searchParams.get("text");
  for (const line of [
    "Customer: Asha",
    "Email: asha@example.com",
    "Phone: +91 90000 00000",
    "Delivery address: Flat 2, Main Road\nNear temple",
    "City: Patna",
    "PIN code: 800003",
    "Note: Please gift wrap",
    "Product total: ₹1298",
  ]) {
    assert.ok(decoded.includes(line), line);
  }
});
test("profiles without saved delivery details do not produce empty or undefined fields", () => {
  const text = orderMessage([], {
    name: "Customer",
    email: null,
    phone: " ",
    address: "",
    city: "",
  });
  assert.ok(text.includes("Customer: Customer"));
  for (const emptyField of [
    "Phone:",
    "Delivery address:",
    "City:",
    "PIN code:",
    "Email:",
    "undefined",
    "null",
  ])
    assert.ok(!text.includes(emptyField));
});
