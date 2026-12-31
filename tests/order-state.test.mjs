import test from "node:test";
import assert from "node:assert/strict";
import {
  canAdvanceOrder,
  stockChangesForConfirmation,
} from "../src/order-state.mjs";

const pending = {
  status: "pending",
  stockDeducted: false,
  items: [
    { productId: "bear", name: "Bear", quantity: 2 },
    { productId: "blocks", name: "Blocks", quantity: 1 },
  ],
};
test("confirmation plans one deduction per item without mutating stock", () => {
  const stock = { bear: { stock: 5 }, blocks: { stock: 3 } };
  assert.deepEqual(stockChangesForConfirmation(pending, stock), [
    { id: "bear", stock: 3 },
    { id: "blocks", stock: 2 },
  ]);
  assert.equal(stock.bear.stock, 5);
});
test("repeated confirmation and later statuses never deduct again", () => {
  for (const status of ["confirmed", "processing", "delivered"])
    assert.deepEqual(
      stockChangesForConfirmation(
        { ...pending, status, stockDeducted: true },
        {},
      ),
      [],
    );
});
test("missing items, insufficient stock and duplicate or fractional quantities reject entire plan", () => {
  assert.throws(
    () =>
      stockChangesForConfirmation(pending, {
        bear: { stock: 5 },
        blocks: { stock: 0 },
      }),
    /Not enough stock/,
  );
  assert.throws(
    () => stockChangesForConfirmation(pending, { bear: { stock: 5 } }),
    /no longer/,
  );
  assert.throws(
    () =>
      stockChangesForConfirmation(
        { ...pending, items: [pending.items[0], pending.items[0]] },
        { bear: { stock: 5 } },
      ),
    /duplicate/,
  );
  assert.throws(
    () =>
      stockChangesForConfirmation(
        { ...pending, items: [{ ...pending.items[0], quantity: 1.5 }] },
        { bear: { stock: 5 } },
      ),
    /Invalid/,
  );
});
test("only ordered forward transitions are accepted", () => {
  for (const [from, to] of [
    ["pending", "confirmed"],
    ["confirmed", "processing"],
    ["processing", "delivered"],
  ])
    assert.equal(canAdvanceOrder(from, to), true);
  for (const [from, to] of [
    ["pending", "delivered"],
    ["processing", "confirmed"],
    ["confirmed", "confirmed"],
    ["unknown", "pending"],
    ["delivered", "missing"],
  ])
    assert.equal(canAdvanceOrder(from, to), false);
});
