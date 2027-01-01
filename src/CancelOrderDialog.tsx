import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { ShopOrder } from "./orders";
import "./cancel-order.css";

export default function CancelOrderDialog({
  order,
  onClose,
  onConfirm,
}: {
  order: ShopOrder;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const title = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm(reason);
      onClose();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not cancel this order. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="cancel-order-backdrop">
      <div
        className="cancel-order-dialog"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !busy) onClose();
          if (event.key === "Tab") {
            const nodes = panel.current?.querySelectorAll<HTMLElement>(
              "button:not(:disabled),textarea:not(:disabled)",
            );
            if (!nodes?.length) return;
            const first = nodes[0],
              last = nodes[nodes.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <button
          className="icon-button cancel-order-close"
          aria-label="Close cancellation"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <h2 id={title}>Cancel this order?</h2>
        <p className="cancel-order-id">Order #{order.id}</p>
        <p>
          {order.stockDeducted
            ? "The ordered quantities will be restored to inventory once when cancellation succeeds."
            : "This request has not reduced inventory. Cancelling it will not change stock."}
        </p>
        <p>
          Cancellation does not automatically refund a payment. Arrange any
          refund directly with the shop on WhatsApp.
        </p>
        <form onSubmit={submit}>
          <label>
            Cancellation reason
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              minLength={3}
              maxLength={500}
              rows={3}
              placeholder="Tell us why you are cancelling"
              disabled={busy}
            />
          </label>
          {error && (
            <p className="cancel-order-error" role="alert">
              {error}
            </p>
          )}
          <div className="cancel-order-buttons">
            <button
              className="outline-button"
              type="button"
              disabled={busy}
              onClick={onClose}
            >
              Keep order
            </button>
            <button
              className="button"
              disabled={busy || reason.trim().length < 3}
            >
              {busy ? "Cancelling…" : "Confirm cancellation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
