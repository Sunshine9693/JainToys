import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Heart,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  ShieldCheck,
  ShoppingBag,
  Package,
  UserRound,
} from "lucide-react";
import { auth, db } from "./firebase";
import { useSiteSettings } from "./site";
import BrandMark from "./BrandMark";
import { ManagedImage } from "./media";
import { lastVerificationRequest, requestVerification } from "./auth-emails";
import { verificationError, verificationWait } from "./email-status.mjs";
import { validateProfile, type ProfileForm } from "./profile-validation.mjs";
import { whatsappLink } from "./order.mjs";
import CustomerOrders from "./CustomerOrders";
import CustomerWishlist from "./CustomerWishlist";
import { useWishlist } from "./wishlist";
import GujjuBro from "./GujjuBro";
import "./account.css";

type DeliveryDetails = {
  phone: string;
  address: string;
  city: string;
  postalCode: string;
};
const emptyDetails: DeliveryDetails = {
  phone: "",
  address: "",
  city: "",
  postalCode: "",
};
function localCount(key: string) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(data)) return data.length;
    if (data && typeof data === "object")
      return Object.values(data).reduce<number>(
        (sum, value) =>
          sum +
          (typeof value === "number" && Number.isFinite(value) && value > 0
            ? value
            : 0),
        0,
      );
  } catch {}
  return 0;
}
function loginError(error: unknown) {
  const code = (error as { code?: string }).code;
  return code === "auth/invalid-credential"
    ? "Email or password is incorrect."
    : code === "auth/too-many-requests"
      ? "Too many attempts. Please wait a few minutes and try again."
      : code === "auth/network-request-failed"
        ? "Please check your internet connection and try again."
        : "Unable to complete the request. Please try again.";
}

export default function AccountPage() {
  const { site } = useSiteSettings();
  const [session, setSession] = useState<{
    user: User | null;
    ready: boolean;
    admin: boolean;
  }>({ user: null, ready: !auth, admin: false });
  const [details, setDetails] = useState<DeliveryDetails>(emptyDetails);
  const [form, setForm] = useState<ProfileForm>({
    displayName: "",
    ...emptyDetails,
  });
  const [profileReady, setProfileReady] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [cooldown, setCooldown] = useState(0);
  const returningFromEmail = useRef(false);
  const user = session.user;
  const wishlist = useWishlist(user);
  const requestedView = new URLSearchParams(window.location.search).get("view");
  const view =
    !session.admin && (requestedView === "orders" || requestedView === "wishlist")
      ? requestedView
      : "profile";
  useEffect(() => {
    document.title = `${view === "orders" ? "My orders" : view === "wishlist" ? "My wishlist" : "My account"} | ${site.brandName}`;
  }, [site.brandName, view]);
  useEffect(() => {
    if (!auth) return;
    let active = true;
    const unsubscribe = onIdTokenChanged(auth, async (current) => {
      if (!current) {
        if (active) setSession({ user: null, ready: true, admin: false });
        return;
      }
      try {
        if (
          !returningFromEmail.current &&
          new URLSearchParams(window.location.search).has("verified")
        ) {
          returningFromEmail.current = true;
          await current.reload();
          await current.getIdToken(true);
        }
        const token = await current.getIdTokenResult();
        if (active)
          setSession({
            user: current,
            ready: true,
            admin: current.emailVerified && token.claims.admin === true,
          });
      } catch {
        if (active) {
          setSession({ user: current, ready: true, admin: false });
          setError(
            "Could not refresh account access. Please try signing in again.",
          );
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    setDirty(false);
    setDetails(emptyDetails);
    setProfileReady(false);
    setProfileError("");
    setError("");
    setStatus("");
    if (!user || !db) return;
    return onSnapshot(
      doc(db, "profiles", user.uid),
      (snapshot) => {
        const value = snapshot.data() || {};
        setDetails({
          phone: typeof value.phone === "string" ? value.phone : "",
          address: typeof value.address === "string" ? value.address : "",
          city: typeof value.city === "string" ? value.city : "",
          postalCode:
            typeof value.postalCode === "string" ? value.postalCode : "",
        });
        setProfileReady(true);
        setProfileError("");
      },
      () => {
        setProfileReady(false);
        setProfileError(
          "Your saved delivery details could not be loaded. Please reconnect and reload before saving.",
        );
      },
    );
  }, [user?.uid]);
  useEffect(() => {
    if (!dirty) setForm({ displayName: user?.displayName || "", ...details });
  }, [user?.displayName, details, dirty]);
  useEffect(() => {
    if (!user || user.emailVerified) {
      setCooldown(0);
      return;
    }
    const tick = () =>
      setCooldown(verificationWait(lastVerificationRequest(user.uid)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [user?.uid, user?.emailVerified, status, error]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function edit(key: keyof ProfileForm, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setDirty(true);
    setError("");
    setStatus("");
  }
  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) {
      setError("Account services are temporarily unavailable.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    const data = new FormData(event.currentTarget);
    try {
      const email = String(data.get("email")).trim();
      if (mode === "reset") {
        await sendPasswordResetEmail(auth, email, {
          url: new URL("/account", window.location.origin).toString(),
        });
        setStatus(
          "Password-reset request accepted. If the account exists, check Inbox and Spam for the reset link.",
        );
      } else {
        await signInWithEmailAndPassword(
          auth,
          email,
          String(data.get("password")),
        );
      }
    } catch (error) {
      setError(loginError(error));
    } finally {
      setBusy(false);
    }
  }
  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!auth?.currentUser || !db || !profileReady) return;
    setBusy(true);
    setError("");
    setStatus("");
    let nameSaved = false;
    try {
      const value = validateProfile(form);
      await updateProfile(auth.currentUser, { displayName: value.displayName });
      nameSaved = true;
      await setDoc(doc(db, "profiles", auth.currentUser.uid), {
        phone: value.phone,
        address: value.address,
        city: value.city,
        postalCode: value.postalCode,
        updatedAt: new Date().toISOString(),
      });
      setForm(value);
      setDirty(false);
      setSession((previous) => ({ ...previous, user: auth!.currentUser }));
      setStatus("Your profile and delivery details have been saved.");
    } catch (error) {
      setError(
        nameSaved
          ? "Your name was updated, but delivery details could not be saved. Please try saving again."
          : error instanceof Error
            ? error.message
            : "Unable to save your profile. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function refreshVerification() {
    if (!auth?.currentUser) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await auth.currentUser.reload();
      const token = await auth.currentUser.getIdTokenResult(true);
      setSession({
        user: auth.currentUser,
        ready: true,
        admin: auth.currentUser.emailVerified && token.claims.admin === true,
      });
      setStatus(
        auth.currentUser.emailVerified
          ? "Email verified. Your account is ready."
          : "Your email is not verified yet. Please open the link from your verification email.",
      );
    } catch {
      setError(
        "Could not refresh verification. Please check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    if (!auth?.currentUser) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const result = await requestVerification(auth.currentUser);
      if (result.accepted) setStatus(result.message);
      else setError(result.message);
    } catch (error) {
      setError(verificationError(error));
    } finally {
      setBusy(false);
    }
  }
  const initials = (user?.displayName || user?.email || "You")
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const feedback = (
    <>
      {error && (
        <div className="account-notice error" role="alert">
          <ShieldCheck size={17} />
          <span>{error}</span>
        </div>
      )}
      {status && (
        <div className="account-notice success" role="status">
          <CheckCircle2 size={17} />
          <span>{status}</span>
        </div>
      )}
    </>
  );
  return (
    <div className="account-page">
      <header className="account-header">
        <BrandMark name={site.brandName} />
        <a className="account-shop-link" href="/">
          <ArrowLeft size={15} /> Back to shop
        </a>
      </header>
      {!session.ready ? (
        <main className="account-loading">
          <span className="account-spinner" />
          Loading your account…
        </main>
      ) : !user ? (
        <main className="account-auth-layout">
          <section className="account-auth-art">
            <div className="eyebrow">YOUR OWN LITTLE CORNER</div>
            <h1>
              A little space.
              <br />
              All yours.
            </h1>
            <p>Your favourites, your details, and a little more joy.</p>
            <ManagedImage src={site.heroImage} alt="A little world of toys" />
          </section>
          <section className="account-auth-card">
            <div className="account-icon">
              <UserRound size={25} />
            </div>
            <div className="eyebrow">
              WELCOME TO {site.brandName.toUpperCase()}
            </div>
            <h2>{mode === "reset" ? "A fresh start." : "Hello again."}</h2>
            <p>
              {mode === "reset"
                ? "Request a link to choose a new password."
                : "Sign in to manage your profile and delivery details."}
            </p>
            <form onSubmit={submitLogin}>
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
              {mode === "login" && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="Your password"
                  />
                </label>
              )}
              {feedback}
              <button className="button full" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : mode === "reset"
                    ? "Send reset link"
                    : "Sign in"}
                <ArrowRight size={17} />
              </button>
              <button
                className="account-text-button"
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "reset" : "login");
                  setStatus("");
                  setError("");
                }}
              >
                {mode === "login" ? "Forgot password?" : "Back to sign in"}
              </button>
            </form>
            <div className="account-register-link">
              New to our little world?{" "}
              <a href="/?register=1">Create an account</a>
            </div>
            <div className="account-secure">
              <ShieldCheck size={14} /> Secured by Firebase Authentication
            </div>
          </section>
        </main>
      ) : (
        <main className="account-content-wrap">
          <div className="account-breadcrumb">
            <a href="/">Home</a>
            <span>/</span>
            <span>My account</span>
          </div>
          <div className="account-heading">
            <div>
              <div className="eyebrow">YOUR LITTLE CORNER</div>
              <h1>
                {view === "orders"
                  ? "My orders"
                  : view === "wishlist"
                    ? "My wishlist"
                    : `Hello, ${user.displayName?.trim().split(" ")[0] || "friend"}`}
                <span>.</span>
              </h1>
              <p>
                {view === "orders"
                  ? "Follow every little delivery, from request to doorstep."
                  : view === "wishlist"
                    ? "All the little things you love, in one place."
                    : "A happy little place to keep everything up to date."}
              </p>
            </div>
            <button
              className="outline-button"
              disabled={busy}
              onClick={async () => {
                if (!auth) return;
                setDirty(false);
                await signOut(auth);
              }}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
          <div className="account-layout">
            <aside className="account-sidebar">
              <section className="account-identity">
                <div className="account-avatar">{initials}</div>
                <h2>{user.displayName || "Your profile"}</h2>
                <p>{user.email}</p>
                <span
                  className={`account-verified-badge ${user.emailVerified ? "" : "pending"}`}
                >
                  <ShieldCheck size={13} />
                  {user.emailVerified
                    ? "Email verified"
                    : "Verification pending"}
                </span>
                {user.metadata.creationTime && (
                  <small>
                    Member since{" "}
                    {new Date(user.metadata.creationTime).toLocaleDateString(
                      "en-IN",
                      { month: "long", year: "numeric" },
                    )}
                  </small>
                )}
              </section>
              <section className="account-side-links">
                <a
                  className={view === "profile" ? "active" : ""}
                  href="/account"
                >
                  <UserRound size={17} /> My profile <ArrowRight size={14} />
                </a>
                {!session.admin && (
                  <>
                    <a
                      className={view === "orders" ? "active" : ""}
                      href="/account?view=orders"
                    >
                      <Package size={17} /> My orders <ArrowRight size={14} />
                    </a>
                    <a href="/?bag=1">
                      <ShoppingBag size={17} /> My shopping bag{" "}
                      <span>{localCount("jaintoys-cart")}</span>
                    </a>
                    <a
                      className={view === "wishlist" ? "active" : ""}
                      href="/account?view=wishlist"
                    >
                      <Heart size={17} /> My wishlist{" "}
                      <span>{wishlist.ready ? wishlist.ids.length : "…"}</span>
                    </a>
                  </>
                )}
                {session.admin && (
                  <a href="/admin">
                    <LayoutDashboard size={17} /> Store dashboard{" "}
                    <ArrowUpRight size={14} />
                  </a>
                )}
              </section>
              <section className="account-help-card">
                <MessageCircle size={25} />
                <h3>A little help?</h3>
                <p>
                  Order enquiries, gift ideas or a question about your account.
                  We’re a message away.
                </p>
                <a
                  href={whatsappLink(
                    `Hello ${site.brandName}! I need some help with my account.`,
                    site.whatsappNumber,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  Chat with us <ArrowUpRight size={14} />
                </a>
              </section>
            </aside>
            <div className="account-main">
              {view === "orders" ? (
                <CustomerOrders
                  key={user.uid}
                  uid={user.uid}
                  verified={user.emailVerified}
                />
              ) : view === "wishlist" ? (
                <CustomerWishlist key={user.uid} wishlist={wishlist} />
              ) : (
                <>
                  {feedback}
                  {!user.emailVerified && (
                    <section className="account-verification-card">
                      <div className="account-icon">
                        <Mail size={23} />
                      </div>
                      <div>
                        <h2>One small step to go.</h2>
                        <p>
                          Verify <strong>{user.email}</strong> to place orders.
                          Check Inbox, Spam and Promotions for the verification
                          email.
                        </p>
                        <div className="account-button-row">
                          <button
                            className="button"
                            disabled={busy || cooldown > 0}
                            onClick={resend}
                          >
                            <Mail size={15} />
                            {cooldown
                              ? `Resend in ${cooldown}s`
                              : "Resend verification email"}
                          </button>
                          <button
                            className="outline-button"
                            disabled={busy}
                            onClick={refreshVerification}
                          >
                            I’ve verified my email <Check size={15} />
                          </button>
                        </div>
                      </div>
                    </section>
                  )}
                  <form
                    className="account-card"
                    id="personal-details"
                    onSubmit={saveProfile}
                  >
                    <div className="account-card-title">
                      <div>
                        <h2>Personal details</h2>
                        <p>A little about you, so we can help you better.</p>
                      </div>
                      <UserRound size={21} />
                    </div>
                    {profileError && (
                      <div className="account-notice error" role="alert">
                        {profileError}
                      </div>
                    )}
                    {!profileReady && !profileError && (
                      <p className="account-profile-loading" role="status">
                        Loading your saved details…
                      </p>
                    )}
                    <div className="account-form-grid">
                      <label>
                        Full name
                        <input
                          name="displayName"
                          disabled={!profileReady || busy}
                          autoComplete="name"
                          required
                          maxLength={80}
                          value={form.displayName}
                          onChange={(e) => edit("displayName", e.target.value)}
                          placeholder="Your full name"
                        />
                      </label>
                      <label>
                        Phone number
                        <input
                          name="phone"
                          disabled={!profileReady || busy}
                          type="tel"
                          autoComplete="tel"
                          maxLength={20}
                          value={form.phone}
                          onChange={(e) => edit("phone", e.target.value)}
                          placeholder="e.g. +91 98765 43210"
                        />
                      </label>
                    </div>
                    <label>
                      Email address
                      <div className="account-email-field">
                        <Mail size={16} />
                        <input
                          value={user.email || ""}
                          readOnly
                          type="email"
                          aria-label="Account email"
                        />
                        <LockKeyhole size={14} />
                      </div>
                      <small>
                        Your email is used for secure sign-in and verification.
                      </small>
                    </label>
                    <div className="account-form-divider" />
                    <div className="account-card-title delivery">
                      <div>
                        <h2>Delivery details</h2>
                        <p>Save an address for your next little delivery.</p>
                      </div>
                      <MapPin size={21} />
                    </div>
                    <label>
                      Delivery address
                      <textarea
                        name="address"
                        disabled={!profileReady || busy}
                        autoComplete="street-address"
                        maxLength={1000}
                        value={form.address}
                        onChange={(e) => edit("address", e.target.value)}
                        placeholder="House / flat number, street, area and landmark"
                        rows={3}
                      />
                    </label>
                    <div className="account-form-grid">
                      <label>
                        City
                        <input
                          name="city"
                          disabled={!profileReady || busy}
                          autoComplete="address-level2"
                          maxLength={100}
                          value={form.city}
                          onChange={(e) => edit("city", e.target.value)}
                          placeholder="Your city"
                        />
                      </label>
                      <label>
                        PIN code
                        <input
                          name="postalCode"
                          disabled={!profileReady || busy}
                          autoComplete="postal-code"
                          inputMode="numeric"
                          maxLength={6}
                          pattern="[0-9]{6}"
                          value={form.postalCode}
                          onChange={(e) => edit("postalCode", e.target.value)}
                          placeholder="6-digit PIN code"
                        />
                      </label>
                    </div>
                    <div className="account-save-row">
                      <span>
                        <LockKeyhole size={13} /> Your delivery details are
                        private to your account.
                      </span>
                      <button
                        className="button"
                        disabled={busy || !dirty || !profileReady}
                      >
                        <Save size={16} />
                        {busy ? "Saving…" : "Save changes"}
                      </button>
                    </div>
                  </form>
                  <section className="account-card account-security-card">
                    <div className="account-icon">
                      <ShieldCheck size={23} />
                    </div>
                    <div>
                      <h2>Account security</h2>
                      <p>
                        Your password is securely managed by Firebase. To change
                        it, request a password-reset email.
                      </p>
                    </div>
                    <button
                      className="outline-button"
                      disabled={busy}
                      onClick={async () => {
                        if (!auth || !user.email) return;
                        setBusy(true);
                        setError("");
                        setStatus("");
                        try {
                          await sendPasswordResetEmail(auth, user.email, {
                            url: new URL(
                              "/account",
                              window.location.origin,
                            ).toString(),
                          });
                          setStatus(
                            "Password-reset request accepted. Check Inbox and Spam for the link.",
                          );
                        } catch (error) {
                          setError(loginError(error));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Mail size={15} /> Send reset email
                    </button>
                  </section>
                  <section className="account-order-info">
                    <ShoppingBag size={19} />
                    <p>
                      Orders and payments are confirmed personally on WhatsApp.
                      A saved address does not place an order or confirm
                      delivery.
                    </p>
                  </section>
                </>
              )}
            </div>
          </div>
        </main>
      )}
      <footer className="account-footer">
        <span>
          © {new Date().getFullYear()} {site.brandName}. All rights reserved.
        </span>
        <a href={`mailto:${site.email}`}>
          {site.email} <ArrowUpRight size={12} />
        </a>
      </footer>
      <GujjuBro user={user} />
    </div>
  );
}
