import test from "node:test";
import assert from "node:assert/strict";
import { validImageSource, validateSite } from "../src/site-validation.mjs";
import { whatsappLink } from "../src/order.mjs";
const fixture = () => ({
  brandName: "JainToys",
  heroTitle: "A little world",
  heroTitleSecond: "of happy.",
  heroImage: "/hero-toys.png",
  storyImage: "https://example.com/toys.jpg",
  email: "shop@example.com",
  address: "Patna, Bihar",
  whatsappNumber: "917488301557",
  heroButtonCategory: "All toys",
  themeAccent: "#df8c73",
  themeButton: "#2e4940",
  themeBackground: "#faf9f5",
  categories: [{ name: "Soft toys", image: "" }],
});
test("publishing accepts uploaded media and rejects executable or oversized image sources", () => {
  assert.equal(validImageSource("media:20f4a-900b"), true);
  assert.equal(validImageSource("https://example.com/image.png"), true);
  assert.equal(validImageSource("javascript:alert(1)"), false);
  assert.equal(validImageSource("data:image/svg+xml,<svg>"), false);
  assert.equal(
    validImageSource("https://example.com/" + "x".repeat(2048)),
    false,
  );
});
test("site publication blocks duplicate categories, missing hero, invalid contact and broken CTA", () => {
  assert.doesNotThrow(() => validateSite(fixture()));
  assert.throws(
    () =>
      validateSite({
        ...fixture(),
        categories: [
          { name: "Soft toys", image: "" },
          { name: "soft toys", image: "" },
        ],
      }),
    /unique/,
  );
  assert.throws(() => validateSite({ ...fixture(), heroImage: "" }), /image/);
  assert.throws(
    () => validateSite({ ...fixture(), whatsappNumber: "+91 7488" }),
    /country code/,
  );
  assert.throws(() => validateSite({ ...fixture(), email: "wrong" }), /email/);
  assert.throws(
    () =>
      validateSite({ ...fixture(), heroButtonCategory: "Removed category" }),
    /existing category/,
  );
});
test("WhatsApp links follow the published contact number", () => {
  assert.equal(
    new URL(whatsappLink("Toy enquiry", "919876543210")).pathname,
    "/919876543210",
  );
});
