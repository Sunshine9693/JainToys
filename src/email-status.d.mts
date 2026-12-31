import type { User } from "firebase/auth";
export const VERIFICATION_COOLDOWN_MS: number;
export function verificationWait(lastRequestedAt: number, now?: number): number;
export function verificationError(error: unknown): string;
export function finishRegistration(
  user: User,
  operations: {
    updateProfile: (user: User) => Promise<unknown>;
    sendVerification: (
      user: User,
    ) => Promise<{ accepted: boolean; message: string }>;
  },
): Promise<{ accepted: boolean; message: string; profileUpdated: boolean }>;
