import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { ArrowRight, MessageCircle, Package, RefreshCw } from "lucide-react";
import { db, auth } from "./firebase";
import { cancelOrder, type ShopOrder } from "./orders";
import { ORDER_PROGRESS, canCancelOrder } from "./order-state.mjs";
import CancelOrderDialog from "./CancelOrderDialog";
import { whatsappLink } from "./order.mjs";
import { useSiteSettings } from "./site";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
const date = (value: ShopOrder["createdAt"]) =>
  value?.toDate?.().toLocaleString("en-IN") || "Saving…";
export default function CustomerOrders({
  uid,
  verified,
}: {
  uid: string;
  verified: boolean;
}) {
  const { site } = useSiteSettings();
  const [rows, setRows] = useState<ShopOrder[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [count, setCount] = useState(20);
  const [retry, setRetry] = useState(0);
  const [cancelling, setCancelling] = useState<ShopOrder | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setReady(false);
    setError("");
    if (!db || !verified) return;
    return onSnapshot(
      query(
        collection(db, "orders"),
        where("uid", "==", uid),
        orderBy("createdAt", "desc"),
        limit(count),
      ),
      (snapshot) => {
        setRows(
          snapshot.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as ShopOrder,
          ),
        );
        setReady(true);
        setError("");
      },
      () => {
        setReady(true);
        setError(
          "Your orders could not be loaded. Please check your connection and retry.",
        );
      },
    );
  }, [uid, verified, count, retry]);
  if (!verified)
    return (
      <section className="account-card account-collection-empty">
        <Package size={32} />
        <h2>Verify your email first.</h2>
        <p>
          Open your verification email, then refresh verification from My
          profile to view and place orders.
        </p>
        <a className="button" href="/account">
          Go to my profile <ArrowRight size={16} />
        </a>
      </section>
    );
  return (
    <section className="customer-orders" aria-label="My orders">
      <div className="account-card">
        <div className="account-card-title">
          <div>
            <h2>My orders</h2>
            <p>
              Your order status updates here as our shop confirms, processes and
              delivers it.
            </p>
          </div>
          <Package size={24} />
        </div>
        <p className="customer-order-explainer">
          Pending requests await shop confirmation. Payment and delivery
          arrangements are handled on WhatsApp; an order status is not a payment
          receipt.
        </p>
      </div>
      {message && (
        <div className="account-notice success" role="status">
          {message}
        </div>
      )}
      {error ? (
        <div className="account-notice error" role="alert">
          <span>{error}</span>
          <button
            className="account-text-button"
            onClick={() => setRetry((value) => value + 1)}
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : !ready ? (
        <p role="status">Loading your orders…</p>
      ) : rows.length === 0 ? (
        <section className="account-card account-collection-empty">
          <Package size={34} />
          <h2>Your next little joy is waiting.</h2>
          <p>
            Orders placed through website checkout will appear here. Older
            WhatsApp-only conversations do not have a website order record.
          </p>
          <a className="button" href="/#shop">
            Explore toys <ArrowRight size={16} />
          </a>
        </section>
      ) : (
        <>
          {rows.map((order) => (
            <article
              className="account-card customer-order-card"
              key={order.id}
            >
              <div className="customer-order-title">
                <div>
                  <h2>Order #{order.id}</h2>
                  <p>Placed {date(order.createdAt)}</p>
                </div>
                <span className={`customer-order-status ${order.status}`}>
                  {order.status === "pending"
                    ? "Pending confirmation"
                    : order.status}
                </span>
              </div>
              {order.status === "cancelled" ? (
                <div className="order-cancel-summary">
                  <p>
                    <strong>
                      Cancelled{" "}
                      {order.cancelledAt ? date(order.cancelledAt) : ""}
                    </strong>
                  </p>
                  <p>Reason: {order.cancellationReason}</p>
                  <p>
                    Contact the shop on WhatsApp for any refund arrangements.
                  </p>
                </div>
              ) : (
                <ol
                  className="customer-order-progress"
                  aria-label="Order progress"
                >
                  {ORDER_PROGRESS.map((step, index) => (
                    <li
                      key={step}
                      className={
                        index <= ORDER_PROGRESS.indexOf(order.status)
                          ? "complete"
                          : ""
                      }
                      aria-current={step === order.status ? "step" : undefined}
                    >
                      <span>{index + 1}</span>
                      {step === "pending"
                        ? "Requested"
                        : step[0].toUpperCase() + step.slice(1)}
                    </li>
                  ))}
                </ol>
              )}
              <ul className="customer-order-items">
                {order.items.map((item) => (
                  <li key={item.productId}>
                    <span>
                      {item.name}
                      <small>
                        Quantity: {item.quantity} · {money(item.unitPrice)} each
                      </small>
                    </span>
                    <strong>{money(item.quantity * item.unitPrice)}</strong>
                  </li>
                ))}
              </ul>
              <div className="customer-order-total">
                <span>Product total</span>
                <strong>
                  {money(
                    order.items.reduce(
                      (sum, item) => sum + item.unitPrice * item.quantity,
                      0,
                    ),
                  )}
                </strong>
              </div>
              <details className="customer-order-delivery">
                <summary>Delivery & order details</summary>
                <p>
                  {order.customer.name}
                  <br />
                  {order.customer.phone || "Phone not supplied"}
                </p>
                <p>
                  {[
                    order.customer.address,
                    order.customer.city,
                    order.customer.postalCode,
                  ]
                    .filter(Boolean)
                    .join("\n") || "Confirm your delivery address on WhatsApp."}
                </p>
                {order.note && <p>Note: {order.note}</p>}
                <small>
                  Delivery charges are confirmed separately on WhatsApp.
                </small>
              </details>
              <div className="customer-order-footer">
                <small>Updated {date(order.updatedAt)}</small>
                {canCancelOrder(order.status) && (
                  <button
                    className="account-text-button order-cancel-button"
                    onClick={() => setCancelling(order)}
                  >
                    Cancel order
                  </button>
                )}
                <a
                  href={whatsappLink(
                    `Hello ${site.brandName}! I have a question about Order ID: ${order.id}.`,
                    site.whatsappNumber,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={15} /> Ask about this order
                </a>
              </div>
            </article>
          ))}
          {rows.length >= count && (
            <button
              className="outline-button full"
              onClick={() => setCount((value) => value + 20)}
            >
              Load older orders
            </button>
          )}
        </>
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
              `Order ${cancelling.id} cancelled. Contact the shop if you have already paid.`,
            );
          }}
        />
      )}
    </section>
  );
}
