import {
  collection,
  doc,
  runTransaction,
  getDocFromServer,
  serverTimestamp,
  type Firestore,
  type Timestamp,
} from "firebase/firestore";
import type { Product } from "./data";
import type { User } from "firebase/auth";
import {
  canAdvanceOrder,
  ORDER_PROGRESS,
  stockChangesForConfirmation,
  canCancelOrder,
  stockChangesForCancellation,
} from "./order-state.mjs";

export type OrderCustomer = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
};
export type OrderItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
};
export type ShopOrder = {
  id: string;
  uid: string;
  customer: OrderCustomer;
  items: OrderItem[];
  productIds: string[];
  note: string;
  status: "pending" | "confirmed" | "processing" | "delivered" | "cancelled";
  stockDeducted: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  confirmedAt: Timestamp | null;
  cancelledAt?: Timestamp;
  cancelledBy?: string;
  cancelledByRole?: "admin" | "customer";
  cancelledFrom?: string;
  cancellationReason?: string;
  stockRestored?: boolean;
  stockRestoredAt?: Timestamp | null;
  restorationId?: string | null;
};

// Persist the attempt ID before writing. A retry of the same bag resumes a pending
// order instead of creating another request when returning from WhatsApp.
export async function createOrder(
  database: Firestore,
  uid: string,
  customer: OrderCustomer,
  bag: { product: Product; quantity: number }[],
  note: string,
) {
  if (!bag.length || bag.length > 10)
    throw new Error(
      "Please order between 1 and 10 different products at a time.",
    );
  const signature = JSON.stringify([
    uid,
    bag.map((i) => [i.product.id, i.quantity, i.product.price]),
    customer,
    note,
  ]);
  // Only the digest and random document ID are persisted, never contact details.
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(signature),
  );
  const digest = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  let previous: { digest: string; id: string } | null = null;
  try {
    previous = JSON.parse(
      localStorage.getItem("jaintoyss-order-attempt") || "null",
    );
  } catch {}
  const candidate = doc(collection(database, "orders"));
  const attempt =
    previous?.digest === digest && /^[a-zA-Z0-9]{20}$/.test(previous.id)
      ? doc(database, "orders", previous.id)
      : candidate;
  try {
    localStorage.setItem(
      "jaintoyss-order-attempt",
      JSON.stringify({ digest, id: attempt.id }),
    );
  } catch {}
  const result = await runTransaction(database, async (tx) => {
    const old = await tx.get(attempt);
    if (
      old.exists() &&
      old.data().uid === uid &&
      old.data().status === "pending"
    )
      return { id: attempt.id, ...old.data() } as ShopOrder;
    const target = old.exists() ? candidate : attempt;
    const snapshots = await Promise.all(
      bag.map((item) => tx.get(doc(database, "products", item.product.id))),
    );
    const seen = new Set<string>();
    const items: OrderItem[] = snapshots.map((snapshot, index) => {
      const requested = bag[index];
      const p = snapshot.data();
      if (
        seen.has(requested.product.id) ||
        !Number.isSafeInteger(requested.quantity) ||
        requested.quantity < 1
      )
        throw new Error("Invalid quantities. Please update your bag.");
      seen.add(requested.product.id);
      if (!p || p.stock < requested.quantity)
        throw new Error(
          `${requested.product.name} is not available in the requested quantity.`,
        );
      if (p.price !== requested.product.price)
        throw new Error(
          `${requested.product.name} has a new price. Please reload your bag.`,
        );
      return {
        productId: snapshot.id,
        name: p.name,
        quantity: requested.quantity,
        unitPrice: p.price,
      };
    });
    const data = {
      uid,
      customer,
      items,
      productIds: items.map((i) => i.productId),
      note,
      status: "pending" as const,
      stockDeducted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      confirmedAt: null,
    };
    tx.set(target, data);
    return { id: target.id, ...data };
  });
  try {
    localStorage.setItem(
      "jaintoyss-order-attempt",
      JSON.stringify({ digest, id: result.id }),
    );
  } catch {}
  return result;
}

export async function advanceOrder(
  database: Firestore,
  id: string,
  next: ShopOrder["status"],
) {
  if (next === "cancelled")
    throw new Error("Use Cancel order to restore stock safely.");
  try {
    return await runTransaction(database, async (tx) => {
      const ref = doc(database, "orders", id);
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) throw new Error("Order no longer exists.");
      const order = snapshot.data() as Omit<ShopOrder, "id">;
      if (
        order.stockDeducted &&
        next !== "pending" &&
        ORDER_PROGRESS.indexOf(order.status) >= ORDER_PROGRESS.indexOf(next)
      )
        return;
      if (!canAdvanceOrder(order.status, next))
        throw new Error(
          "This order has already changed. Refresh and use its next status.",
        );
      if (next === "confirmed") {
        if (order.stockDeducted)
          throw new Error("Stock has already been deducted for this order.");
        const snapshots = await Promise.all(
          order.items.map((item) =>
            tx.get(doc(database, "products", item.productId)),
          ),
        );
        const current = Object.fromEntries(
          snapshots.filter((s) => s.exists()).map((s) => [s.id, s.data()]),
        );
        const changes = stockChangesForConfirmation(
          order,
          current as Record<string, { stock: number }>,
        );
        for (const change of changes)
          tx.update(doc(database, "products", change.id), {
            stock: change.stock,
          });
        tx.update(ref, {
          status: next,
          stockDeducted: true,
          confirmedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (!order.stockDeducted)
          throw new Error(
            "Confirm this order before updating its delivery status.",
          );
        tx.update(ref, { status: next, updatedAt: serverTimestamp() });
      }
    });
  } catch (error) {
    // Concurrent commits can be rejected by status-transition rules before the
    // SDK retries. Treat an already completed transition as an idempotent success.
    if (
      ["permission-denied", "aborted"].includes(
        (error as { code?: string }).code || "",
      )
    ) {
      try {
        const current = await getDocFromServer(doc(database, "orders", id));
        const value = current.data();
        if (
          value?.stockDeducted === true &&
          next !== "pending" &&
          ORDER_PROGRESS.indexOf(value.status) >= ORDER_PROGRESS.indexOf(next)
        )
          return;
      } catch {}
    }
    throw error;
  }
}

export async function cancelOrder(
  database: Firestore,
  id: string,
  reason: string,
  user: User,
) {
  const trimmed = reason.trim();
  if (trimmed.length < 3 || trimmed.length > 500)
    throw new Error(
      "Enter a cancellation reason between 3 and 500 characters.",
    );
  const token = await user.getIdTokenResult();
  const admin = token.claims.admin === true && user.emailVerified;
  if (!user.emailVerified)
    throw new Error("Verify your email before cancelling an order.");
  try {
    return await runTransaction(database, async (transaction) => {
      const ref = doc(database, "orders", id);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) throw new Error("Order no longer exists.");
      const order = snapshot.data() as Omit<ShopOrder, "id">;
      if (!admin && order.uid !== user.uid)
        throw new Error("You can cancel only your own orders.");
      if (order.status === "cancelled") return;
      if (!canCancelOrder(order.status, admin))
        throw new Error(
          order.status === "delivered"
            ? "Delivered orders cannot be cancelled. Contact the shop about a return."
            : "This order is already processing. Please contact the shop for cancellation.",
        );
      const snapshots = order.stockDeducted
        ? await Promise.all(
            order.items.map((item) =>
              transaction.get(doc(database, "products", item.productId)),
            ),
          )
        : [];
      const products = Object.fromEntries(
        snapshots
          .filter((snapshot) => snapshot.exists())
          .map((snapshot) => [snapshot.id, snapshot.data()]),
      );
      const changes = stockChangesForCancellation(
        order,
        products as Record<string, { stock: number }>,
      );
      if (changes.length) {
        transaction.set(doc(database, "stockReturns", id), {
          orderId: id,
          uid: order.uid,
          actorUid: user.uid,
          createdAt: serverTimestamp(),
          quantities: Object.fromEntries(
            order.items.map((item) => [item.productId, item.quantity]),
          ),
        });
        for (const change of changes)
          transaction.update(doc(database, "products", change.id), {
            stock: change.stock,
            lastStockReturnId: id,
          });
      }
      transaction.update(ref, {
        status: "cancelled",
        updatedAt: serverTimestamp(),
        cancelledAt: serverTimestamp(),
        cancelledBy: user.uid,
        cancelledByRole: admin ? "admin" : "customer",
        cancelledFrom: order.status,
        cancellationReason: trimmed,
        stockRestored: changes.length > 0,
        stockRestoredAt: changes.length ? serverTimestamp() : null,
        restorationId: changes.length ? id : null,
      });
    });
  } catch (error) {
    if (
      ["permission-denied", "aborted"].includes(
        (error as { code?: string }).code || "",
      )
    ) {
      try {
        const current = await getDocFromServer(doc(database, "orders", id));
        if (current.data()?.status === "cancelled") return;
      } catch {}
    }
    throw error;
  }
}
