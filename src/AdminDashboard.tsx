import { useEffect, useState, type FormEvent } from "react";
import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Gift,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Palette,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { auth, db } from "./firebase";
import { type Product } from "./data";
import { defaultSite, useSiteSettings, type SiteSettings } from "./site";
import { ImagePicker, ManagedImage, uploadImage } from "./media";
import { validateSite, validImageSource } from "./site-validation.mjs";
import { whatsappLink } from "./order.mjs";
import "./admin.css";
import BrandMark from "./BrandMark";
import { requestVerification } from "./auth-emails";
import { verificationError } from "./email-status.mjs";
import AdminOrders from "./AdminOrders";

const tabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products & inventory", icon: Package },
  { id: "orders", label: "Orders & fulfilment", icon: Truck },
  { id: "homepage", label: "Homepage & hero", icon: LayoutTemplate },
  { id: "categories", label: "Shop categories", icon: Gift },
  { id: "story", label: "About & story", icon: FileText },
  { id: "contact", label: "Contact & policies", icon: MapPin },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "media", label: "Image library", icon: ImageIcon },
  { id: "history", label: "Publish history", icon: Clock },
];
const price = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
type MediaAsset = { id: string; fileName: string; createdAt: string };
type History = { id: string; savedAt: string; settings: SiteSettings };

export default function AdminDashboard() {
  const [access, setAccess] = useState<{
    user: User | null;
    isAdmin: boolean;
    ready: boolean;
  }>({ user: null, isAdmin: false, ready: false });
  const { site, ready: siteReady, error: siteError } = useSiteSettings();
  const [draft, setDraft] = useState<SiteSettings>(defaultSite);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [editingStock, setEditingStock] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "product" | "media";
    id: string;
    name: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [resetMode, setResetMode] = useState(false);
  const [catalogReady, setCatalogReady] = useState(false);
  useEffect(() => {
    if (!auth) {
      setAccess({ user: null, isAdmin: false, ready: true });
      return;
    }
    let active = true;
    const unsub = onIdTokenChanged(auth, async (u) => {
      if (!u) {
        if (active) setAccess({ user: null, isAdmin: false, ready: true });
        return;
      }
      try {
        const t = await u.getIdTokenResult();
        if (active)
          setAccess({
            user: u,
            isAdmin: t.claims.admin === true && u.emailVerified,
            ready: true,
          });
      } catch {
        if (active) {
          setAccess({ user: u, isAdmin: false, ready: true });
          setError("Unable to verify admin access. Please sign in again.");
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);
  useEffect(() => {
    if (!dirty) setDraft(site);
  }, [site, dirty]);
  useEffect(() => {
    if (!db || !access.isAdmin) return;
    return onSnapshot(
      collection(db, "products"),
      (s) => {
        setProducts(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Product));
        setCatalogReady(true);
      },
      () => setError("Unable to load products. Check your connection."),
    );
  }, [access.isAdmin]);
  useEffect(() => {
    if (!db || !access.isAdmin) return;
    return onSnapshot(
      query(
        collection(db, "mediaIndex"),
        orderBy("createdAt", "desc"),
        limit(80),
      ),
      (s) =>
        setMedia(
          s.docs.map((d) => ({
            id: d.id,
            fileName: d.data().fileName,
            createdAt: d.data().createdAt,
          })),
        ),
      () => setError("Unable to load image library. Please reconnect."),
    );
  }, [access.isAdmin]);
  useEffect(() => {
    if (!db || !access.isAdmin) return;
    return onSnapshot(
      query(
        collection(db, "siteHistory"),
        orderBy("savedAt", "desc"),
        limit(12),
      ),
      (s) =>
        setHistory(s.docs.map((d) => ({ id: d.id, ...d.data() }) as History)),
      () => setError("Unable to load publish history."),
    );
  }, [access.isAdmin]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  function update<K extends keyof SiteSettings>(
    key: K,
    value: SiteSettings[K],
  ) {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
    setError("");
    setMessage("");
  }
  function navigate(id: string) {
    setTab(id);
    setMobileMenu(false);
    setError("");
    setMessage("");
    setEditing(null);
    setSearch("");
    window.scrollTo({ top: 0 });
  }
  async function refreshAccess() {
    if (!auth?.currentUser) return;
    setBusy(true);
    try {
      await auth.currentUser.reload();
      const t = await auth.currentUser.getIdTokenResult(true);
      setAccess({
        user: auth.currentUser,
        isAdmin: t.claims.admin === true && auth.currentUser.emailVerified,
        ready: true,
      });
    } catch {
      setError("Could not refresh access. Please sign in again.");
    } finally {
      setBusy(false);
    }
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!auth) {
      setError("Firebase is not configured.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const f = new FormData(e.currentTarget);
    try {
      if (resetMode) {
        await sendPasswordResetEmail(auth, String(f.get("email")).trim());
        setMessage(
          "Reset requested. Check your inbox and spam folder. Delivery may take a few minutes.",
        );
      } else {
        await signInWithEmailAndPassword(
          auth,
          String(f.get("email")).trim(),
          String(f.get("password")),
        );
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(
        code === "auth/too-many-requests"
          ? "Too many attempts. Please wait before trying again."
          : code === "auth/invalid-credential"
            ? "Incorrect email or password."
            : "Unable to sign in. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    if (!db || !access.isAdmin || !siteReady || siteError) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      validateSite(draft);
      const names = draft.categories.map((c) => c.name.trim());
      const orphan = products.find((p) => !names.includes(p.category));
      if (orphan)
        throw new Error(
          `“${orphan.name}” still uses category “${orphan.category}”. Move its products before removing or renaming that category.`,
        );
      const next = {
        ...draft,
        categories: draft.categories.map((c) => ({
          ...c,
          name: c.name.trim(),
        })),
        updatedAt: new Date().toISOString(),
        revision: draft.revision + 1,
      };
      const ref = doc(db, "site", "config");
      const historyRef = doc(db, "siteHistory", crypto.randomUUID());
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(ref);
        const current = snapshot.data();
        if ((current?.revision || 0) !== draft.revision)
          throw new Error(
            "The website was updated in another session. Discard your draft to load the latest version before publishing.",
          );
        transaction.set(historyRef, {
          settings: { ...defaultSite, ...(current || {}) },
          savedAt: next.updatedAt,
        });
        transaction.set(ref, next);
      });
      setDraft(next);
      setDirty(false);
      setMessage("Published successfully. Your website is now up to date.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to publish. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing || !db) return;
    setBusy(true);
    setError("");
    try {
      if (!editing.name.trim()) throw new Error("Enter a product name.");
      if (!validImageSource(editing.image))
        throw new Error("Choose a product image from your phone, computer or image library.");
      if (editing.originalPrice < editing.price)
        throw new Error("Original price cannot be less than selling price.");
      if (!site.categories.some((c) => c.name === editing.category))
        throw new Error("Publish this category before assigning products.");
      const { id, ...data } = editing;
      const productRef = doc(db, "products", id);
      await runTransaction(db, async (transaction) => {
        const current = await transaction.get(productRef);
        if (current.exists() && current.data().stock !== editingStock)
          throw new Error(
            "Stock changed while you were editing. Reopen this product and apply your changes to its latest stock.",
          );
        if (!current.exists() && editingStock !== null)
          throw new Error(
            "This product was deleted. Please reload your products.",
          );
        transaction.set(productRef, { ...data, name: data.name.trim() });
      });
      setEditing(null);
      setMessage("Product saved. Your catalog is updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save the product.");
    } finally {
      setBusy(false);
    }
  }
  function newProduct() {
    setEditingStock(null);
    setEditing({
      id: crypto.randomUUID(),
      name: "",
      category: site.categories[0]?.name || "Soft toys",
      price: 1,
      originalPrice: 1,
      stock: 0,
      age: "0+ years",
      image: "",
      color: "#e8eeea",
      badge: "",
      description: "",
    });
    setError("");
    setMessage("");
  }
  async function confirmDelete() {
    if (!deleteTarget || !db) return;
    setBusy(true);
    setError("");
    try {
      if (deleteTarget.type === "media") {
        const ref = `media:${deleteTarget.id}`;
        if (
          JSON.stringify(site).includes(ref) ||
          JSON.stringify(draft).includes(ref) ||
          products.some((p) => p.image === ref) ||
          history.some((h) => JSON.stringify(h.settings).includes(ref))
        )
          throw new Error(
            "This image is used by the website, a product, a draft or a saved version. Keep it so those images remain available.",
          );
      }
      if (deleteTarget.type === "media") {
        const batch = writeBatch(db);
        batch.delete(doc(db, "media", deleteTarget.id));
        batch.delete(doc(db, "mediaIndex", deleteTarget.id));
        await batch.commit();
      } else {
        await deleteDoc(doc(db, "products", deleteTarget.id));
      }
      setMessage(
        `${deleteTarget.type === "product" ? "Product" : "Image"} deleted.`,
      );
      setDeleteTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete.");
    } finally {
      setBusy(false);
    }
  }
  const field = (
    key: keyof SiteSettings,
    label: string,
    options: { area?: boolean; type?: string; hint?: string } = {},
  ) => (
    <label key={key}>
      {label}
      {options.area ? (
        <textarea
          value={String(draft[key])}
          onChange={(e) => update(key, e.target.value as never)}
          maxLength={3000}
          rows={3}
        />
      ) : (
        <input
          type={options.type || "text"}
          value={String(draft[key])}
          onChange={(e) => update(key, e.target.value as never)}
          maxLength={
            key === "heroTitle" || key === "heroTitleSecond" ? 90 : 3000
          }
        />
      )}
      {options.hint && <small>{options.hint}</small>}
    </label>
  );
  const imageField = (key: "heroImage" | "storyImage", label: string) => (
    <ImagePicker
      label={label}
      value={draft[key]}
      library={media}
      onChange={(value) => update(key, value)}
    />
  );
  const feedback = (
    <>
      {error && (
        <div className="cms-alert error" role="alert">
          <ShieldCheck size={18} />
          {error}
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {message && (
        <div className="cms-alert success" role="status">
          <Check size={18} />
          {message}
          <button
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
  if (!access.ready)
    return (
      <main className="cms-loading">
        <span className="cms-spinner" />
        <p>Checking secure admin access…</p>
      </main>
    );
  if (!access.user)
    return (
      <main className="cms-login">
        <div className="cms-login-story">
          <BrandMark name={site.brandName} />
          <div>
            <span className="cms-kicker">YOUR SHOP, YOUR LITTLE WORLD.</span>
            <h1>
              A little behind
              <br />
              the scenes.
            </h1>
            <p>
              Everything you need to bring your shop to life, in one happy
              place.
            </p>
            <ManagedImage
              src={site.heroImage}
              alt={`${site.brandName} toy collection`}
            />
          </div>
          <span>{site.brandName.toUpperCase()} · STORE MANAGEMENT</span>
        </div>
        <div className="cms-login-form">
          <a href="/" className="text-link">
            <ArrowLeft size={15} /> Back to the shop
          </a>
          <div className="cms-login-inner">
            <div className="cms-login-icon">
              <ShieldCheck size={26} />
            </div>
            <span className="cms-kicker">
              {site.brandName.toUpperCase()} ADMIN PORTAL
            </span>
            <h2>{resetMode ? "Reset your password" : "Welcome back."}</h2>
            <p>
              {resetMode
                ? "We’ll send a password reset link to your admin email."
                : "Sign in to manage your website and products."}
            </p>
            <form onSubmit={login}>
              <label>
                Admin email
                <input
                  name="email"
                  type="email"
                  autoComplete="username"
                  defaultValue="jaintoysswale@gmail.com"
                  required
                />
              </label>
              {!resetMode && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                  />
                </label>
              )}
              {feedback}
              <button className="button full" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : resetMode
                    ? "Send reset email"
                    : "Open admin dashboard"}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="cms-login-reset"
                onClick={() => {
                  setResetMode(!resetMode);
                  setError("");
                  setMessage("");
                }}
              >
                {resetMode ? "Back to sign in" : "Forgot password?"}
              </button>
            </form>
            <div className="secure-note">
              <ShieldCheck size={14} /> Access is restricted to verified
              administrators.
            </div>
          </div>
        </div>
      </main>
    );
  if (!access.isAdmin)
    return (
      <main className="cms-loading">
        <ShieldCheck size={42} />
        <h2>
          {access.user.emailVerified
            ? "Administrator access required"
            : "Verify your email first"}
        </h2>
        <p>Signed in as {access.user.email}</p>
        <p>
          {access.user.emailVerified
            ? "This account does not have administrator permissions."
            : "Open the verification link in your inbox, then refresh access."}
        </p>
        {feedback}
        <div className="cms-button-row">
          <button className="button" disabled={busy} onClick={refreshAccess}>
            Refresh access
          </button>
          {!access.user.emailVerified && (
            <button
              className="outline-button"
              disabled={busy}
              onClick={async () => {
                if (!auth?.currentUser) return;
                setBusy(true);
                setError("");
                setMessage("");
                try {
                  const result = await requestVerification(auth.currentUser);
                  if (result.accepted) setMessage(result.message);
                  else setError(result.message);
                } catch (error) {
                  setError(verificationError(error));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Send verification email
            </button>
          )}
          <button
            className="outline-button"
            onClick={() => auth && signOut(auth)}
          >
            Sign out
          </button>
        </div>
        <a className="text-link" href="/">
          Return to website
        </a>
      </main>
    );

  return (
    <div className="cms-shell">
      <aside className={`cms-sidebar ${mobileMenu ? "is-open" : ""}`}>
        <BrandMark name={site.brandName} />
        <div className="cms-shop-label">
          <span className="cms-online-dot" /> STORE MANAGEMENT
        </div>
        <nav aria-label="Admin navigation">
          {tabs.map((item) => (
            <button
              key={item.id}
              className={tab === item.id ? "active" : ""}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={18} />
              {item.label}
              {tab === item.id && <ChevronRight size={15} />}
            </button>
          ))}
        </nav>
        <div className="cms-sidebar-bottom">
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> View live website
          </a>
          <div className="cms-admin-user">
            <span>JT</span>
            <div>
              <strong>{site.brandName} Admin</strong>
              <small>{access.user.email}</small>
            </div>
          </div>
          <button onClick={() => auth && signOut(auth)}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="cms-workspace">
        <header className="cms-topbar">
          <div>
            <button
              className="icon-button cms-mobile-toggle"
              aria-label="Toggle admin menu"
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{tabs.find((t) => t.id === tab)?.label}</strong>
          </div>
          <div>
            <span className={`cms-status ${dirty ? "draft" : ""}`}>
              <span />
              {dirty ? "Unpublished changes" : "Website is live"}
            </span>
            <a
              className="outline-button"
              href="/"
              target="_blank"
              rel="noreferrer"
            >
              View website <ArrowUpRight size={14} />
            </a>
            <button
              className="button"
              onClick={publish}
              disabled={busy || !dirty || !siteReady || !!siteError}
            >
              <Save size={16} />
              {busy ? "Saving…" : "Save & publish"}
            </button>
          </div>
        </header>
        <main className="cms-content">
          <div className="cms-page-heading">
            <div>
              <span className="cms-kicker">
                YOUR LITTLE WORLD, ALL IN ONE PLACE
              </span>
              <h1>
                {tab === "overview"
                  ? `Hello, ${site.brandName}.`
                  : tabs.find((t) => t.id === tab)?.label}
              </h1>
              <p>
                {
                  (
                    {
                      overview:
                        "A clear view of your shop, and a little room to grow.",
                      products:
                        "Add products, update prices and keep your inventory in order.",
                      orders:
                        "Confirm orders, deduct stock safely and track processing and delivery.",
                      homepage:
                        "Make a lovely first impression. Edit your main banner and homepage sections.",
                      categories:
                        "Organise your collection and help customers find their favourites.",
                      story: "Share the story behind your shop.",
                      contact:
                        "Keep your shop details and customer policies up to date.",
                      appearance:
                        "A few thoughtful colours to make the website yours.",
                      media:
                        "Upload and reuse photos across your website and products.",
                      history:
                        "Review earlier website versions and restore one as a new draft.",
                    } as Record<string, string>
                  )[tab]
                }
              </p>
            </div>
            {dirty && (
              <button
                className="text-link"
                onClick={() => {
                  setDraft(site);
                  setDirty(false);
                  setMessage(
                    "Draft discarded. Latest published settings loaded.",
                  );
                }}
              >
                <Undo2 size={14} /> Discard draft
              </button>
            )}
          </div>
          {siteError && <div className="cms-alert error">{siteError}</div>}
          {dirty && site.revision !== draft.revision && (
            <div className="cms-alert error">
              A newer version was published in another session. Discard your
              draft to load the latest settings.
            </div>
          )}
          {feedback}
          {tab === "overview" && (
            <>
              <div className="cms-stat-grid">
                {[
                  {
                    label: "Total products",
                    value: products.length,
                    caption: "In your catalog",
                    icon: Package,
                  },
                  {
                    label: "Items in stock",
                    value: products.reduce((s, p) => s + p.stock, 0),
                    caption: "Ready for little adventures",
                    icon: Box,
                  },
                  {
                    label: "Out of stock",
                    value: products.filter((p) => p.stock === 0).length,
                    caption: "Review your inventory",
                    icon: Gift,
                  },
                  {
                    label: "Saved images",
                    value: media.length,
                    caption: "In your media library",
                    icon: ImageIcon,
                  },
                ].map((s) => (
                  <div className="cms-stat" key={s.label}>
                    <div>
                      <span>{s.label}</span>
                      <s.icon size={19} />
                    </div>
                    <strong>{s.value}</strong>
                    <small>{s.caption}</small>
                  </div>
                ))}
              </div>
              <div className="cms-overview-grid">
                <section className="cms-welcome-card">
                  <div>
                    <span className="cms-kicker">A HAPPY SHOP STARTS HERE</span>
                    <h2>
                      Bring your next
                      <br />
                      little idea to life.
                    </h2>
                    <p>
                      Fresh products, a new hero image, or a little update to
                      your story. You’re in control.
                    </p>
                    <button
                      className="button"
                      onClick={() => navigate("homepage")}
                    >
                      Edit your homepage <ArrowUpRight size={16} />
                    </button>
                  </div>
                  <ManagedImage src={site.heroImage} alt="Your website hero" />
                </section>
                <section className="cms-card">
                  <div className="cms-card-heading">
                    <h2>Quick actions</h2>
                    <span>✳</span>
                  </div>
                  {[
                    {
                      label: "Add a product",
                      sub: "A new favourite for the shop",
                      action: () => {
                        navigate("products");
                        newProduct();
                      },
                      icon: Plus,
                    },
                    {
                      label: "Change hero image",
                      sub: "Give your homepage a fresh look",
                      action: () => navigate("homepage"),
                      icon: ImageIcon,
                    },
                    {
                      label: "Update contact details",
                      sub: "Make it easy to reach you",
                      action: () => navigate("contact"),
                      icon: MapPin,
                    },
                  ].map((a) => (
                    <button
                      className="cms-quick-action"
                      key={a.label}
                      onClick={a.action}
                    >
                      <span>
                        <a.icon size={18} />
                      </span>
                      <div>
                        <strong>{a.label}</strong>
                        <small>{a.sub}</small>
                      </div>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </section>
              </div>
              <div className="cms-overview-grid">
                <section className="cms-card">
                  <div className="cms-card-heading">
                    <h2>Inventory to review</h2>
                    <button
                      className="text-link"
                      onClick={() => navigate("products")}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  {products
                    .filter((p) => p.stock < 5)
                    .slice(0, 4)
                    .map((p) => (
                      <button
                        className="cms-stock-row"
                        key={p.id}
                        onClick={() => {
                          navigate("products");
                          setEditing(p);
                          setEditingStock(p.stock);
                        }}
                      >
                        <ManagedImage src={p.image} alt="" />
                        <div>
                          <strong>{p.name}</strong>
                          <small>{p.category}</small>
                        </div>
                        <span
                          className={
                            p.stock === 0 ? "cms-pill empty" : "cms-pill"
                          }
                        >
                          {p.stock === 0
                            ? "Out of stock"
                            : `${p.stock} remaining`}
                        </span>
                      </button>
                    ))}
                  {!products.some((p) => p.stock < 5) && (
                    <p className="cms-empty">Your stock looks good.</p>
                  )}
                </section>
                <section className="cms-card cms-order-note">
                  <MessageCircle size={27} />
                  <h2>A personal touch, on WhatsApp.</h2>
                  <p>
                    Customers send order requests directly to your shop. Confirm
                    availability, delivery and payment there, then confirm the
                    matching request under Orders & fulfilment to deduct stock.
                  </p>
                  <a
                    className="outline-button"
                    href={whatsappLink(
                      `Hello ${site.brandName}!`,
                      site.whatsappNumber,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open shop WhatsApp <ArrowUpRight size={15} />
                  </a>
                  <small>
                    This dashboard does not receive WhatsApp messages or confirm
                    payments.
                  </small>
                </section>
              </div>
            </>
          )}
          {tab === "orders" && <AdminOrders />}
          {tab === "products" && (
            <section className="cms-card">
              {editing ? (
                <form onSubmit={saveProduct}>
                  <div className="cms-card-heading">
                    <h2>
                      {products.some((p) => p.id === editing.id)
                        ? "Edit product"
                        : "Add a new product"}
                    </h2>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setEditing(null)}
                    >
                      <ArrowLeft size={15} /> Back to products
                    </button>
                  </div>
                  <div className="cms-form-grid">
                    <label>
                      Product name
                      <input
                        value={editing.name}
                        onChange={(e) =>
                          setEditing({ ...editing, name: e.target.value })
                        }
                        required
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Category
                      <select
                        value={editing.category}
                        onChange={(e) =>
                          setEditing({ ...editing, category: e.target.value })
                        }
                      >
                        {site.categories.map((c) => (
                          <option key={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Selling price (₹)
                      <input
                        type="number"
                        min="1"
                        step="1"
                        max="10000000"
                        value={editing.price}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            price: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </label>
                    <label>
                      Original price (₹)
                      <input
                        type="number"
                        min="1"
                        step="1"
                        max="10000000"
                        value={editing.originalPrice}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            originalPrice: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </label>
                    <label>
                      Stock quantity
                      <input
                        type="number"
                        min="0"
                        step="1"
                        max="1000000"
                        value={editing.stock}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            stock: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </label>
                    <label>
                      Age group
                      <select
                        value={editing.age}
                        onChange={(e) =>
                          setEditing({ ...editing, age: e.target.value })
                        }
                      >
                        {["0+ years", "1–3 years", "3–5 years", "5+ years"].map(
                          (age) => (
                            <option key={age}>{age}</option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                  <ImagePicker
                    label="Product image"
                    value={editing.image}
                    onChange={(image) => setEditing({ ...editing, image })}
                    library={media}
                  />
                  <label>
                    Product badge
                    <input
                      value={editing.badge}
                      onChange={(e) =>
                        setEditing({ ...editing, badge: e.target.value })
                      }
                      maxLength={30}
                      placeholder="e.g. NEW, BESTSELLER"
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      value={editing.description}
                      onChange={(e) =>
                        setEditing({ ...editing, description: e.target.value })
                      }
                      required
                      maxLength={2000}
                      rows={4}
                    />
                  </label>
                  <div className="cms-button-row">
                    <button className="button" disabled={busy}>
                      <Save size={16} />
                      {busy ? "Saving…" : "Save product"}
                    </button>
                    <button
                      className="outline-button"
                      type="button"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="cms-hint">
                    Product changes go live immediately. Use zero stock to keep
                    a product unavailable.
                  </p>
                </form>
              ) : (
                <>
                  <div className="cms-card-heading">
                    <div className="cms-product-search">
                      <Search size={16} />
                      <input
                        aria-label="Search catalog"
                        placeholder="Search products…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                    <button className="button" onClick={newProduct}>
                      <Plus size={16} /> Add product
                    </button>
                  </div>
                  <div className="cms-table-wrap">
                    <table className="cms-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products
                          .filter((p) =>
                            `${p.name} ${p.category}`
                              .toLowerCase()
                              .includes(search.toLowerCase()),
                          )
                          .map((p) => (
                            <tr key={p.id}>
                              <td>
                                <div className="cms-table-product">
                                  <ManagedImage src={p.image} alt="" />
                                  <div>
                                    <strong>{p.name}</strong>
                                    <small>{p.badge || p.age}</small>
                                  </div>
                                </div>
                              </td>
                              <td>{p.category}</td>
                              <td>{price(p.price)}</td>
                              <td>
                                <span
                                  className={
                                    p.stock === 0
                                      ? "cms-pill empty"
                                      : "cms-pill"
                                  }
                                >
                                  {p.stock === 0
                                    ? "Out of stock"
                                    : `${p.stock} in stock`}
                                </span>
                              </td>
                              <td>
                                <div className="cms-table-actions">
                                  <button
                                    className="icon-button"
                                    aria-label={`Edit ${p.name}`}
                                    onClick={() => {
                                      setEditing(p);
                                      setEditingStock(p.stock);
                                      setError("");
                                    }}
                                  >
                                    <Pencil size={16} />
                                  </button>
                                  <button
                                    className="icon-button"
                                    aria-label={`Delete ${p.name}`}
                                    onClick={() =>
                                      setDeleteTarget({
                                        type: "product",
                                        id: p.id,
                                        name: p.name,
                                      })
                                    }
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {!products.length && (
                    <p className="cms-empty">
                      {catalogReady
                        ? "Add your first product to get started."
                        : "Loading catalog…"}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
          {tab === "homepage" && (
            <>
              <section className="cms-card">
                <div className="cms-card-heading">
                  <h2>Main hero banner</h2>
                  <span className="cms-pill">Homepage</span>
                </div>
                <div className="cms-form-grid">
                  {field("heroEyebrow", "Small heading above title")}
                  {field("heroButton", "Button label")}
                  {field("heroTitle", "Title — first line")}
                  {field("heroTitleSecond", "Title — second line")}
                </div>
                {field("heroDescription", "Description", { area: true })}
                {imageField("heroImage", "Hero image")}
                {field("heroImageAlt", "Image description (accessibility)")}
                <div className="cms-form-grid">
                  <label>
                    Button opens category
                    <select
                      value={draft.heroButtonCategory}
                      onChange={(e) =>
                        update("heroButtonCategory", e.target.value)
                      }
                    >
                      <option>All toys</option>
                      {draft.categories.map((c) => (
                        <option key={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </label>
                  {field("heroNote", "Small note under button")}
                  {field("heroSticker", "Round sticker text", { area: true })}
                  {field("heroBottom", "Text at bottom of hero")}
                </div>
                <div className="cms-hero-preview">
                  <ManagedImage
                    src={draft.heroImage}
                    alt={draft.heroImageAlt}
                  />
                  <div>
                    <small>{draft.heroEyebrow}</small>
                    <h3>
                      {draft.heroTitle}
                      <br />
                      {draft.heroTitleSecond}
                    </h3>
                    <p>{draft.heroDescription}</p>
                    <span>{draft.heroButton} ↗</span>
                  </div>
                </div>
                <p className="cms-hint">
                  Draft preview. Save & publish updates the live website.
                </p>
              </section>
              <section className="cms-card">
                <h2>Announcement bar</h2>
                <div className="cms-form-grid">
                  {field("announcementLeft", "Left announcement")}
                  {field("announcementRight", "Right announcement")}
                </div>
              </section>
              <section className="cms-card">
                <h2>Collection headings</h2>
                <div className="cms-form-grid">
                  {field("categoryEyebrow", "Categories small heading")}
                  {field("categoryTitle", "Categories title")}
                  {field("shopEyebrow", "Products small heading")}
                  {field("shopTitle", "Products title")}
                </div>
              </section>
              <section className="cms-card">
                <h2>Homepage visibility</h2>
                <p className="cms-hint">
                  Choose which sections appear on your website.
                </p>
                <div className="cms-toggle-grid">
                  {(
                    [
                      { key: "showCategories", label: "Category cards" },
                      { key: "showPromises", label: "Shop benefits" },
                      { key: "showStory", label: "Our story section" },
                      { key: "showWhatsApp", label: "WhatsApp banner" },
                    ] as const
                  ).map((t) => (
                    <label className="cms-toggle" key={t.key}>
                      <input
                        type="checkbox"
                        checked={draft[t.key]}
                        onChange={(e) => update(t.key, e.target.checked)}
                      />
                      <span>{t.label}</span>
                    </label>
                  ))}
                </div>
              </section>
              <section className="cms-card">
                <h2>Shop benefits</h2>
                <div className="cms-form-grid">
                  {draft.promises.map((p, i) => (
                    <div key={i}>
                      <label>
                        Benefit {i + 1} title
                        <input
                          value={p.title}
                          maxLength={100}
                          onChange={(e) =>
                            update(
                              "promises",
                              draft.promises.map((v, index) =>
                                index === i
                                  ? { ...v, title: e.target.value }
                                  : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Benefit {i + 1} description
                        <input
                          value={p.sub}
                          maxLength={150}
                          onChange={(e) =>
                            update(
                              "promises",
                              draft.promises.map((v, index) =>
                                index === i ? { ...v, sub: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
          {tab === "categories" && (
            <section className="cms-card">
              <div className="cms-card-heading">
                <h2>Your shop categories</h2>
                <button
                  className="outline-button"
                  disabled={draft.categories.length >= 12}
                  onClick={() =>
                    update("categories", [
                      ...draft.categories,
                      {
                        name: "New category",
                        sub: "A new way to play",
                        symbol: "✦",
                        color: "mint",
                        image: "",
                      },
                    ])
                  }
                >
                  <Plus size={16} /> Add category
                </button>
              </div>
              <p className="cms-hint">
                Reorder cards with the arrows. Move existing products before
                renaming or removing their category.
              </p>
              {draft.categories.map((c, i) => (
                <div className="cms-category-editor" key={i}>
                  <div className="cms-card-heading">
                    <strong>Category {i + 1}</strong>
                    <div className="cms-button-row">
                      <button
                        className="outline-button"
                        disabled={i === 0}
                        aria-label={`Move ${c.name} up`}
                        onClick={() => {
                          const a = [...draft.categories];
                          [a[i - 1], a[i]] = [a[i], a[i - 1]];
                          update("categories", a);
                        }}
                      >
                        ↑
                      </button>
                      <button
                        className="outline-button"
                        disabled={i === draft.categories.length - 1}
                        aria-label={`Move ${c.name} down`}
                        onClick={() => {
                          const a = [...draft.categories];
                          [a[i + 1], a[i]] = [a[i], a[i + 1]];
                          update("categories", a);
                        }}
                      >
                        ↓
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Remove category ${c.name}`}
                        disabled={draft.categories.length <= 1}
                        onClick={() =>
                          update(
                            "categories",
                            draft.categories.filter((_, index) => index !== i),
                          )
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="cms-form-grid">
                    <label>
                      Category name
                      <input
                        value={c.name}
                        maxLength={60}
                        onChange={(e) =>
                          update(
                            "categories",
                            draft.categories.map((v, index) =>
                              index === i ? { ...v, name: e.target.value } : v,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Subtitle
                      <input
                        value={c.sub}
                        maxLength={100}
                        onChange={(e) =>
                          update(
                            "categories",
                            draft.categories.map((v, index) =>
                              index === i ? { ...v, sub: e.target.value } : v,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Decorative symbol
                      <input
                        value={c.symbol}
                        maxLength={8}
                        onChange={(e) =>
                          update(
                            "categories",
                            draft.categories.map((v, index) =>
                              index === i
                                ? { ...v, symbol: e.target.value }
                                : v,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Background colour
                      <select
                        value={c.color}
                        onChange={(e) =>
                          update(
                            "categories",
                            draft.categories.map((v, index) =>
                              index === i ? { ...v, color: e.target.value } : v,
                            ),
                          )
                        }
                      >
                        {["mint", "peach", "sage", "pink", "blue"].map(
                          (color) => (
                            <option key={color}>{color}</option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                  <ImagePicker
                    label={`${c.name || "Category"} image (optional)`}
                    value={c.image}
                    library={media}
                    onChange={(image) =>
                      update(
                        "categories",
                        draft.categories.map((v, index) =>
                          index === i ? { ...v, image } : v,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </section>
          )}
          {tab === "story" && (
            <section className="cms-card">
              <h2>Your story</h2>
              {field("storyEyebrow", "Small heading")}
              {field("storyTitle", "Section title", { area: true })}
              {field("storyBody", "First paragraph", { area: true })}
              {field("storyBodySecond", "Second paragraph", { area: true })}
              {imageField("storyImage", "Story image")}
              {field("storyTag", "Image caption")}
            </section>
          )}
          {tab === "contact" && (
            <>
              <section className="cms-card">
                <h2>Contact information</h2>
                <div className="cms-form-grid">
                  {field("email", "Public contact email", { type: "email" })}
                  {field("phone", "Display phone number")}
                  {field("whatsappNumber", "WhatsApp number", {
                    hint: "Include country code, digits only. Example: 917488301557",
                  })}
                  {field("businessHours", "Opening hours (optional)")}
                </div>
                {field("address", "Shop address", { area: true })}
                <p className="cms-hint">
                  Your address is also used for the Google Maps directions link.
                </p>
              </section>
              <section className="cms-card">
                <h2>WhatsApp banner</h2>
                {field("contactEyebrow", "Small heading")}
                {field("contactTitle", "Banner title")}
                {field("contactDescription", "Banner description", {
                  area: true,
                })}
              </section>
              <section className="cms-card">
                <h2>Customer policies</h2>
                {field("deliveryPolicy", "Delivery information", {
                  area: true,
                })}
                {field("returnPolicy", "Returns information", { area: true })}
                <p className="cms-hint">
                  These appear under Delivery & returns in the website footer.
                </p>
              </section>
            </>
          )}
          {tab === "appearance" && (
            <>
              <section className="cms-card">
                <h2>Shop identity</h2>
                {field("brandName", "Shop display name")}
                {field("footerTagline", "Footer description", { area: true })}
              </section>
              <section className="cms-card">
                <h2>Website colours</h2>
                <div className="cms-colour-grid">
                  {(
                    [
                      { key: "themeAccent", label: "Accent" },
                      { key: "themeButton", label: "Primary buttons" },
                      { key: "themeBackground", label: "Page background" },
                    ] as const
                  ).map((c) => (
                    <label key={c.key}>
                      {c.label}
                      <input
                        type="color"
                        value={draft[c.key]}
                        onChange={(e) => update(c.key, e.target.value)}
                      />
                      <small>{draft[c.key]}</small>
                    </label>
                  ))}
                </div>
                <button
                  className="text-link"
                  onClick={() => {
                    update("themeAccent", defaultSite.themeAccent);
                    update("themeButton", defaultSite.themeButton);
                    update("themeBackground", defaultSite.themeBackground);
                  }}
                >
                  Restore original colours
                </button>
              </section>
            </>
          )}
          {tab === "media" && (
            <section className="cms-card">
              <div className="cms-card-heading">
                <div>
                  <h2>Your image library</h2>
                  <p className="cms-hint">
                    Images uploaded here can be used in any image picker.
                  </p>
                </div>
                <label className="button cms-upload-label">
                  <Plus size={16} />
                  {busy ? "Uploading…" : "Upload image"}
                  <input
                    type="file"
                    hidden
                    disabled={busy}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setBusy(true);
                      setError("");
                      try {
                        await uploadImage(file);
                        setMessage(
                          "Image uploaded. Select it from any image picker.",
                        );
                      } catch (err) {
                        setError(
                          err instanceof Error ? err.message : "Upload failed.",
                        );
                      } finally {
                        setBusy(false);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
              </div>
              <div className="cms-media-grid">
                {media.map((m) => (
                  <div className="cms-media-card" key={m.id}>
                    <ManagedImage src={`media:${m.id}`} alt={m.fileName} />
                    <div>
                      <strong>{m.fileName}</strong>
                      <button
                        className="icon-button"
                        aria-label={`Delete image ${m.fileName}`}
                        onClick={() =>
                          setDeleteTarget({
                            type: "media",
                            id: m.id,
                            name: m.fileName,
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {!media.length && (
                <div className="cms-empty">
                  <ImageIcon size={33} />
                  <h3>A home for your shop photos.</h3>
                  <p>
                    Upload your first image, then choose it for a product or
                    homepage section.
                  </p>
                </div>
              )}
            </section>
          )}
          {tab === "history" && (
            <section className="cms-card">
              <h2>Previous website versions</h2>
              <p className="cms-hint">
                Restoring loads a version into your draft. Review it, then Save
                & publish. Product changes are managed separately.
              </p>
              {history.map((h) => (
                <div className="cms-history-row" key={h.id}>
                  <span>
                    <Clock size={18} />
                  </span>
                  <div>
                    <strong>
                      {h.settings.revision
                        ? `Website version ${h.settings.revision}`
                        : "Original website settings"}
                    </strong>
                    <small>
                      Saved {new Date(h.savedAt).toLocaleString("en-IN")}
                    </small>
                  </div>
                  <button
                    className="outline-button"
                    onClick={() => {
                      setDraft({
                        ...defaultSite,
                        ...h.settings,
                        revision: site.revision,
                        updatedAt: site.updatedAt,
                      });
                      setDirty(true);
                      setMessage(
                        "Previous version loaded as a draft. Review and publish to restore it.",
                      );
                    }}
                  >
                    Restore as draft <Undo2 size={14} />
                  </button>
                </div>
              ))}
              {!history.length && (
                <p className="cms-empty">
                  Your first published update will create a restore point here.
                </p>
              )}
            </section>
          )}
          <footer className="cms-workspace-footer">
            <span>{site.brandName} · Store management</span>
            <span>
              <ShieldCheck size={12} /> Secure administrator access
            </span>
          </footer>
        </main>
      </div>
      {deleteTarget && (
        <div className="cms-confirm-backdrop">
          <section
            className="cms-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm deletion"
          >
            <div className="cms-confirm-icon">
              <Trash2 size={24} />
            </div>
            <h2>
              Delete{" "}
              {deleteTarget.type === "product" ? "this product" : "this image"}?
            </h2>
            <p>
              “{deleteTarget.name}” will be permanently removed. This action
              cannot be undone.
            </p>
            <div className="cms-button-row">
              <button
                autoFocus
                className="outline-button"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                className="button cms-danger"
                disabled={busy}
                onClick={confirmDelete}
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
