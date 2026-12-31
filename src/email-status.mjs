export const VERIFICATION_COOLDOWN_MS = 60000;
export function verificationWait(lastRequestedAt, now = Date.now()) {
  return Math.max(
    0,
    Math.ceil((lastRequestedAt + VERIFICATION_COOLDOWN_MS - now) / 1000),
  );
}
export function verificationError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/too-many-requests":
      "Firebase has temporarily limited email requests. Please wait a few minutes before trying again.",
    "auth/quota-exceeded":
      "The email sending limit has been reached. Please try again later or contact the shop.",
    "auth/network-request-failed":
      "The email request could not reach Firebase. Check your connection and try again.",
    "auth/invalid-user-token":
      "Your session has expired. Please sign out, sign in again and resend verification.",
    "auth/user-token-expired":
      "Your session has expired. Please sign out, sign in again and resend verification.",
    "auth/user-disabled":
      "This account has been disabled. Please contact the shop.",
    "auth/unauthorized-continue-uri":
      "The verification redirect is not configured correctly. Please contact the shop.",
    "auth/invalid-continue-uri":
      "The verification redirect is not configured correctly. Please contact the shop.",
    "auth/operation-not-allowed":
      "Verification email is unavailable. Please contact the shop.",
  };
  return (
    messages[code] ||
    `The verification email request failed. Please try again.${code ? ` (${code})` : ""}`
  );
}
export async function finishRegistration(
  user,
  { updateProfile, sendVerification },
) {
  let profileUpdated = true;
  try {
    await updateProfile(user);
  } catch {
    profileUpdated = false;
  }
  try {
    const result = await sendVerification(user);
    return { ...result, profileUpdated };
  } catch (error) {
    return {
      accepted: false,
      message: verificationError(error),
      profileUpdated,
    };
  }
}
