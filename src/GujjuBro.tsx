import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { Bot, Heart, RotateCcw, Send, ShoppingBag, X } from "lucide-react";
import type { User } from "firebase/auth";
import { db } from "./firebase";
import type { Product } from "./data";
import { useSiteSettings } from "./site";
import { ManagedImage } from "./media";
import { whatsappLink } from "./order.mjs";
import {
  emptyShoppingFilters,
  shoppingReply,
  type ShoppingReply,
} from "./gujju-guide.mjs";
import "./gujju-bro.css";

type Message = {
  id: number;
  from: "bot" | "user";
  text: string;
  productIds?: string[];
  links?: ShoppingReply["links"];
};
const welcome: Message = {
  id: 0,
  from: "bot",
  text: "Kem cho! Main Gujju Bro 👋\nTell me your budget, the child's age or the type of toy you are looking for. Let's find a little favourite!",
};
export default function GujjuBro({
  user = null,
  products: provided,
  loading = false,
  onAdd,
  hidden = false,
}: {
  user?: User | null;
  products?: Product[];
  loading?: boolean;
  onAdd?: (product: Product) => boolean;
  hidden?: boolean;
}) {
  const { site } = useSiteSettings();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState(emptyShoppingFilters);
  const sequence = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({top: 0, height: window.innerHeight, width: window.innerWidth});
  const entry = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const products = provided ?? catalog;
  const catalogReady = provided !== undefined ? !loading : ready;
  useEffect(() => {
    if (provided !== undefined || !open) return;
    if (!db) {
      setReady(false);
      return;
    }
    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        setCatalog(
          snapshot.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as Product,
          ),
        );
        setReady(true);
      },
      () => setReady(false),
    );
  }, [provided, open]);
  useEffect(() => {
    if (!open || hidden) return;
    const visual = window.visualViewport;
    const resize = () => setViewport({top: visual?.offsetTop ?? 0, height: visual?.height ?? window.innerHeight, width: visual?.width ?? window.innerWidth});
    resize();
    visual?.addEventListener("resize", resize);
    visual?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    // Opening the assistant must not summon the phone keyboard.
    if (window.matchMedia("(min-width: 601px)").matches) entry.current?.focus({preventScroll: true});
    const mobile = window.matchMedia("(max-width: 600px)").matches;
    const previousOverflow = document.body.style.overflow;
    if (mobile) document.body.style.overflow = "hidden";
    return () => {
      visual?.removeEventListener("resize", resize);
      visual?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
      if (mobile) document.body.style.overflow = previousOverflow;
    };
  }, [open, hidden]);
  useEffect(() => {
    if (open && !hidden && conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight;
  }, [open, messages, hidden, viewport.height]);
  function send(value: string) {
    const text = value.trim().slice(0, 500);
    if (!text) return;
    const response = shoppingReply(text, products, site, filters, {
      signedIn: !!user,
      catalogReady,
    });
    setFilters(response.filters);
    setMessages((previous) =>
      [
        ...previous,
        { id: sequence.current++, from: "user" as const, text },
        {
          id: sequence.current++,
          from: "bot" as const,
          text: response.text,
          productIds: response.productIds,
          links: response.links,
        },
      ].slice(-32),
    );
    setInput("");
    setNotice("");
  }
  function close() {
    setOpen(false);
    launcher.current?.focus({preventScroll: true});
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    send(input);
  }
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(value);
  if (hidden) return null;
  return (
    <div className={`gujju-widget ${open ? "is-open" : ""}`} style={{"--chat-top": `${viewport.top}px`, "--chat-height": `${viewport.height}px`, "--chat-width": `${viewport.width}px`} as CSSProperties}>
      <button
        ref={launcher}
        className="gujju-launcher"
        aria-label={
          open ? "Close Gujju Bro" : "Open Gujju Bro shopping assistant"
        }
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? <X size={21} /> : <Bot size={23} />}
        <span>Gujju Bro</span>
        {!open && <i>Shopping help</i>}
      </button>
      {open && (
        <section
          className="gujju-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="gujju-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
        >
          <header className="gujju-header">
            <div className="gujju-avatar">
              <Bot size={25} />
            </div>
            <div>
              <h2 id="gujju-title">Gujju Bro</h2>
              <p>Your little shopping guide</p>
            </div>
            <button
              aria-label="Reset Gujju Bro chat"
              onClick={() => {
                setMessages([welcome]);
                setFilters({ ...emptyShoppingFilters });
                setNotice("");
              }}
            >
              <RotateCcw size={15} />
            </button>
            <button aria-label="Close shopping chat" onClick={close}>
              <X size={19} />
            </button>
          </header>
          <div
            ref={conversation}
            className="gujju-messages"
            role="log"
            aria-label="Shopping conversation"
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message) => (
              <div className={`gujju-message ${message.from}`} key={message.id}>
                <small>{message.from === "bot" ? "Gujju Bro" : "You"}</small>
                <p>{message.text}</p>
                {message.productIds?.map((id) => {
                  const product = products.find((product) => product.id === id);
                  return product ? (
                    <article className="gujju-product" key={id}>
                      <ManagedImage src={product.image} alt={product.name} />
                      <div>
                        <h3>{product.name}</h3>
                        <span>
                          {money(product.price)} · {product.age}
                        </span>
                        <small>
                          {product.badge === "SAMPLE"
                            ? "SAMPLE · preview only"
                            : product.stock > 0
                              ? `${product.stock} in stock`
                              : "Out of stock"}
                        </small>
                        <div className="gujju-product-actions">
                          <a href={`/?product=${encodeURIComponent(id)}`}>
                            View toy
                          </a>
                          {onAdd &&
                            product.stock > 0 &&
                            product.badge !== "SAMPLE" && (
                              <button
                                onClick={() => {
                                  const added = onAdd(product);
                                  setNotice(
                                    added
                                      ? `${product.name} added. Check your shopping bag for the final quantity.`
                                      : "Available stock limit reached. Please review your shopping bag.",
                                  );
                                }}
                              >
                                <ShoppingBag size={12} /> Add to bag
                              </button>
                            )}
                        </div>
                      </div>
                    </article>
                  ) : (
                    <p className="gujju-unavailable" key={id}>
                      This toy is no longer in the catalog.
                    </p>
                  );
                })}
                {message.links?.map((link) => (
                  <a
                    className="gujju-link"
                    key={link.label}
                    href={
                      link.href === "whatsapp"
                        ? whatsappLink(
                            `Hello ${site.brandName}! Gujju Bro sent me. I need help choosing a toy.`,
                            site.whatsappNumber,
                          )
                        : link.href
                    }
                    target={link.href === "whatsapp" ? "_blank" : undefined}
                    rel={link.href === "whatsapp" ? "noreferrer" : undefined}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="gujju-suggestions" aria-label="Shopping suggestions">
            {[
              "Under ₹500",
              "For age 3",
              "Soft toys",
              "Show all toys",
              "My orders",
              "Delivery & payment",
            ].map((text) => (
              <button key={text} onClick={() => send(text)}>
                {text}
              </button>
            ))}
          </div>
          {notice && (
            <p className="gujju-notice" role="status">
              {notice}
            </p>
          )}
          <form className="gujju-input" onSubmit={submit}>
            <input
              ref={entry}
              aria-label="Message Gujju Bro"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={500}
              placeholder="Your budget, age or toy type…"
              autoComplete="off"
            />
            <button
              type="submit"
              aria-label="Send message to Gujju Bro"
              disabled={!input.trim()}
            >
              <Send size={18} />
            </button>
          </form>
          <p className="gujju-disclaimer">
            <Heart size={10} /> Catalog-based guide · Final
            availability/payment: shop WhatsApp.
          </p>
        </section>
      )}
    </div>
  );
}
