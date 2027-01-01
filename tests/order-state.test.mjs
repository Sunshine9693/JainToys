import test from "node:test";
import assert from "node:assert/strict";
import {
  canAdvanceOrder,
  stockChangesForConfirmation,
  stockChangesForCancellation,
  canCancelOrder,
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
test("cancellation restores exactly the deducted quantities and leaves pending stock unchanged", () => {
  assert.deepEqual(stockChangesForCancellation(pending, {}), []);
  const order = { ...pending, status: "confirmed", stockDeducted: true };
  const inventory = { bear: { stock: 3 }, blocks: { stock: 2 } };
  assert.deepEqual(stockChangesForCancellation(order, inventory), [
    { id: "bear", stock: 5 },
    { id: "blocks", stock: 3 },
  ]);
  assert.equal(inventory.bear.stock, 3);
  assert.deepEqual(
    stockChangesForCancellation(
      { ...order, status: "cancelled", stockRestored: true },
      {},
    ),
    [],
  );
});
test("customer and admin cancellation cutoffs do not permit cancelling delivered orders", () => {
  assert.equal(canCancelOrder("pending"), true);
  assert.equal(canCancelOrder("confirmed"), true);
  assert.equal(canCancelOrder("processing"), false);
  assert.equal(canCancelOrder("processing", true), true);
  assert.equal(canCancelOrder("delivered", true), false);
  assert.equal(canCancelOrder("cancelled", true), false);
  assert.equal(canAdvanceOrder("delivered", "cancelled"), false);
  assert.equal(canAdvanceOrder("cancelled", "processing"), false);
});
test("cancellation fails for missing catalog items, duplicate quantities and stock overflow", () => {
  const order = { ...pending, status: "confirmed", stockDeducted: true };
  assert.throws(
    () => stockChangesForCancellation(order, { bear: { stock: 3 } }),
    /no longer/,
  );
  assert.throws(
    () =>
      stockChangesForCancellation(order, {
        bear: { stock: 1000000 },
        blocks: { stock: 2 },
      }),
    /corrected/,
  );
  assert.throws(
    () =>
      stockChangesForCancellation(
        { ...order, items: [pending.items[0], pending.items[0]] },
        { bear: { stock: 3 } },
      ),
    /duplicate/,
  );
  assert.throws(
    () => stockChangesForCancellation({ ...order, status: "delivered" }, {}),
    /cannot be cancelled/,
  );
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
