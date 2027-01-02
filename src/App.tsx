import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  ShoppingBag,
  UserRound,
  Heart,
  X,
  Plus,
  Minus,
  Check,
  Menu,
  MessageCircle,
  Truck,
  ShieldCheck,
  Gift,
  Sparkles,
  Star,
  LogOut,
  LayoutDashboard,
  Pencil,
  Trash2,
  Mail,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { auth, db, configured } from "./firebase";
import { seedProducts, type Product } from "./data";
import { useSiteSettings } from "./site";
import { ManagedImage } from "./media";
import BrandMark from "./BrandMark";
import { orderMessage, whatsappLink } from "./order.mjs";
import type { ProfileForm } from "./profile-validation.mjs";
import { createOrder } from "./orders";
import { useWishlist } from "./wishlist";
import GujjuBro from "./GujjuBro";
import { requestVerification, lastVerificationRequest } from "./auth-emails";
import {
  finishRegistration,
  verificationError,
  verificationWait,
} from "./email-status.mjs";

type Panel = "auth" | "cart" | "account" | "admin" | "policies" | null;
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
const read = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const errorText = (e: unknown) => {
  const code = (e as { code?: string }).code;
  return (
    (
      {
        "auth/invalid-credential": "Email or password is incorrect.",
        "auth/email-already-in-use":
          "This email already has an account. Please sign in.",
        "auth/too-many-requests": "Too many attempts. Please try again later.",
        "auth/weak-password": "Please use a stronger password.",
        "auth/network-request-failed":
          "Connection failed. Please check your internet.",
      } as Record<string, string>
    )[code || ""] || "Something went wrong. Please try again."
  );
};

export default function App() {
  const { site } = useSiteSettings();
  const categories = ["All toys", ...site.categories.map((c) => c.name)];
  const chatLink = (message: string) =>
    whatsappLink(message, site.whatsappNumber);
  useEffect(() => {
    document.title = `${site.brandName} — ${site.heroTitle} ${site.heroTitleSecond}`;
    document.documentElement.style.setProperty(
      "--site-background",
      site.themeBackground,
    );
    document.documentElement.style.setProperty(
      "--button-color",
      site.themeButton,
    );
    document.documentElement.style.setProperty(
      "--site-accent",
      site.themeAccent,
    );
  }, [
    site.brandName,
    site.heroTitle,
    site.heroTitleSecond,
    site.themeBackground,
    site.themeButton,
    site.themeAccent,
  ]);
  const [products, setProducts] = useState<Product[]>(
    configured ? [] : seedProducts,
  );
  const [loading, setLoading] = useState(configured);
  const [category, setCategory] = useState("All toys");
  const [age, setAge] = useState("All ages");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [panel, setPanel] = useState<Panel>(() => {
    const search = new URLSearchParams(window.location.search);
    return search.has("register") ? "auth" : search.has("bag") ? "cart" : null;
  });
  const [selected, setSelected] = useState<Product | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>(() =>
    read("jaintoys-cart", {}),
  );
  const [user, setUser] = useState<User | null>(null);
  const savedWishlist = useWishlist(user);
  const saved = savedWishlist.ids;
  const [orderProfile, setOrderProfile] = useState<{
    uid: string;
    details: Omit<ProfileForm, "displayName">;
    error: boolean;
  } | null>(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const savedDelivery = orderProfile?.uid === user?.uid ? orderProfile : null;
  const [admin, setAdmin] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register" | "reset">(
    new URLSearchParams(window.location.search).has("register")
      ? "register"
      : "login",
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [verificationFailure, setVerificationFailure] = useState("");
  const [verificationCooldown, setVerificationCooldown] = useState(0);
  const [toast, setToast] = useState("");
  const [note, setNote] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const checkoutLock = useRef(false);
  const [wishlist, setWishlist] = useState(() =>
    new URLSearchParams(window.location.search).has("saved"),
  );
  const closeButton = useRef<HTMLButtonElement>(null);
  const productLinkHandled = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  function notify(text: string) {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  }
  useEffect(() => {
    if (loading || productLinkHandled.current) return;
    const id = new URLSearchParams(window.location.search).get("product");
    productLinkHandled.current = true;
    if (id) {
      const product = products.find((product) => product.id === id);
      if (product) setSelected(product);
      else notify("This toy is no longer available.");
    }
  }, [products, loading]);
  useEffect(() => {
    localStorage.setItem("jaintoys-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAdmin(false);
      setVerificationStatus("");
      setVerificationFailure("");
      if (u)
        u.getIdTokenResult()
          .then((t) => setAdmin(t.claims.admin === true && u.emailVerified))
          .catch(() =>
            notify("Unable to check account access. Please sign in again."),
          );
    });
  }, []);
  useEffect(() => {
    if (!user || user.emailVerified) {
      setVerificationCooldown(0);
      return;
    }
    const tick = () =>
      setVerificationCooldown(
        verificationWait(lastVerificationRequest(user.uid)),
      );
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [user?.uid, user?.emailVerified, verificationStatus, verificationFailure]);
  useEffect(() => {
    setOrderProfile(null);
    if (!user || !db) return;
    const uid = user.uid;
    return onSnapshot(
      doc(db, "profiles", uid),
      (snapshot) => {
        const value = snapshot.data() || {};
        const text = (key: string) =>
          typeof value[key] === "string" ? value[key].trim() : "";
        setOrderProfile({
          uid,
          details: {
            phone: text("phone"),
            address: text("address"),
            city: text("city"),
            postalCode: text("postalCode"),
          },
          error: false,
        });
      },
      () =>
        setOrderProfile({
          uid,
          details: { phone: "", address: "", city: "", postalCode: "" },
          error: true,
        }),
    );
  }, [user?.uid, profileRetry]);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, "products"),
      (s) => {
        setProducts(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Product));
        setLoading(false);
      },
      () => {
        setLoading(false);
        notify(
          "Could not load products. Please check Firebase configuration and security rules.",
        );
      },
    );
  }, []);
  useEffect(() => {
    if (!panel && !selected) return;
    const previous = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel(null);
        setSelected(null);
      }
      if (e.key === "Tab") {
        const nodes = document.querySelectorAll<HTMLElement>(
          ".modal button:not(:disabled),.modal input,.modal select,.modal textarea,.modal a[href]",
        );
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [panel, selected]);
  const items = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = products.find((p) => p.id === id);
    return product ? [{ product, quantity }] : [];
  });
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = items.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const visible = products
    .filter(
      (p) =>
        (category === "All toys" || p.category === category) &&
        (age === "All ages" || p.age === age) &&
        (!wishlist || saved.includes(p.id)) &&
        `${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : 0,
    );
  function browse(cat = "All toys") {
    setCategory(cat);
    setWishlist(false);
    setMobileNav(false);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  }
  function add(p: Product) {
    if ((cart[p.id] || 0) >= p.stock) {
      notify("You have reached the available stock for this toy.");
      return false;
    }
    setCart((c) => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }));
    notify(`${p.name} added to your bag`);
    return true;
  }
  function toggleSaved(id: string) {
    savedWishlist
      .toggle(id)
      .catch((error) =>
        notify(
          error instanceof Error
            ? error.message
            : "Could not update your wishlist. Please retry.",
        ),
      );
  }
  function open(p: Panel) {
    if (p === "admin") {
      window.location.assign("/admin");
      return;
    }
    setFormError("");
    setPanel(p);
    setMobileNav(false);
    setSelected(null);
  }
  async function submitAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!auth) {
      setFormError(
        "Connect your Firebase project to enable secure accounts. See README.md for setup.",
      );
      return;
    }
    setBusy(true);
    setFormError("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    try {
      if (authMode === "reset") {
        await sendPasswordResetEmail(auth, email);
        notify(
          "If an account exists, a password reset email will arrive shortly.",
        );
        setAuthMode("login");
      } else if (authMode === "register") {
        const c = await createUserWithEmailAndPassword(
          auth,
          email,
          String(f.get("password")),
        );
        setVerificationStatus("");
        setVerificationFailure("");
        const result = await finishRegistration(c.user, {
          updateProfile: (created) =>
            updateProfile(created, {
              displayName: String(f.get("name")).trim(),
            }),
          sendVerification: requestVerification,
        });
        setUser(c.user);
        setPanel("account");
        if (result.accepted) setVerificationStatus(result.message);
        else setVerificationFailure(result.message);
        notify(
          result.accepted
            ? "Account created. Verification email requested."
            : "Account created. Please review the verification message below.",
        );
      } else {
        await signInWithEmailAndPassword(
          auth,
          email,
          String(f.get("password")),
        );
        setPanel("account");
      }
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function refreshVerification() {
    if (!auth?.currentUser) return;
    setBusy(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setUser({ ...auth.currentUser } as User);
      const t = await auth.currentUser.getIdTokenResult();
      setAdmin(t.claims.admin === true && auth.currentUser.emailVerified);
      notify(
        auth.currentUser.emailVerified
          ? "Email verified. You’re ready to shop!"
          : "Your email is not verified yet. Please open the link in your inbox.",
      );
    } catch (e) {
      notify(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function resendVerification() {
    if (!auth?.currentUser) return;
    setBusy(true);
    setVerificationFailure("");
    setVerificationStatus("");
    try {
      const result = await requestVerification(auth.currentUser);
      if (result.accepted) setVerificationStatus(result.message);
      else setVerificationFailure(result.message);
    } catch (error) {
      setVerificationFailure(verificationError(error));
    } finally {
      setBusy(false);
    }
  }
  async function checkout() {
    if (checkoutLock.current) return;
    if (!user) {
      open("auth");
      notify("Please sign in and verify your email to place an order.");
      return;
    }
    if (!user.emailVerified) {
      open("account");
      return;
    }
    if (!items.length) return;
    if (!savedDelivery || savedDelivery.error) {
      notify(
        "Your saved details could not be loaded yet. Please retry before continuing.",
      );
      return;
    }
    if (items.some((i) => i.quantity > i.product.stock)) {
      notify("A quantity exceeds available stock. Please update your bag.");
      return;
    }
    if (!db) return;
    checkoutLock.current = true;
    setCheckoutBusy(true);
    try {
      const order = await createOrder(
        db,
        user.uid,
        {
          name: user.displayName || "Customer",
          email: user.email || "",
          ...savedDelivery.details,
        },
        items,
        note,
      );
      const message = orderMessage(
        order.items.map((item) => ({
          product: {
            id: item.productId,
            name: item.name,
            price: item.unitPrice,
          } as Product,
          quantity: item.quantity,
        })),
        order.customer,
        order.note,
        site.brandName,
        order.id,
      );
      window.location.assign(chatLink(message));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not save your order. Please try again.",
      );
    } finally {
      checkoutLock.current = false;
      setCheckoutBusy(false);
    }
  }

  return (
    <>
      <div className="announcement">
        <span>{site.announcementLeft}</span>
        <span>
          {site.announcementRight} <Heart size={12} />
        </span>
      </div>
      <header className="header">
        <BrandMark name={site.brandName} href="#" />
        <nav className={mobileNav ? "nav open" : "nav"}>
          <button className="active" onClick={() => browse()}>
            Shop all <span>⌄</span>
          </button>
          {site.categories.slice(0, 3).map((c) => (
            <button key={c.name} onClick={() => browse(c.name)}>
              {c.name}
            </button>
          ))}
          <a href="#our-story" onClick={() => setMobileNav(false)}>
            Our little story
          </a>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label="Search toys"
            onClick={() => setSearchOpen(!searchOpen)}
          >
            <Search size={20} />
          </button>
          <button
            className="icon-button account-icon"
            aria-label="My account"
            onClick={() => window.location.assign("/account")}
          >
            <UserRound size={20} />
          </button>
          <button
            className="icon-button bag-button"
            aria-label={`Shopping bag, ${count} items`}
            onClick={() => open("cart")}
          >
            <ShoppingBag size={20} />
            <span>{count}</span>
          </button>
          <button
            className="icon-button mobile-menu"
            aria-label="Open menu"
            onClick={() => setMobileNav(!mobileNav)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {searchOpen && (
        <div className="search-bar">
          <Search size={20} />
          <input
            autoFocus
            placeholder="Find a little happiness…"
            aria-label="Search products"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              document
                .getElementById("shop")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <button
            className="icon-button"
            aria-label="Close search"
            onClick={() => {
              setSearchOpen(false);
              setQuery("");
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
      <main>
        <section className="hero">
          <ManagedImage
            className="hero-image"
            src={site.heroImage}
            alt={site.heroImageAlt}
          />
          <div className="hero-copy">
            <div className="eyebrow">
              <span /> {site.heroEyebrow}
            </div>
            <h1>
              {site.heroTitle}
              <br /> <em>{site.heroTitleSecond}</em>
              <svg
                className="happy-spark"
                viewBox="0 0 50 60"
                aria-hidden="true"
              >
                <path d="M8 29l16-14M23 40l22-3M3 15L7 1" />
              </svg>
            </h1>
            <p className="pre-line">{site.heroDescription}</p>
            <button
              className="button butter"
              onClick={() => browse(site.heroButtonCategory)}
            >
              {site.heroButton} <ArrowUpRight size={19} />
            </button>
            <div className="hero-note">
              <span className="tiny-star">✦</span> {site.heroNote}
            </div>
          </div>
          <div className="hero-sticker">
            <Heart size={19} />
            <span className="pre-line">{site.heroSticker}</span>
          </div>
          <div className="hero-bottom">
            <span>{site.heroBottom}</span>
            <span>
              01 <span className="hero-line" /> 01
            </span>
          </div>
        </section>
        {site.showPromises && (
          <section className="promise-strip">
            {site.promises.map((p, i) => {
              const Icon =
                [ShieldCheck, Sparkles, Gift, MessageCircle][i] || Gift;
              return (
                <div key={i}>
                  <Icon />
                  <span>
                    {p.title}
                    <small>{p.sub}</small>
                  </span>
                </div>
              );
            })}
          </section>
        )}
        {site.showCategories && (
          <section className="category-section section-wrap">
            <div className="section-heading">
              <div>
                <div className="eyebrow">{site.categoryEyebrow}</div>
                <h2>
                  {site.categoryTitle}
                  <span className="coral">.</span>
                </h2>
              </div>
              <a className="text-link" href="#shop" onClick={() => browse()}>
                Explore all toys <ArrowUpRight size={17} />
              </a>
            </div>
            <div className="category-grid">
              {site.categories.map((c) => (
                <button
                  className={`category-card ${c.color}`}
                  key={c.name}
                  onClick={() => browse(c.name)}
                >
                  <div className="category-art">
                    {c.image ? (
                      <ManagedImage src={c.image} alt={c.name} loading="lazy" />
                    ) : (
                      <span>{c.symbol}</span>
                    )}
                    <i className="art-spark">✦</i>
                  </div>
                  <div className="category-name">
                    {c.name}
                    <ArrowUpRight size={17} />
                  </div>
                  <small>{c.sub}</small>
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="shop section-wrap" id="shop">
          <div className="section-heading">
            <div>
              <div className="eyebrow">{site.shopEyebrow}</div>
              <h2>
                {wishlist ? "Your little favourites" : site.shopTitle}
                <span className="coral">.</span>
              </h2>
            </div>
            <button
              className="text-link"
              onClick={() => {
                setWishlist(!wishlist);
                setCategory("All toys");
              }}
            >
              <Heart size={16} fill={wishlist ? "currentColor" : "none"} />
              {wishlist ? "Show all toys" : "Your favourites"}
            </button>
          </div>
          <div className="shop-toolbar">
            <div className="filter-tabs">
              {categories.map((c) => (
                <button
                  key={c}
                  className={category === c ? "selected" : ""}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="filter-select">
              <SlidersHorizontal size={15} />
              <select
                aria-label="Filter by age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              >
                <option>All ages</option>
                <option>0+ years</option>
                <option>1–3 years</option>
                <option>3–5 years</option>
                <option>5+ years</option>
              </select>
              <select
                aria-label="Sort products"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="featured">Featured</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
              </select>
            </div>
          </div>
          {(!configured ||
            products.some((product) => product.badge === "SAMPLE")) && (
            <p className="catalog-notice">
              A peek at our happy little collection · Listings marked SAMPLE are
              for preview only
            </p>
          )}
          <div className="product-grid">
            {visible.map((p) => (
              <article className="product-card" key={p.id}>
                <div className="product-image" style={{ background: p.color }}>
                  <button
                    className="product-photo-button"
                    onClick={() => setSelected(p)}
                    aria-label={`View ${p.name}`}
                  >
                    <ManagedImage
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = "/hero-toys.png";
                      }}
                    />
                  </button>
                  {p.badge && (
                    <span
                      className={`badge ${p.badge === "NEW" ? "new-badge" : ""}`}
                    >
                      {p.badge}
                    </span>
                  )}
                  <button
                    className={`favourite ${saved.includes(p.id) ? "is-saved" : ""}`}
                    aria-label={`${saved.includes(p.id) ? "Remove" : "Save"} ${p.name} ${saved.includes(p.id) ? "from" : "to"} wishlist`}
                    aria-pressed={saved.includes(p.id)}
                    disabled={!savedWishlist.ready || savedWishlist.busy}
                    onClick={() => toggleSaved(p.id)}
                  >
                    <Heart
                      size={17}
                      fill={saved.includes(p.id) ? "currentColor" : "none"}
                    />
                  </button>
                  <span className="age-label">{p.age}</span>
                </div>
                <div className="product-meta">
                  <small>{p.category}</small>
                  <span className="rating">
                    <Star size={10} fill="currentColor" /> Made for joy
                  </span>
                </div>
                <button
                  className="product-title"
                  onClick={() => setSelected(p)}
                >
                  {p.name}
                </button>
                <div className="product-price">
                  {money(p.price)}{" "}
                  {p.originalPrice > p.price && (
                    <del>{money(p.originalPrice)}</del>
                  )}
                </div>
                <button className="product-cart-button" aria-label={`Add ${p.name} to cart`} onClick={() => add(p)} disabled={p.stock === 0}>
                  <ShoppingBag size={15} /> {p.stock === 0 ? "Sold out" : "Add to cart"}
                </button>
              </article>
            ))}
          </div>
          {loading && (
            <div className="empty-state">Finding little favourites…</div>
          )}
          {wishlist && !savedWishlist.ready && (
            <div
              className="empty-state"
              role={savedWishlist.error ? "alert" : "status"}
            >
              <Heart />
              <p>{savedWishlist.error || "Loading your wishlist…"}</p>
              {savedWishlist.error && (
                <button
                  className="outline-button"
                  onClick={savedWishlist.retry}
                >
                  Retry wishlist
                </button>
              )}
            </div>
          )}
          {!loading &&
            !visible.length &&
            (!wishlist || savedWishlist.ready) && (
              <div className="empty-state">
                <Sparkles />
                <h3>No toys here just yet</h3>
                <p>
                  {wishlist
                    ? "Tap the heart on a toy to save it here."
                    : "Try another category or search. New toys will appear here once added by the admin."}
                </p>
                <button
                  className="button"
                  onClick={() => {
                    setCategory("All toys");
                    setAge("All ages");
                    setQuery("");
                    setWishlist(false);
                  }}
                >
                  Explore all toys <ArrowRight size={16} />
                </button>
              </div>
            )}
          <div className="browse-more">
            <span>A little something for every little someone.</span>
            <button
              className="outline-button"
              onClick={() => {
                setCategory("All toys");
                setAge("All ages");
                setQuery("");
                setWishlist(false);
                notify("You’re viewing the complete collection.");
              }}
            >
              Discover all toys <ArrowRight size={16} />
            </button>
          </div>
        </section>
        {site.showStory && (
          <section className="story section-wrap" id="our-story">
            <div className="story-art">
              <span className="story-doodle">✳</span>
              <ManagedImage src={site.storyImage} alt={site.storyTitle} />
              <div className="story-tag">{site.storyTag}</div>
            </div>
            <div className="story-copy">
              <div className="eyebrow">{site.storyEyebrow}</div>
              <h2 className="pre-line">{site.storyTitle}</h2>
              <p className="story-founded">Established in 1996 in Patna, bringing happiness to generations of little ones.</p>
              <p>{site.storyBody}</p>
              <p>{site.storyBodySecond}</p>
              <a
                className="text-link"
                href={chatLink(
                  `Hello ${site.brandName}! I would love to know more about your toys.`,
                )}
                target="_blank"
                rel="noreferrer"
              >
                Say hello to us <ArrowUpRight size={17} />
              </a>
            </div>
          </section>
        )}
        {site.showWhatsApp && (
          <section className="whatsapp-banner section-wrap">
            <div className="whatsapp-flower">✿</div>
            <div>
              <div className="eyebrow">{site.contactEyebrow}</div>
              <h2>{site.contactTitle}</h2>
              <p>{site.contactDescription}</p>
            </div>
            <a
              className="button"
              href={chatLink(
                `Hello ${site.brandName}! Can you help me choose a toy?`,
              )}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} /> Chat on WhatsApp{" "}
              <ArrowUpRight size={17} />
            </a>
          </section>
        )}
      </main>
      <footer className="footer section-wrap formal-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <BrandMark name={site.brandName} href="#" />
            <p className="pre-line">{site.footerTagline}</p>
            <a
              className="footer-whatsapp"
              href={chatLink(
                "Hello! I would like to know more about your products.",
              )}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={15} /> Connect on WhatsApp{" "}
              <ArrowUpRight size={13} />
            </a>
          </div>
          <div>
            <h4>Shop</h4>
            <button onClick={() => browse()}>All products</button>
            {site.categories.slice(0, 3).map((c) => (
              <button key={c.name} onClick={() => browse(c.name)}>
                {c.name}
              </button>
            ))}
          </div>
          <div>
            <h4>Customer Support</h4>
            <button onClick={() => window.location.assign("/account")}>
              My account
            </button>
            <button onClick={() => open("policies")}>Delivery & returns</button>
            {site.showStory && <a href="#our-story">About us</a>}
            <a href="#contact">Contact us</a>
          </div>
          <div className="footer-contact" id="contact">
            <h4>Contact Us</h4>
            <a href={"tel:" + site.phone.replace(/[^+0-9]/g, "")}>
              <UserRound size={14} />
              {site.phone}
            </a>
            <a href={"mailto:" + site.email}>
              <Mail size={14} />
              {site.email}
            </a>
            <address>
              <MapPin size={15} aria-hidden="true" />
              <a
                className="pre-line"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent(site.address)
                }
                target="_blank"
                rel="noreferrer"
              >
                {site.address}
              </a>
            </address>
            {site.businessHours && (
              <p className="footer-hours">{site.businessHours}</p>
            )}
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {site.brandName}. All rights reserved.
          </span>
          <span>
            <ShieldCheck size={13} /> Orders & payments coordinated on WhatsApp.
          </span>
        </div>
      </footer>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {(panel || selected) && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPanel(null);
              setSelected(null);
            }
          }}
        >
          <section
            className={`modal ${panel === "admin" ? "admin-modal" : ""} ${panel === "cart" ? "cart-modal" : ""} ${selected ? "product-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              selected
                ? selected.name
                : panel === "auth"
                  ? `Your ${site.brandName} account`
                  : panel === "cart"
                    ? "Shopping bag"
                    : panel === "admin"
                      ? "Admin portal"
                      : panel === "policies"
                        ? "Delivery & returns"
                        : "My account"
            }
          >
            <button
              className="modal-close icon-button"
              ref={closeButton}
              aria-label="Close dialog"
              onClick={() => {
                setPanel(null);
                setSelected(null);
              }}
            >
              <X />
            </button>
            {selected && (
              <>
                <div
                  className="detail-image"
                  style={{ background: selected.color }}
                >
                  <ManagedImage
                    src={selected.image}
                    alt={selected.name}
                    onError={(e) => {
                      e.currentTarget.src = "/hero-toys.png";
                    }}
                  />
                </div>
                <div className="detail-copy">
                  <div className="eyebrow">
                    {selected.category} · {selected.age}
                  </div>
                  <h2>{selected.name}</h2>
                  <div className="detail-price">
                    {money(selected.price)}{" "}
                    <del>{money(selected.originalPrice)}</del>
                  </div>
                  <p>{selected.description}</p>
                  <p className="stock-note">
                    {selected.stock > 0
                      ? `${selected.stock} little joys available`
                      : "Currently out of stock"}
                  </p>
                  <button
                    className="button"
                    disabled={!selected.stock}
                    onClick={() => add(selected)}
                  >
                    <ShoppingBag size={18} />
                    Add to cart
                  </button>
                  <button className="outline-button" disabled={!savedWishlist.ready || savedWishlist.busy} aria-pressed={saved.includes(selected.id)} onClick={() => toggleSaved(selected.id)}>
                    <Heart size={17} fill={saved.includes(selected.id) ? "currentColor" : "none"} />
                    {saved.includes(selected.id) ? "Saved to wishlist" : "Add to wishlist"}
                  </button>
                  <p className="fine-print">
                    Final delivery charges and payment details will be confirmed
                    personally on WhatsApp.
                  </p>
                </div>
              </>
            )}
            {panel === "policies" && (
              <div className="policy-content">
                <div className="eyebrow">CUSTOMER SUPPORT</div>
                <h2>Delivery & returns</h2>
                <h3>Delivery</h3>
                <p className="pre-line">{site.deliveryPolicy}</p>
                <h3>Returns</h3>
                <p className="pre-line">{site.returnPolicy}</p>
                <a
                  className="button"
                  href={chatLink(
                    "Hello! I have a question about delivery or returns.",
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={16} /> Contact support
                </a>
              </div>
            )}
            {panel === "auth" && (
              <div className="auth-content">
                <span className="modal-flower">✳</span>
                <div className="eyebrow">WELCOME TO OUR LITTLE WORLD</div>
                <h2>
                  {authMode === "register"
                    ? "A new friend!"
                    : authMode === "reset"
                      ? "A fresh start."
                      : "Hello, happy human."}
                </h2>
                <p>
                  {authMode === "register"
                    ? "Create an account. A little happiness awaits."
                    : authMode === "reset"
                      ? "We’ll send a link to reset your password."
                      : "Sign in for your next little adventure."}
                </p>
                <form onSubmit={submitAuth}>
                  {authMode === "register" && (
                    <label>
                      Your name
                      <input
                        name="name"
                        autoComplete="name"
                        required
                        maxLength={80}
                        placeholder="What should we call you?"
                      />
                    </label>
                  )}
                  <label>
                    Email address
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                    />
                  </label>
                  {authMode !== "reset" && (
                    <label>
                      Password
                      <input
                        name="password"
                        type="password"
                        autoComplete={
                          authMode === "register"
                            ? "new-password"
                            : "current-password"
                        }
                        required
                        minLength={authMode === "register" ? 8 : 1}
                        placeholder={
                          authMode === "register"
                            ? "At least 8 characters"
                            : "Your password"
                        }
                      />
                    </label>
                  )}
                  {authMode === "login" && (
                    <button
                      type="button"
                      className="small-link"
                      onClick={() => {
                        setAuthMode("reset");
                        setFormError("");
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                  {formError && (
                    <p className="form-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <button className="button full" disabled={busy}>
                    {busy
                      ? "One little moment…"
                      : authMode === "register"
                        ? "Create my account"
                        : authMode === "reset"
                          ? "Send reset link"
                          : "Sign in"}
                    <ArrowRight size={17} />
                  </button>
                </form>
                <div className="auth-switch">
                  {authMode === "login"
                    ? "New around here?"
                    : "Already part of the family?"}{" "}
                  <button
                    onClick={() => {
                      setAuthMode(authMode === "login" ? "register" : "login");
                      setFormError("");
                    }}
                  >
                    {authMode === "login" ? "Create an account" : "Sign in"}
                  </button>
                </div>
                <div className="secure-note">
                  <ShieldCheck size={15} /> Secured by Firebase. Email
                  verification required.
                </div>
              </div>
            )}
            {panel === "account" && (
              <div className="account-content">
                <span className="modal-flower">♡</span>
                <div className="eyebrow">YOUR LITTLE CORNER</div>
                <h2>Hello, {user?.displayName?.split(" ")[0] || "friend"}.</h2>
                <p>{user?.email}</p>
                {!user?.emailVerified ? (
                  <div className="verification-box">
                    <Mail />
                    <h3>One tiny step to go.</h3>
                    <p>
                      Open the verification link in your email before placing
                      your order. Check your spam folder too.
                    </p>
                    <p className="verification-recipient">
                      Verification address: <strong>{user?.email}</strong>
                    </p>
                    {verificationStatus && (
                      <p className="verification-success" role="status">
                        {verificationStatus}
                      </p>
                    )}
                    {verificationFailure && (
                      <p className="form-error" role="alert">
                        {verificationFailure}
                      </p>
                    )}
                    <p className="verification-help">
                      Search your mailbox for “{site.brandName}” or “Verify your
                      email”. If you find the message in Spam, mark it as not
                      spam before opening the verification link. Your account is
                      already created; you do not need to register again.
                    </p>
                    <button
                      className="button full"
                      disabled={busy}
                      onClick={refreshVerification}
                    >
                      I’ve verified my email <Check size={17} />
                    </button>
                    <button
                      className="text-link"
                      disabled={busy || verificationCooldown > 0}
                      onClick={resendVerification}
                    >
                      {verificationCooldown > 0
                        ? `Resend in ${verificationCooldown}s`
                        : "Resend verification email"}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="verified-label">
                      <ShieldCheck size={18} /> Email verified — ready for a
                      little joy!
                    </div>
                    {!admin && (
                      <>
                        <button
                          className="button full"
                          onClick={() => open("cart")}
                        >
                          My shopping bag <ShoppingBag size={18} />
                        </button>
                        <button
                          className="outline-button full"
                          onClick={() => {
                            setPanel(null);
                            setWishlist(true);
                            setCategory("All toys");
                            document
                              .getElementById("shop")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          My saved favourites <Heart size={17} />
                        </button>
                      </>
                    )}
                  </>
                )}
                <a className="button full" href="/account">
                  <UserRound size={16} /> Manage my profile
                </a>
                {admin && (
                  <button
                    className="outline-button full"
                    onClick={() => open("admin")}
                  >
                    <LayoutDashboard size={17} /> Store dashboard
                  </button>
                )}
                <button
                  className="text-link signout"
                  onClick={async () => {
                    if (auth) await signOut(auth);
                    setPanel(null);
                    notify("Signed out. See you soon!");
                  }}
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            )}
            {panel === "cart" && (
              <>
                <div className="eyebrow">GOOD THINGS INSIDE</div>
                <h2>
                  Your little bag<span className="coral">.</span>{" "}
                  <small>({count})</small>
                </h2>
                {items.length ? (
                  <>
                    <div className="cart-items">
                      {items.map(({ product: p, quantity: q }) => (
                        <div className="cart-item" key={p.id}>
                          <ManagedImage src={p.image} alt={p.name} />
                          <div>
                            <h3>{p.name}</h3>
                            <small>{p.category}</small>
                            <div className="quantity">
                              <button
                                aria-label={`Decrease ${p.name} quantity`}
                                onClick={() =>
                                  setCart((c) => {
                                    const n = { ...c };
                                    if (q <= 1) delete n[p.id];
                                    else n[p.id] = q - 1;
                                    return n;
                                  })
                                }
                              >
                                <Minus size={13} />
                              </button>
                              <span>{q}</span>
                              <button
                                aria-label={`Increase ${p.name} quantity`}
                                onClick={() => add(p)}
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                          <div className="cart-item-end">
                            <strong>{money(p.price * q)}</strong>
                            <button
                              className="icon-button"
                              aria-label={`Remove ${p.name}`}
                              onClick={() =>
                                setCart((c) => {
                                  const n = { ...c };
                                  delete n[p.id];
                                  return n;
                                })
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    {user && (
                      <section
                        className="order-profile"
                        aria-label="Order contact and delivery details"
                      >
                        <div className="order-profile-heading">
                          <strong>Order details</strong>
                          <a href="/account">
                            Edit profile <ArrowUpRight size={13} />
                          </a>
                        </div>
                        {!savedDelivery ? (
                          <p role="status">Loading your saved details…</p>
                        ) : savedDelivery.error ? (
                          <>
                            <p role="alert">
                              Could not load your saved details. Please retry
                              before continuing.
                            </p>
                            <button
                              className="text-link"
                              onClick={() =>
                                setProfileRetry((value) => value + 1)
                              }
                            >
                              Retry loading details
                            </button>
                          </>
                        ) : (
                          <>
                            <p>
                              <strong>{user.displayName || "Customer"}</strong>
                              <br />
                              {user.email}
                            </p>
                            {savedDelivery.details.phone && (
                              <p>Phone: {savedDelivery.details.phone}</p>
                            )}
                            {[
                              savedDelivery.details.address,
                              savedDelivery.details.city,
                              savedDelivery.details.postalCode,
                            ].some(Boolean) && (
                              <p className="order-delivery-address">
                                {[
                                  savedDelivery.details.address,
                                  savedDelivery.details.city,
                                  savedDelivery.details.postalCode,
                                ]
                                  .filter(Boolean)
                                  .join("\n")}
                              </p>
                            )}
                            <small>
                              {savedDelivery.details.phone &&
                              savedDelivery.details.address
                                ? "These saved details will be included in your WhatsApp order message."
                                : "Add a phone number and delivery address in your profile to include them automatically on WhatsApp."}
                            </small>
                          </>
                        )}
                      </section>
                    )}
                    <label>
                      A little note (optional)
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="A gift? A special request? Let us know."
                        maxLength={500}
                      />
                    </label>
                    <div className="cart-total">
                      <span>Product total</span>
                      <strong>{money(total)}</strong>
                    </div>
                    <p className="fine-print">
                      A pending request is saved before WhatsApp opens. Delivery
                      charges, availability and payment instructions are
                      confirmed on WhatsApp. Sending a message doesn’t confirm
                      payment or reserve stock.
                    </p>
                    <button
                      className="button full whatsapp-checkout"
                      onClick={checkout}
                      disabled={
                        checkoutBusy ||
                        (!!user && (!savedDelivery || savedDelivery.error))
                      }
                    >
                      <MessageCircle size={18} />
                      {checkoutBusy
                        ? "Saving order…"
                        : "Continue on WhatsApp"}{" "}
                      <ArrowUpRight size={17} />
                    </button>
                    <div className="secure-note">
                      <ShieldCheck size={15} />
                      Verified account required · {site.phone}
                    </div>
                  </>
                ) : (
                  <div className="empty-state">
                    <ShoppingBag size={36} />
                    <h3>A little empty, a lot of possibility.</h3>
                    <p>Find a new friend for your little one.</p>
                    <button
                      className="button"
                      onClick={() => {
                        setPanel(null);
                        browse();
                      }}
                    >
                      Let’s find some joy <ArrowRight size={17} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
      <GujjuBro
        user={user}
        products={products}
        loading={loading}
        onAdd={add}
        hidden={!!panel || !!selected}
      />
    </>
  );
}
