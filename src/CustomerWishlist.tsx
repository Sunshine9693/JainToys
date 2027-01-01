import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { ArrowRight, Heart, Trash2 } from "lucide-react";
import { db } from "./firebase";
import type { Product } from "./data";
import { ManagedImage } from "./media";
import { browserWishlist, useWishlist } from "./wishlist";

export default function CustomerWishlist({
  wishlist,
}: {
  wishlist: ReturnType<typeof useWishlist>;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [imported, setImported] = useState(false);
  useEffect(() => {
    setReady(false);
    setCatalogError(false);
    if (!db) return;
    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        setProducts(
          snapshot.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as Product,
          ),
        );
        setReady(true);
      },
      () => {
        setReady(true);
        setCatalogError(true);
      },
    );
  }, [retry]);
  async function action(task: () => Promise<void>) {
    setError("");
    try {
      await task();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not update your wishlist. Please retry.",
      );
    }
  }
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(value);
  return (
    <section aria-label="My wishlist">
      <div className="account-card">
        <div className="account-card-title">
          <div>
            <h2>My wishlist</h2>
            <p>
              Little favourites saved to your account, ready whenever you are.
            </p>
          </div>
          <Heart size={24} />
        </div>
        <p className="customer-order-explainer">
          Tap a toy’s heart to save it. Your wishlist follows your account
          across devices. Saving a toy does not reserve stock.
        </p>
        {!imported && browserWishlist().length > 0 && (
          <button
            className="outline-button"
            disabled={!wishlist.ready || wishlist.busy}
            onClick={() =>
              action(async () => {
                await wishlist.importBrowser();
                setImported(true);
              })
            }
          >
            Import this browser’s saved toys
          </button>
        )}
      </div>
      {error && (
        <div className="account-notice error" role="alert">
          {error}
        </div>
      )}
      {wishlist.error || catalogError ? (
        <div className="account-notice error" role="alert">
          <span>
            {wishlist.error || "Could not load toy details. Please retry."}
          </span>
          <button
            className="account-text-button"
            onClick={() => {
              wishlist.retry();
              setRetry((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : !wishlist.ready || !ready ? (
        <p role="status">Loading your wishlist…</p>
      ) : wishlist.ids.length === 0 ? (
        <section className="account-card account-collection-empty">
          <Heart size={34} />
          <h2>A little love starts here.</h2>
          <p>Save toys you love using the heart on each product.</p>
          <a className="button" href="/#shop">
            Discover toys <ArrowRight size={16} />
          </a>
        </section>
      ) : (
        <div className="customer-wishlist-grid">
          {wishlist.ids.map((id) => {
            const product = products.find((product) => product.id === id);
            return (
              <article className="account-card customer-wishlist-card" key={id}>
                {product ? (
                  <>
                    <a
                      className="customer-wishlist-image"
                      href={`/?product=${encodeURIComponent(id)}`}
                    >
                      <ManagedImage src={product.image} alt={product.name} />
                    </a>
                    <div className="customer-wishlist-info">
                      <small>{product.category}</small>
                      <h3>{product.name}</h3>
                      <strong>{money(product.price)}</strong>
                      <span
                        className={
                          product.stock > 0 ? "available" : "unavailable"
                        }
                      >
                        {product.stock > 0 ? "In stock" : "Out of stock"}
                      </span>
                      <a
                        className="outline-button"
                        href={`/?product=${encodeURIComponent(id)}`}
                      >
                        View toy <ArrowRight size={14} />
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="customer-wishlist-info">
                    <Heart size={25} />
                    <h3>This toy is no longer available.</h3>
                    <p>You can remove it from your wishlist.</p>
                  </div>
                )}
                <button
                  className="account-text-button customer-wishlist-remove"
                  aria-label={`Remove ${product?.name || "unavailable toy"} from wishlist`}
                  disabled={wishlist.busy}
                  onClick={() => action(() => wishlist.remove(id))}
                >
                  <Trash2 size={14} /> Remove
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
