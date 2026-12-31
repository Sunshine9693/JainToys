export function validateProfile(values) {
  const result = Object.fromEntries(
    ["displayName", "phone", "address", "city", "postalCode"].map((key) => [
      key,
      String(values[key] || "").trim(),
    ]),
  );
  if (!result.displayName || result.displayName.length > 80)
    throw new Error("Enter a name between 1 and 80 characters.");
  if (
    result.phone &&
    (!/^[+()\d\s-]+$/.test(result.phone) ||
      result.phone.replace(/\D/g, "").length < 7 ||
      result.phone.replace(/\D/g, "").length > 15 ||
      result.phone.length > 20)
  )
    throw new Error(
      "Enter a valid phone number, including country code if needed.",
    );
  if (result.address.length > 1000)
    throw new Error("Keep the delivery address within 1000 characters.");
  if (result.city.length > 100)
    throw new Error("Keep the city name within 100 characters.");
  if (result.postalCode && !/^\d{6}$/.test(result.postalCode))
    throw new Error("Enter a 6-digit PIN code.");
  return result;
}
