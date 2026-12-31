import test from "node:test";
import assert from "node:assert/strict";
import {
  finishRegistration,
  verificationWait,
  verificationError,
} from "../src/email-status.mjs";
test("verification still runs when the account profile update fails", async () => {
  let attempted = false;
  const result = await finishRegistration(
    { uid: "new-user" },
    {
      updateProfile: async () => {
        throw new Error("Network interruption");
      },
      sendVerification: async () => {
        attempted = true;
        return { accepted: true, message: "Request accepted" };
      },
    },
  );
  assert.equal(attempted, true);
  assert.equal(result.accepted, true);
  assert.equal(result.profileUpdated, false);
});
test("created account remains recoverable when sending verification fails", async () => {
  const result = await finishRegistration(
    { uid: "new-user" },
    {
      updateProfile: async () => {},
      sendVerification: async () => {
        throw { code: "auth/quota-exceeded" };
      },
    },
  );
  assert.equal(result.accepted, false);
  assert.match(result.message, /sending limit/);
  assert.equal(result.profileUpdated, true);
});
test("resend cooldown expires and reports useful Firebase failures", () => {
  assert.equal(verificationWait(100000, 100000), 60);
  assert.equal(verificationWait(100000, 159001), 1);
  assert.equal(verificationWait(100000, 160000), 0);
  assert.match(
    verificationError({ code: "auth/too-many-requests" }),
    /temporarily limited/,
  );
  assert.match(
    verificationError({ code: "auth/invalid-user-token" }),
    /sign out/,
  );
  assert.match(
    verificationError({ code: "auth/network-request-failed" }),
    /connection/,
  );
});
