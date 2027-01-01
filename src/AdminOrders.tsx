import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { Check, Clock, Package, Search, Truck, X } from "lucide-react";
import { db, auth } from "./firebase";
import { advanceOrder, cancelOrder, type ShopOrder } from "./orders";
import { ORDER_STATUSES, canCancelOrder } from "./order-state.mjs";
import CancelOrderDialog from "./CancelOrderDialog";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
const date = (value: ShopOrder["createdAt"]) =>
  value?.toDate?.().toLocaleString("en-IN") || "Saving…";
export default function AdminOrders() {
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState<ShopOrder | null>(null);
  const [cancelling, setCancelling] = useState<ShopOrder | null>(null);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(100)),
      (snapshot) => {
        setOrders(
          snapshot.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as ShopOrder,
          ),
        );
        setReady(true);
        setError("");
      },
      () => {
        setError(
          "Unable to load orders. Please check your connection and reload.",
        );
        setReady(true);
      },
    );
  }, []);
  async function update(order: ShopOrder, next: ShopOrder["status"]) {
    if (!db || busy) return;
    setBusy(order.id);
    setError("");
    setMessage("");
    try {
      await advanceOrder(db, order.id, next);
      setConfirm(null);
      setMessage(
        next === "confirmed"
          ? `Order ${order.id} confirmed. Stock deducted once.`
          : `Order ${order.id} marked ${next}.`,
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not update order. Please retry.",
      );
    } finally {
      setBusy("");
    }
  }
  const shown = orders.filter(
    (order) =>
      (filter === "all" || order.status === filter) &&
      `${order.id} ${order.customer.name} ${order.customer.email} ${order.customer.phone}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="cms-orders">
      <div className="cms-card">
        <div className="cms-card-heading">
          <div>
            <h2>Orders & fulfilment</h2>
            <p>
              Latest 100 requests. Match the order ID with the customer’s
              WhatsApp message before confirming. A saved request does not prove
              a message was sent or payment received.
            </p>
          </div>
          <Package size={24} />
        </div>
        <div className="cms-order-filters">
          <label>
            <Search size={15} />
            <input
              aria-label="Search orders"
              placeholder="Order ID, name, email or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter orders by status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status[0].toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <div className="cms-order-notice error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="cms-order-notice" role="status">
          {message}
        </div>
      )}
      {!ready ? (
        <p className="cms-empty">Loading orders…</p>
      ) : !shown.length ? (
        <div className="cms-card cms-empty">
          No matching orders yet. New website checkout requests appear here
          automatically.
        </div>
      ) : (
        shown.map((order) => (
          <article className="cms-card cms-order-card" key={order.id}>
            <div className="cms-card-heading">
              <div>
                <h2>Order #{order.id}</h2>
                <small>{date(order.createdAt)}</small>
              </div>
              <span className={`cms-order-status ${order.status}`}>
                {order.status}
              </span>
            </div>
            <div className="cms-order-details">
              <div>
                <h3>{order.customer.name}</h3>
                <p>
                  {order.customer.email}
                  <br />
                  {order.customer.phone || "Phone not supplied"}
                </p>
                <p className="cms-order-address">
                  {[
                    order.customer.address,
                    order.customer.city,
                    order.customer.postalCode,
                  ]
                    .filter(Boolean)
                    .join("\n") ||
                    "Address not supplied — confirm on WhatsApp."}
                </p>
              </div>
              <div>
                <ul>
                  {order.items.map((item) => (
                    <li key={item.productId}>
                      <span>
                        {item.name} × {item.quantity}
                        <small>{item.productId}</small>
                      </span>
                      <strong>{money(item.unitPrice * item.quantity)}</strong>
                    </li>
                  ))}
                </ul>
                <p className="cms-order-total">
                  Product total{" "}
                  <strong>
                    {money(
                      order.items.reduce(
                        (sum, item) => sum + item.unitPrice * item.quantity,
                        0,
                      ),
                    )}
                  </strong>
                </p>
                {order.note && (
                  <p className="cms-order-address">Note: {order.note}</p>
                )}
                {order.status === "cancelled" && (
                  <div className="order-cancel-summary">
                    <p>
                      <strong>
                        Cancelled{" "}
                        {order.cancelledAt ? date(order.cancelledAt) : ""}
                      </strong>
                    </p>
                    <p>Reason: {order.cancellationReason}</p>
                    <p>
                      {order.stockRestored
                        ? "Stock restored automatically."
                        : "No stock restoration was needed."}{" "}
                      Refunds are handled separately on WhatsApp.
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="cms-order-actions">
              <small>
                {order.stockRestored
                  ? "Stock restored after cancellation."
                  : order.stockDeducted
                    ? `Stock deducted at confirmation${order.confirmedAt ? ` · ${date(order.confirmedAt)}` : ""}`
                    : "Stock has not been deducted."}{" "}
                · Updated {date(order.updatedAt)}
              </small>
              {order.status === "pending" ? (
                <button
                  className="button"
                  disabled={!!busy}
                  onClick={() => {
                    setError("");
                    setConfirm(order);
                  }}
                >
                  <Check size={16} /> Confirm order
                </button>
              ) : order.status === "confirmed" ? (
                <button
                  className="button"
                  disabled={!!busy}
                  onClick={() => update(order, "processing")}
                >
                  <Clock size={16} /> Mark processing
                </button>
              ) : order.status === "processing" ? (
                <button
                  className="button"
                  disabled={!!busy}
                  onClick={() => update(order, "delivered")}
                >
                  <Truck size={16} /> Mark delivered
                </button>
              ) : order.status === "delivered" ? (
                <span>
                  <Check size={16} /> Delivered
                </span>
              ) : (
                <span>Cancelled</span>
              )}
              {canCancelOrder(order.status, true) && (
                <button
                  className="outline-button order-cancel-button"
                  disabled={!!busy}
                  onClick={() => setCancelling(order)}
                >
                  Cancel order
                </button>
              )}
            </div>
          </article>
        ))
      )}
      {confirm && (
        <div className="cms-order-modal-backdrop">
          <section
            className="cms-card cms-order-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm order and deduct stock"
          >
            <button
              className="icon-button cms-order-modal-close"
              aria-label="Close confirmation"
              disabled={!!busy}
              onClick={() => setConfirm(null)}
            >
              <X size={20} />
            </button>
            <h2>Confirm this order?</h2>
            <p>
              Order #{confirm.id} · {confirm.customer.name}
            </p>
            <ul>
              {confirm.items.map((item) => (
                <li key={item.productId}>
                  {item.name}: deduct {item.quantity}
                </li>
              ))}
            </ul>
            <p>
              Check payment and delivery arrangements on WhatsApp first. All
              items are checked again; insufficient stock blocks the entire
              confirmation.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="cms-button-row">
              <button
                className="button"
                disabled={!!busy}
                onClick={() => update(confirm, "confirmed")}
              >
                {busy ? "Confirming…" : "Confirm & deduct stock"}
              </button>
              <button
                className="outline-button"
                disabled={!!busy}
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}
      {cancelling && (
        <CancelOrderDialog
          order={cancelling}
          onClose={() => setCancelling(null)}
          onConfirm={async (reason) => {
            if (!db || !auth?.currentUser)
              throw new Error("Please sign in again.");
            await cancelOrder(db, cancelling.id, reason, auth.currentUser);
            setMessage(
              `Order ${cancelling.id} cancelled. Any deducted stock was restored once.`,
            );
          }}
        />
      )}
    </section>
  );
}
