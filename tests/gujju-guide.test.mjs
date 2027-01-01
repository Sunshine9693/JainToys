import test from "node:test";
import assert from "node:assert/strict";
import { shoppingReply, emptyShoppingFilters } from "../src/gujju-guide.mjs";
const products = [
  {
    id: "blocks",
    name: "Learning Blocks",
    category: "Learning & play",
    price: 499,
    age: "1–3 years",
    stock: 3,
    badge: "",
  },
  {
    id: "puzzle",
    name: "Learning Puzzle",
    category: "Learning & play",
    price: 999,
    age: "3–5 years",
    stock: 2,
    badge: "",
  },
  {
    id: "bear",
    name: "Teddy Bear",
    category: "Soft toys",
    price: 299,
    age: "0+ years",
    stock: 0,
    badge: "SAMPLE",
  },
];
const site = {
  brandName: "JainToyss",
  returnPolicy: "Return terms from the shop.",
  deliveryPolicy: "Delivery charges are confirmed by the shop.",
  address: "Shop address",
  phone: "Business phone",
  email: "shop@example.com",
  businessHours: "",
};
test("Gujju Bro filters actual catalog by budget, age and category", () => {
  const reply = shoppingReply(
    "learning toys under 500 for 2 years",
    products,
    site,
  );
  assert.deepEqual(reply.productIds, ["blocks"]);
  assert.equal(reply.filters.maxPrice, 500);
  assert.equal(reply.filters.age, 2);
  assert.ok(reply.text.includes("current catalog"));
});
test("shopping follow-ups retain filters and show-all resets them", () => {
  const first = shoppingReply("₹500 ke andar", products, site);
  const next = shoppingReply("soft toys", products, site, first.filters);
  assert.deepEqual(next.productIds, ["bear"]);
  assert.ok(next.text.includes("SAMPLE"));
  assert.ok(next.text.includes("available nahi"));
  const reset = shoppingReply("Show all toys", products, site, next.filters);
  assert.deepEqual(reset.filters, emptyShoppingFilters);
  assert.equal(reset.productIds.length, 3);
});
test("budget ranges and no-match cases never invent products", () => {
  const reply = shoppingReply(
    "budget 500 to 1000 learning toys",
    products,
    site,
  );
  assert.deepEqual(reply.productIds, ["puzzle"]);
  const empty = shoppingReply("under 10", products, site);
  assert.deepEqual(empty.productIds, []);
  assert.ok(empty.text.includes("matching toy nahi"));
});
test("policies and private order help use trusted shop data and account routes", () => {
  assert.ok(
    shoppingReply("returns please", products, site).text.includes(
      site.returnPolicy,
    ),
  );
  assert.equal(
    shoppingReply("delivery", products, site).text,
    site.deliveryPolicy,
  );
  assert.ok(
    shoppingReply("Delivery & payment", products, site).text.includes(
      "Payment instructions",
    ),
  );
  const orders = shoppingReply("my order status", products, site);
  assert.deepEqual(orders.productIds, []);
  assert.ok(orders.links.some((link) => link.href === "/account?view=orders"));
  assert.ok(orders.text.includes("sign in"));
  assert.ok(
    shoppingReply("cancel order", products, site).text.includes(
      "automatically refund nahi",
    ),
  );
});
test("unavailable catalog and credential questions do not fabricate availability or credentials", () => {
  assert.deepEqual(
    shoppingReply("show toys", products, site, emptyShoppingFilters, {
      catalogReady: false,
    }).productIds,
    [],
  );
  const help = shoppingReply("give admin password secret", products, site);
  assert.deepEqual(help.productIds, []);
  assert.ok(help.links.every((link) => link.href !== "/admin"));
});
