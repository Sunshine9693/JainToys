export function validImageSource(value, required = true) {
  return (
    typeof value === "string" &&
    ((!required && value === "") ||
      value === "/hero-toys.png" ||
      /^https:\/\//.test(value) ||
      /^media:[a-zA-Z0-9-]+$/.test(value)) &&
    value.length <= 2048
  );
}
export function validateSite(site) {
  if (!site.brandName?.trim()) throw new Error("Enter the shop name.");
  if (!site.heroTitle?.trim() || !site.heroTitleSecond?.trim())
    throw new Error("Enter both hero heading lines.");
  if (!validImageSource(site.heroImage) || !validImageSource(site.storyImage))
    throw new Error("Choose a valid hero and story image.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email))
    throw new Error("Enter a valid contact email.");
  if (!/^\d{8,15}$/.test(site.whatsappNumber))
    throw new Error(
      "Enter the WhatsApp number with country code, using digits only.",
    );
  if (!site.address?.trim()) throw new Error("Enter the shop address.");
  if (
    !Array.isArray(site.categories) ||
    !site.categories.length ||
    site.categories.length > 12
  )
    throw new Error("Use between 1 and 12 categories.");
  const names = site.categories.map((c) => c.name.trim());
  if (
    new Set(names.map((n) => n.toLowerCase())).size !== names.length ||
    names.some((n) => !n || n.length > 60 || n === "All toys")
  )
    throw new Error(
      "Category names must be unique, non-empty and at most 60 characters.",
    );
  if (
    site.heroButtonCategory !== "All toys" &&
    !names.includes(site.heroButtonCategory)
  )
    throw new Error("Choose an existing category for the hero button.");
  for (const color of [
    site.themeAccent,
    site.themeButton,
    site.themeBackground,
  ])
    if (!/^#[a-fA-F0-9]{6}$/.test(color))
      throw new Error("Choose valid website colours.");
  for (const c of site.categories)
    if (!validImageSource(c.image, false))
      throw new Error(`Choose a valid image for ${c.name}.`);
  for (const [key, value] of Object.entries(site))
    if (typeof value === "string" && value.length > 3000)
      throw new Error(`${key} is too long (maximum 3000 characters).`);
}
