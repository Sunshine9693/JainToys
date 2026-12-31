import { sendEmailVerification, type User } from "firebase/auth";
import { verificationWait } from "./email-status.mjs";
export function lastVerificationRequest(uid: string): number {
  try {
    const value = Number(
      localStorage.getItem(`jaintoys-verification-${uid}`) || 0,
    );
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}
export async function requestVerification(
  user: User,
): Promise<{ accepted: boolean; message: string }> {
  if (user.emailVerified)
    return {
      accepted: false,
      message:
        "This email is already verified. Refresh your account to continue.",
    };
  const wait = verificationWait(lastVerificationRequest(user.uid));
  if (wait > 0)
    return {
      accepted: false,
      message: `A verification email was already requested. Please wait ${wait} seconds before resending.`,
    };
  try {
    await user.getIdToken(true);
    await sendEmailVerification(user, {
      url: new URL(
        window.location.pathname === "/admin" ? "/admin" : ["/account", "/profile"].includes(window.location.pathname) ? "/account?verified=1" : "/?verified=1",
        window.location.origin,
      ).toString(),
      handleCodeInApp: false,
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "auth/too-many-requests" || code === "auth/quota-exceeded") {
      try {
        localStorage.setItem(
          `jaintoys-verification-${user.uid}`,
          String(Date.now()),
        );
      } catch {
        /* Keep the original Firebase error. */
      }
    }
    throw error;
  }
  try {
    localStorage.setItem(
      `jaintoys-verification-${user.uid}`,
      String(Date.now()),
    );
  } catch {
    /* Email request remains valid if browser storage is unavailable. */
  }
  return {
    accepted: true,
    message: `Firebase accepted the verification request for ${user.email}. Check Inbox, Spam and Promotions for a verification message from the shop. Delivery can take a few minutes.`,
  };
}
