import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

export function wishlistIds(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (id): id is string =>
              typeof id === "string" &&
              id.length > 0 &&
              id.length <= 1500 &&
              !id.includes("/"),
          ),
        ),
      ].slice(0, 200)
    : [];
}
export function browserWishlist() {
  try {
    return wishlistIds(
      JSON.parse(localStorage.getItem("jaintoys-saved") || "[]"),
    );
  } catch {
    return [];
  }
}
export function useWishlist(user: User | null) {
  const uid = user?.uid || null;
  const [data, setData] = useState<{
    uid: string | null;
    ids: string[];
    ready: boolean;
    error: string;
  }>({ uid: null, ids: browserWishlist(), ready: true, error: "" });
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!uid) {
      setData({ uid: null, ids: browserWishlist(), ready: true, error: "" });
      return;
    }
    setData({ uid, ids: [], ready: false, error: "" });
    if (!db) {
      setData({
        uid,
        ids: [],
        ready: false,
        error: "Wishlist services are unavailable.",
      });
      return;
    }
    return onSnapshot(
      doc(db, "wishlists", uid),
      (snapshot) =>
        setData({
          uid,
          ids: wishlistIds(snapshot.data()?.productIds),
          ready: true,
          error: "",
        }),
      () =>
        setData({
          uid,
          ids: [],
          ready: false,
          error: "Could not load your wishlist. Please retry.",
        }),
    );
  }, [uid, retry]);
  const current =
    data.uid === uid ? data : { uid, ids: [], ready: false, error: "" };
  async function change(id: string, remove: boolean, imports?: string[]) {
    if (busy || !current.ready)
      throw new Error("Please wait for your wishlist to load.");
    if (!uid) {
      if (!remove && !current.ids.includes(id) && current.ids.length >= 200)
        throw new Error(
          "Your wishlist can hold up to 200 toys. Remove a toy before adding another.",
        );
      const ids = remove
        ? current.ids.filter((value) => value !== id)
        : wishlistIds([...current.ids, id]);
      localStorage.setItem("jaintoys-saved", JSON.stringify(ids));
      setData({ uid: null, ids, ready: true, error: "" });
      return;
    }
    if (!db) throw new Error("Wishlist services are unavailable.");
    setBusy(true);
    try {
      await runTransaction(db, async (transaction) => {
        const ref = doc(db!, "wishlists", uid);
        const snapshot = await transaction.get(ref);
        const old = wishlistIds(snapshot.data()?.productIds);
        const ids = imports
          ? [...new Set([...old, ...imports])]
          : remove
            ? old.filter((value) => value !== id)
            : [...new Set([...old, id])];
        if (ids.length > 200)
          throw new Error(
            "Your wishlist can hold up to 200 toys. Remove a toy before adding another.",
          );
        transaction.set(ref, { productIds: ids, updatedAt: serverTimestamp() });
      });
    } finally {
      setBusy(false);
    }
  }
  return {
    ...current,
    busy,
    retry: () => setRetry((value) => value + 1),
    toggle: (id: string) => change(id, current.ids.includes(id)),
    remove: (id: string) => change(id, true),
    importBrowser: () => change("", false, browserWishlist()),
  };
}
