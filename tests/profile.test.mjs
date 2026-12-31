import test from "node:test";
import assert from "node:assert/strict";
import { validateProfile } from "../src/profile-validation.mjs";
test("profile trims contact details and permits an empty delivery address", () => {
  assert.deepEqual(
    validateProfile({
      displayName: " Asha Jain ",
      phone: " +91 98765 43210 ",
      address: " Patna ",
      city: " Patna ",
      postalCode: " 800003 ",
    }),
    {
      displayName: "Asha Jain",
      phone: "+91 98765 43210",
      address: "Patna",
      city: "Patna",
      postalCode: "800003",
    },
  );
  assert.doesNotThrow(() =>
    validateProfile({
      displayName: "Asha",
      phone: "",
      address: "",
      city: "",
      postalCode: "",
    }),
  );
});
test("profile rejects invalid names, phone numbers and PIN codes", () => {
  const base = {
    displayName: "Asha",
    phone: "",
    address: "",
    city: "",
    postalCode: "",
  };
  assert.throws(() => validateProfile({ ...base, displayName: "  " }), /name/);
  assert.throws(() => validateProfile({ ...base, phone: "hello" }), /phone/);
  assert.throws(
    () => validateProfile({ ...base, postalCode: "123" }),
    /6-digit/,
  );
  assert.throws(
    () => validateProfile({ ...base, address: "a".repeat(1001) }),
    /1000/,
  );
});
