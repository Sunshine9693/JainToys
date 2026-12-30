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
  sendEmailVerification,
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
import { categories, seedProducts, type Product } from "./data";
import { orderMessage, whatsappLink } from "./order.mjs";

type Panel = "auth" | "cart" | "account" | "admin" | null;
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
  const [products, setProducts] = useState<Product[]>(
    configured ? [] : seedProducts,
  );
  const [loading, setLoading] = useState(configured);
  const [category, setCategory] = useState("All toys");
  const [age, setAge] = useState("All ages");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [panel, setPanel] = useState<Panel>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>(() =>
    read("jaintoys-cart", {}),
  );
  const [saved, setSaved] = useState<string[]>(() =>
    read("jaintoys-saved", []),
  );
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register" | "reset">(
    "login",
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [note, setNote] = useState("");
  const [wishlist, setWishlist] = useState(false);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  function notify(text: string) {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  }
  useEffect(() => {
    localStorage.setItem("jaintoys-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    localStorage.setItem("jaintoys-saved", JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAdmin(false);
      if (u)
        u.getIdTokenResult()
          .then((t) => setAdmin(t.claims.admin === true && u.emailVerified))
          .catch(() =>
            notify("Unable to check account access. Please sign in again."),
          );
    });
  }, []);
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
      return;
    }
    setCart((c) => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }));
    notify(`${p.name} added to your bag`);
  }
  function toggleSaved(id: string) {
    setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  function open(p: Panel) {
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
        await updateProfile(c.user, {
          displayName: String(f.get("name")).trim(),
        });
        await sendEmailVerification(c.user);
        setUser(c.user);
        setPanel("account");
        notify("Account created! Check your email to verify your address.");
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
  async function checkout() {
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
    if (items.some((i) => i.quantity > i.product.stock)) {
      notify("A quantity exceeds available stock. Please update your bag.");
      return;
    }
    window.open(
      whatsappLink(
        orderMessage(
          items,
          `${user.displayName || "Customer"} (${user.email})`,
          note,
        ),
      ),
      "_blank",
      "noopener,noreferrer",
    );
  }
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db || !admin) return;
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const p = {
      name: String(f.get("name")).trim(),
      category: String(f.get("category")),
      price: Number(f.get("price")),
      originalPrice: Number(f.get("originalPrice")),
      age: String(f.get("age")),
      stock: Number(f.get("stock")),
      image: String(f.get("image")).trim(),
      description: String(f.get("description")).trim(),
      color: "#e8eeea",
      badge: String(f.get("badge")).trim(),
    };
    try {
      if (p.originalPrice < p.price)
        throw new Error("Original price must be at least the selling price.");
      if (!/^https:\/\//.test(p.image))
        throw new Error("Use an HTTPS image URL.");
      await setDoc(doc(db, "products", editing?.id || crypto.randomUUID()), p);
      setEditing(null);
      notify("Product saved.");
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Unable to save product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="announcement">
        <span>A little play. A lot of happiness.</span>
        <span>
          Thoughtful toys, delivered with love <Heart size={12} />
        </span>
      </div>
      <header className="header">
        <a className="logo" href="#" aria-label="JainToys home">
          jain<span>toys</span>
          <i />
        </a>
        <nav className={mobileNav ? "nav open" : "nav"}>
          <button className="active" onClick={() => browse()}>
            Shop all <span>⌄</span>
          </button>
          <button onClick={() => browse("Soft toys")}>Soft toys</button>
          <button onClick={() => browse("Learning & play")}>
            Learning & play
          </button>
          <button onClick={() => browse("Gifts & bundles")}>
            Gifting <span className="nav-new">JOY INSIDE</span>
          </button>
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
            onClick={() => open(user ? "account" : "auth")}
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
          <img
            className="hero-image"
            src="/hero-toys.png"
            alt="A golden teddy bear beside a trolley of colourful wooden toys"
          />
          <div className="hero-copy">
            <div className="eyebrow">
              <span /> SMALL WONDERS. BIG SMILES.
            </div>
            <h1>
              A little world
              <br /> of <em>happy.</em>
              <svg
                className="happy-spark"
                viewBox="0 0 50 60"
                aria-hidden="true"
              >
                <path d="M8 29l16-14M23 40l22-3M3 15L7 1" />
              </svg>
            </h1>
            <p>
              For tiny hands, curious minds
              <br />
              and the biggest little imaginations.
            </p>
            <button className="button butter" onClick={() => browse()}>
              Let’s play <ArrowUpRight size={19} />
            </button>
            <div className="hero-note">
              <span className="tiny-star">✦</span> A new favourite is waiting.
            </div>
          </div>
          <div className="hero-sticker">
            <Heart size={19} />
            <span>
              Made for
              <br />
              <strong>happy little hearts</strong>
            </span>
          </div>
          <div className="hero-bottom">
            <span>PLAY MORE. GROW MORE. SMILE MORE.</span>
            <span>
              01 <span className="hero-line" /> 01
            </span>
          </div>
        </section>
        <section className="promise-strip">
          <div>
            <ShieldCheck />
            <span>
              Picked with care<small>For your little ones</small>
            </span>
          </div>
          <div>
            <Sparkles />
            <span>
              Play with purpose<small>A little learning in every toy</small>
            </span>
          </div>
          <div>
            <Gift />
            <span>
              Happiness, gift-wrapped
              <small>Little gifts. Lasting memories.</small>
            </span>
          </div>
          <div>
            <MessageCircle />
            <span>
              Just a WhatsApp away<small>We’re happy to help</small>
            </span>
          </div>
        </section>
        <section className="category-section section-wrap">
          <div className="section-heading">
            <div>
              <div className="eyebrow">FIND THEIR KIND OF FUN</div>
              <h2>
                Small toys. Endless possibilities
                <span className="coral">.</span>
              </h2>
            </div>
            <a className="text-link" href="#shop" onClick={() => browse()}>
              Explore all toys <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="category-grid">
            {[
              {
                name: "Soft toys",
                sub: "Their new cuddle buddy",
                symbol: "🧸",
                color: "mint",
              },
              {
                name: "Learning & play",
                sub: "Big ideas start small",
                symbol: "🧩",
                color: "peach",
              },
              {
                name: "Wooden toys",
                sub: "Simply made for play",
                symbol: "🌈",
                color: "sage",
              },
              {
                name: "Gifts & bundles",
                sub: "A little box of joy",
                symbol: "🎁",
                color: "pink",
              },
              {
                name: "Baby & toddler",
                sub: "Firsts to fall in love with",
                symbol: "🦕",
                color: "blue",
              },
            ].map((c) => (
              <button
                className={`category-card ${c.color}`}
                key={c.name}
                onClick={() => browse(c.name)}
              >
                <div className="category-art">
                  <span>{c.symbol}</span>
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
        <section className="shop section-wrap" id="shop">
          <div className="section-heading">
            <div>
              <div className="eyebrow">TRIED, LOVED & CUDDLED</div>
              <h2>
                {wishlist
                  ? "Your little favourites"
                  : "Little favourites, big on joy"}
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
              {categories.slice(0, 5).map((c) => (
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
                    <img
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
                    aria-label={`${saved.includes(p.id) ? "Remove" : "Save"} ${p.name}`}
                    onClick={() => toggleSaved(p.id)}
                  >
                    <Heart
                      size={17}
                      fill={saved.includes(p.id) ? "currentColor" : "none"}
                    />
                  </button>
                  <span className="age-label">{p.age}</span>
                  <button
                    className="quick-add"
                    aria-label={`Add ${p.name} to bag`}
                    onClick={() => add(p)}
                    disabled={p.stock === 0}
                  >
                    {p.stock === 0 ? "Sold out" : <Plus size={20} />}
                  </button>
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
              </article>
            ))}
          </div>
          {loading && (
            <div className="empty-state">Finding little favourites…</div>
          )}
          {!loading && !visible.length && (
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
        <section className="story section-wrap" id="our-story">
          <div className="story-art">
            <span className="story-doodle">✳</span>
            <img
              src="/hero-toys.png"
              alt="Toys chosen to bring little moments of happiness"
            />
            <div className="story-tag">a little play goes a long way ♡</div>
          </div>
          <div className="story-copy">
            <div className="eyebrow">HELLO FROM JAINTOYS</div>
            <h2>
              Childhood is little.
              <br />
              The memories aren’t.
            </h2>
            <p>
              We believe the best toys don’t just fill a toy box. They fill a
              childhood with stories, discoveries and those lovely,
              can’t-stop-giggling moments.
            </p>
            <p>
              That’s why we’re building a little world of thoughtfully chosen
              playthings, one happy heart at a time.
            </p>
            <a
              className="text-link"
              href={whatsappLink(
                "Hello JainToys! I would love to know more about your toys.",
              )}
              target="_blank"
              rel="noreferrer"
            >
              Say hello to us <ArrowUpRight size={17} />
            </a>
          </div>
        </section>
        <section className="whatsapp-banner section-wrap">
          <div className="whatsapp-flower">✿</div>
          <div>
            <div className="eyebrow">LITTLE QUESTIONS? WE’RE ALL EARS.</div>
            <h2>Let’s find their next favourite.</h2>
            <p>Need a gift idea or help placing an order? Just say hello.</p>
          </div>
          <a
            className="button"
            href={whatsappLink("Hello JainToys! Can you help me choose a toy?")}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} /> Chat on WhatsApp{" "}
            <ArrowUpRight size={17} />
          </a>
        </section>
      </main>
      <footer className="footer section-wrap">
        <div className="footer-main">
          <div>
            <a className="logo" href="#">
              jain<span>toys</span>
              <i />
            </a>
            <p>
              Little things. Happy hearts.
              <br />A whole lot of play.
            </p>
          </div>
          <div>
            <h4>Come, explore</h4>
            <button onClick={() => browse()}>All toys</button>
            <button onClick={() => browse("Gifts & bundles")}>
              Gifts & bundles
            </button>
            <a href="#our-story">Our little story</a>
          </div>
          <div>
            <h4>Here to help</h4>
            <a
              href={whatsappLink(
                "Hello! Please share delivery and return details.",
              )}
              target="_blank"
              rel="noreferrer"
            >
              Delivery & returns
            </a>
            <button onClick={() => open(user ? "account" : "auth")}>
              My account
            </button>
            <a href="#contact">Contact us</a>
          </div>
          <div className="footer-contact" id="contact">
            <h4>A friendly hello</h4>
            <a href="tel:+917488301557">
              +91 74883 01557 <ArrowUpRight size={14} />
            </a>
            <a href="mailto:jaintoysswale@gmail.com">
              <Mail size={14} /> jaintoysswale@gmail.com
            </a>
            <address>
              <MapPin size={15} aria-hidden="true" />
              <a
                href="https://www.google.com/maps/search/?api=1&query=Opp.+Churi+Market%2C+Kadam+Kuan%2C+near+Shivalaya+Mandir%2C+Patna%2C+Bihar"
                target="_blank"
                rel="noreferrer"
              >
                Opp. Churi Market, Kadam Kuan,
                <br />
                near Shivalaya Mandir,
                <br />
                Patna–3, Bihar
              </a>
            </address>
            <p>
              Orders & payment coordinated
              <br />
              personally on WhatsApp.
            </p>
            <button
              className="admin-link"
              onClick={() => open(admin ? "admin" : user ? "account" : "auth")}
            >
              <LayoutDashboard size={13} /> Admin portal
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} JainToys. All little joys reserved.
          </span>
          <span>
            Made with a little love <Heart size={12} />
          </span>
          <span>PLAY IS A BEAUTIFUL THING. ✳</span>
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
                  ? "Your JainToys account"
                  : panel === "cart"
                    ? "Shopping bag"
                    : panel === "admin"
                      ? "Admin portal"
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
                  <img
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
                    Add to bag
                  </button>
                  <p className="fine-print">
                    Final delivery charges and payment details will be confirmed
                    personally on WhatsApp.
                  </p>
                </div>
              </>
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
                    <button
                      className="button full"
                      disabled={busy}
                      onClick={refreshVerification}
                    >
                      I’ve verified my email <Check size={17} />
                    </button>
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={async () => {
                        if (!auth?.currentUser) return;
                        setBusy(true);
                        try {
                          await sendEmailVerification(auth.currentUser);
                          notify("Verification email sent.");
                        } catch (e) {
                          notify(errorText(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Resend verification email
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="verified-label">
                      <ShieldCheck size={18} /> Email verified — ready for a
                      little joy!
                    </div>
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
                {admin && (
                  <button
                    className="outline-button full"
                    onClick={() => open("admin")}
                  >
                    <LayoutDashboard size={17} /> Manage products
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
                          <img src={p.image} alt={p.name} />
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
                      Delivery charges, availability and payment instructions
                      are confirmed on WhatsApp. Sending a message doesn’t
                      confirm payment or reserve stock.
                    </p>
                    <button
                      className="button full whatsapp-checkout"
                      onClick={checkout}
                    >
                      <MessageCircle size={18} />
                      Continue on WhatsApp <ArrowUpRight size={17} />
                    </button>
                    <div className="secure-note">
                      <ShieldCheck size={15} />
                      Verified account required · +91 74883 01557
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
            {panel === "admin" &&
              (admin ? (
                <>
                  <div className="eyebrow">JAINTOYS ADMIN PORTAL</div>
                  <h2>A little behind the scenes.</h2>
                  <p>
                    Manage your collection. Changes appear live in the shop.
                  </p>
                  <div className="admin-stats">
                    <span>
                      <strong>{products.length}</strong> products
                    </span>
                    <span>
                      <strong>
                        {products.reduce((s, p) => s + p.stock, 0)}
                      </strong>{" "}
                      toys in stock
                    </span>
                    <button
                      className="button"
                      onClick={() => {
                        setEditing({
                          category: "Soft toys",
                          age: "0+ years",
                          stock: 1,
                        });
                        setFormError("");
                      }}
                    >
                      <Plus size={17} /> Add product
                    </button>
                  </div>
                  {editing !== null ? (
                    <form className="product-form" onSubmit={saveProduct}>
                      <h3>
                        {editing.id ? "Edit product" : "A new little joy"}
                      </h3>
                      <div className="form-grid">
                        <label>
                          Product name
                          <input
                            name="name"
                            defaultValue={editing.name}
                            required
                            maxLength={100}
                          />
                        </label>
                        <label>
                          Category
                          <select
                            name="category"
                            defaultValue={editing.category}
                          >
                            {categories.slice(1).map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Selling price (₹)
                          <input
                            type="number"
                            name="price"
                            min="1"
                            step="1"
                            defaultValue={editing.price}
                            required
                          />
                        </label>
                        <label>
                          Original price (₹)
                          <input
                            type="number"
                            name="originalPrice"
                            min="1"
                            step="1"
                            defaultValue={editing.originalPrice}
                            required
                          />
                        </label>
                        <label>
                          Stock
                          <input
                            type="number"
                            name="stock"
                            min="0"
                            step="1"
                            defaultValue={editing.stock}
                            required
                          />
                        </label>
                        <label>
                          Age group
                          <select name="age" defaultValue={editing.age}>
                            {[
                              "0+ years",
                              "1–3 years",
                              "3–5 years",
                              "5+ years",
                            ].map((a) => (
                              <option key={a}>{a}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label>
                        Image URL (HTTPS)
                        <input
                          type="url"
                          name="image"
                          defaultValue={editing.image}
                          required
                          placeholder="https://…"
                        />
                      </label>
                      <label>
                        Badge (optional)
                        <input
                          name="badge"
                          maxLength={30}
                          defaultValue={editing.badge}
                        />
                      </label>
                      <label>
                        Description
                        <textarea
                          name="description"
                          maxLength={2000}
                          defaultValue={editing.description}
                          required
                        />
                      </label>
                      {formError && <p className="form-error">{formError}</p>}
                      <div className="form-actions">
                        <button className="button" disabled={busy}>
                          {busy ? "Saving…" : "Save product"}
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          onClick={() => setEditing(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="admin-products">
                      {products.map((p) => (
                        <div className="admin-product" key={p.id}>
                          <img src={p.image} alt="" />
                          <div>
                            <strong>{p.name}</strong>
                            <small>
                              {p.category} · {money(p.price)} · {p.stock} in
                              stock
                            </small>
                          </div>
                          <button
                            className="icon-button"
                            aria-label={`Edit ${p.name}`}
                            onClick={() => {
                              setEditing(p);
                              setFormError("");
                            }}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => setDeleteId(p.id)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      ))}
                      {!products.length && (
                        <p>Add your first toy to bring the shop to life.</p>
                      )}
                    </div>
                  )}
                  {deleteId && (
                    <div className="delete-confirm" role="alert">
                      <p>Delete this product permanently from the catalog?</p>
                      <button
                        className="button danger"
                        disabled={busy}
                        onClick={async () => {
                          if (!db) return;
                          setBusy(true);
                          try {
                            await deleteDoc(doc(db, "products", deleteId));
                            setDeleteId(null);
                            notify("Product deleted.");
                          } catch {
                            notify(
                              "Could not delete product. Please try again.",
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Delete product
                      </button>
                      <button
                        className="outline-button"
                        onClick={() => setDeleteId(null)}
                      >
                        Keep it
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="empty-state">
                  <ShieldCheck />
                  <h2>Admin access required.</h2>
                  <p>
                    Sign in with a verified account that has the admin custom
                    claim.
                  </p>
                </div>
              ))}
          </section>
        </div>
      )}
    </>
  );
}
