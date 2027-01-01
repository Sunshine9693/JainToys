export const emptyShoppingFilters = {
  maxPrice: null,
  minPrice: null,
  age: null,
  category: null,
};
const aliases = [
  [/soft|teddy|bear|bunny|cuddle|plush|टेडी|सॉफ्ट/, "soft"],
  [/learn|puzzle|block|educat|montessori|सीख/, "learning"],
  [/wood|stack|rainbow|लकड़ी/, "wooden"],
  [/gift|birthday|present|bundle|गिफ्ट|जन्मदिन/, "gift"],
  [/baby|infant|newborn|toddler|शिशु/, "baby"],
];
function ageFits(label, age) {
  const numbers = label.match(/\d+/g)?.map(Number) || [];
  return label.includes("+")
    ? age >= (numbers[0] || 0)
    : numbers.length > 1
      ? age >= numbers[0] && age <= numbers[1]
      : true;
}
export function shoppingReply(
  message,
  products,
  site,
  previous = emptyShoppingFilters,
  { signedIn = false, catalogReady = true } = {},
) {
  const text = message.toLowerCase().replace(/,/g, "").trim();
  let filters = { ...previous };
  const reply = (body, links = [], ids = []) => ({
    text: body,
    links,
    productIds: ids,
    filters,
  });
  const support = { label: "Chat with the shop", href: "whatsapp" };
  if (/cancel|रद्द/.test(text))
    return reply(
      "You can cancel Pending and Confirmed orders from My Orders. Contact the shop to cancel a Processing order. Delivered orders require a separate returns process. Cancellation does not automatically refund a payment.",
      [{ label: "My Orders", href: "/account?view=orders" }, support],
    );
  if (/return|refund|वापसी/.test(text))
    return reply(
      site.returnPolicy +
        "\nPlease confirm refund arrangements and eligibility with the shop.",
      [support],
    );
  if (/forgot|reset|password|otp|secret|token|api.?key/.test(text))
    return reply(
      "Use the secure My Profile page for account and password-reset help. I do not ask for passwords or one-time codes.",
      [{ label: "My Profile", href: "/account" }],
    );
  if (/deliver|shipping|courier|pincode|pin code|डिलीवरी/.test(text))
    return reply(
      site.deliveryPolicy +
        (/payment|\bpay\b/.test(text)
          ? "\nThe shop will confirm payment instructions on WhatsApp. An order status is not a payment receipt."
          : ""),
      [support],
    );
  if (/payment|\bpay\b|upi|card|cash|\bcod\b|पेमेंट/.test(text))
    return reply(
      "Payments are coordinated with the shop on WhatsApp. Please confirm availability, delivery charges and payment instructions before paying. An order status is not a payment receipt.",
      [support],
    );
  if (/order|tracking|status|ऑर्डर/.test(text))
    return reply(
      signedIn
        ? "View your live order status in My Orders: Pending, Confirmed, Processing, Delivered or Cancelled. Share the order ID with the shop if you need help with a specific order."
        : "Please sign in to view your order status in My Orders. I do not display another customer's private details.",
      [{ label: "My Orders", href: "/account?view=orders" }],
    );
  if (/wish|favour|favorite|save toy/.test(text))
    return reply(
      "Tap the heart on a product to save it. My Wishlist syncs with your account when you sign in. Guest favourites stay in this browser.",
      [{ label: "My Wishlist", href: "/account?view=wishlist" }],
    );
  if (
    /contact|address|location|kaha|dukan|phone|number|email|\bpata\b/.test(text)
  )
    return reply(
      `${site.brandName}\n${site.address}\n${site.phone}\n${site.email}${site.businessHours ? `\n${site.businessHours}` : ""}`,
      [support],
    );
  if (/coupon|discount|offer/.test(text))
    return reply(
      "Each toy's card shows its current selling price. Please check with the shop for additional discounts or special offers; I cannot promise an unlisted offer.",
      [support],
    );
  if (/^(hi|hello|hey|hii|namaste|kem cho|help|gujju bro)[!. ]*$/.test(text))
    return reply(
      "Kem cho! Main Gujju Bro 👋\nTell me your budget, the child's age or the type of toy you want—for example, ‘Learning toys under ₹1000 for a 3-year-old’. I will help you explore the current catalog.",
    );
  if (/show all|all toys|sab toys|reset|start over|naya search/.test(text))
    filters = { ...emptyShoppingFilters };
  const upper =
    text.match(
      /(?:under|below|budget|max(?:imum)?|upto|up to|andar|tak)\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})(?!\d)/,
    ) ||
    text.match(/(?:₹|rs\.?|inr)\s*(\d{1,7})/) ||
    text.match(/^(\d{1,7})$/);
  const hindiUpper = text.match(
    /(\d{1,7})\s*(?:rupees|rupaye|rs\.?|₹)?\s*(?:ke\s*)?(?:andar|tak|se kam)/,
  );
  if (upper || hindiUpper) {
    filters.maxPrice = Number((upper || hindiUpper)[1]);
    filters.minPrice = null;
  }
  const range = text.match(
    /(?:between|budget)\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})\s*(?:and|to|se|-)\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})/,
  );
  if (range) {
    filters.minPrice = Math.min(Number(range[1]), Number(range[2]));
    filters.maxPrice = Math.max(Number(range[1]), Number(range[2]));
  }
  const age =
    text.match(/(\d{1,2})\s*[-–]?\s*(?:year|yrs?|saal|sal|साल)/) ||
    text.match(/(?:age|aged|umar)\s*(\d{1,2})/);
  if (age) filters.age = Number(age[1]);
  const category = aliases.find(([pattern]) => pattern.test(text));
  const exactCategory = products.find((product) =>
    text.includes(product.category.toLowerCase()),
  );
  if (category) filters.category = category[1];
  else if (exactCategory)
    filters.category = exactCategory.category.toLowerCase();
  if (!catalogReady)
    return reply(
      "The catalog has not loaded yet. Please try again shortly, or ask the shop about current toys on WhatsApp.",
      [support],
    );
  const tokens = text
    .split(/[^\p{L}\p{N}]+/u)
    .filter(
      (word) =>
        word.length > 2 &&
        ![
          "toys",
          "toy",
          "show",
          "mujhe",
          "chahiye",
          "under",
          "andar",
          "budget",
          "years",
          "year",
          "liye",
          "best",
          "kuch",
          "please",
          "saal",
          "gujju",
          "bro",
        ].includes(word),
    );
  const candidates = products.filter(
    (product) =>
      Number.isFinite(product.price) &&
      product.price > 0 &&
      (filters.maxPrice === null || product.price <= filters.maxPrice) &&
      (filters.minPrice === null || product.price >= filters.minPrice) &&
      (filters.age === null || ageFits(product.age, filters.age)) &&
      (!filters.category ||
        product.category.toLowerCase().includes(filters.category)),
  );
  const score = (product) =>
    tokens.reduce(
      (sum, word) =>
        sum +
        (product.name.toLowerCase().includes(word)
          ? 2
          : product.category.toLowerCase().includes(word)
            ? 1
            : 0),
      0,
    );
  const matches = candidates
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        Number(b.stock > 0) - Number(a.stock > 0) ||
        a.price - b.price,
    )
    .slice(0, 3);
  const constraints = [
    filters.maxPrice !== null
      ? `Budget: ${filters.minPrice !== null ? `₹${filters.minPrice}–` : "up to "}₹${filters.maxPrice}`
      : "",
    filters.age !== null ? `Age: ${filters.age} years` : "",
    filters.category ? `Type: ${filters.category}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (!matches.length)
    return reply(
      `${constraints ? constraints + "\n" : ""}No matching toys were found for these filters. Try a different budget or toy type, or choose ‘Show all toys’ to reset your filters.`,
      [{ label: "Browse all toys", href: "/#shop" }, support],
    );
  const stocked = matches.some(
    (product) => product.stock > 0 && product.badge !== "SAMPLE",
  );
  const disclaimer = matches.some((product) => product.badge === "SAMPLE")
    ? "SAMPLE listings are for preview only. Please confirm actual products and availability with the shop."
    : "";
  return reply(
    `${constraints ? constraints + "\n" : ""}${stocked ? "Here are some matching options from the current catalog. Please check each product's age label and details." : "I found matching options, but they are not currently shown as available to order. Please confirm actual availability with the shop."}${disclaimer ? "\n" + disclaimer : ""}`,
    stocked ? [] : [support],
    matches.map((product) => product.id),
  );
}
