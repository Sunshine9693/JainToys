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
      "Pending aur Confirmed order aap My Orders se cancel kar sakte ho. Processing order ke liye shop se baat karein. Delivered orders ke returns alag handle hote hain. Cancellation se payment automatically refund nahi hota.",
      [{ label: "My Orders", href: "/account?view=orders" }, support],
    );
  if (/return|refund|वापसी/.test(text))
    return reply(
      site.returnPolicy +
        "\nRefund ya eligibility ke liye shop se confirm karein.",
      [support],
    );
  if (/forgot|reset|password|otp|secret|token|api.?key/.test(text))
    return reply(
      "Account aur password-reset help My Profile ke secure login page par mil jayegi. Main passwords ya OTP nahi leta.",
      [{ label: "My Profile", href: "/account" }],
    );
  if (/deliver|shipping|courier|pincode|pin code|डिलीवरी/.test(text))
    return reply(
      site.deliveryPolicy +
        (/payment|\bpay\b/.test(text)
          ? "\nPayment instructions shop WhatsApp par confirm karegi; website status payment receipt nahi hai."
          : ""),
      [support],
    );
  if (/payment|\bpay\b|upi|card|cash|\bcod\b|पेमेंट/.test(text))
    return reply(
      "Payment shop ke saath WhatsApp par coordinate hota hai. Availability, delivery charges aur payment instructions pehle shop se confirm karein. Website order status payment receipt nahi hai.",
      [support],
    );
  if (/order|tracking|status|ऑर्डर/.test(text))
    return reply(
      signedIn
        ? "Apne orders ka live status My Orders mein dekhein: Pending, Confirmed, Processing, Delivered ya Cancelled. Kisi specific order ki help ke liye uska order ID shop ko bhejein."
        : "Apne account mein sign in karke My Orders se order status dekh sakte ho. Main kisi doosre customer ki details nahi dikhata.",
      [{ label: "My Orders", href: "/account?view=orders" }],
    );
  if (/wish|favour|favorite|save toy/.test(text))
    return reply(
      "Product ke heart par tap karke favourite save karein. Login ke baad My Wishlist aapke account ke saath sync hoti hai; guest favourites isi browser mein rehte hain.",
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
      "Current selling price har toy ke card par hai. Extra discount ya special offer ke liye shop se confirm kar lo; main koi coupon ya discount invent nahi karta.",
      [support],
    );
  if (/^(hi|hello|hey|hii|namaste|kem cho|help|gujju bro)[!. ]*$/.test(text))
    return reply(
      "Kem cho! Main Gujju Bro, aapka shopping guide. Budget, bachche ki age, ya toy type batao—jaise ‘₹1000 ke andar learning toys, 3 saal ke liye’. Main current catalog se help karunga.",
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
    text.match(/(\d{1,2})\s*(?:year|yrs?|saal|sal|साल)/) ||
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
      "Catalog abhi load nahi ho paya. Thodi der mein dobara try karein, ya current toys ke liye shop se WhatsApp par poochhein.",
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
      `${constraints ? constraints + "\n" : ""}Is selection mein matching toy nahi mila. ‘Show all toys’ bolkar filters reset kar sakte ho, ya budget/type badal kar try karein.`,
      [{ label: "Browse all toys", href: "/#shop" }, support],
    );
  const stocked = matches.some(
    (product) => product.stock > 0 && product.badge !== "SAMPLE",
  );
  const disclaimer = matches.some((product) => product.badge === "SAMPLE")
    ? "SAMPLE listings preview ke liye hain; real product/availability shop se confirm karein."
    : "";
  return reply(
    `${constraints ? constraints + "\n" : ""}${stocked ? "Ye current catalog ke kuch matching options hain. Product ka age label aur details zaroor check kar lena." : "Matching options mile, lekin ye abhi order ke liye available nahi dikh rahe. Real availability shop se confirm karein."}${disclaimer ? "\n" + disclaimer : ""}`,
    stocked ? [] : [support],
    matches.map((product) => product.id),
  );
}
