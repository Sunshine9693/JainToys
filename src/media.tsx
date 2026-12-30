import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { doc, getDoc, writeBatch } from "firebase/firestore";
import { Upload, ImagePlus, X } from "lucide-react";
import { db } from "./firebase";
const imageCache = new Map<string, Promise<string>>();
export function ManagedImage({
  src,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const [resolved, setResolved] = useState(
    src?.startsWith("media:") ? undefined : src,
  );
  useEffect(() => {
    let active = true;
    if (!src?.startsWith("media:")) {
      setResolved(src);
      return;
    }
    setResolved(undefined);
    if (!db) return;
    if (!imageCache.has(src)) {
      const request = getDoc(doc(db, "media", src.slice(6)))
        .then((s) => {
          if (!s.exists()) throw new Error("Image missing");
          return s.data().data as string;
        })
        .catch(() => {
          imageCache.delete(src);
          return "/hero-toys.png";
        });
      imageCache.set(src, request);
    }
    imageCache.get(src)!.then((url) => {
      if (active) setResolved(url);
    });
    return () => {
      active = false;
    };
  }, [src]);
  return (
    <img
      {...props}
      src={resolved}
      onError={(e) => {
        if (e.currentTarget.getAttribute("src") !== "/hero-toys.png")
          e.currentTarget.src = "/hero-toys.png";
      }}
    />
  );
}
export async function uploadImage(file: File) {
  if (!db) throw new Error("Firebase is not connected.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPG, PNG or WebP image.");
  if (file.size > 15 * 1024 * 1024)
    throw new Error("Choose an image smaller than 15 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Your browser cannot prepare this image.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let data = canvas.toDataURL("image/webp", 0.85);
  for (
    let quality = 0.75;
    data.length > 550000 && quality >= 0.25;
    quality -= 0.1
  )
    data = canvas.toDataURL("image/webp", quality);
  if (data.length > 550000)
    throw new Error(
      "This image is too detailed. Please choose a smaller image.",
    );
  const id = crypto.randomUUID();
  const meta = {
    fileName: file.name.slice(0, 120),
    createdAt: new Date().toISOString(),
  };
  const batch = writeBatch(db);
  batch.set(doc(db, "media", id), { data, ...meta });
  batch.set(doc(db, "mediaIndex", id), meta);
  await batch.commit();
  imageCache.set(`media:${id}`, Promise.resolve(data));
  return `media:${id}`;
}
export function ImagePicker({
  label,
  value,
  onChange,
  library = [],
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  library?: { id: string; fileName: string }[];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [choosing, setChoosing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="image-picker">
      <label>
        {label}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://… or upload an image"
          maxLength={2048}
        />
      </label>
      <div className="image-picker-row">
        {value ? (
          <ManagedImage src={value} alt={`${label} preview`} />
        ) : (
          <div className="image-placeholder">
            <ImagePlus size={25} />
          </div>
        )}
        <div>
          <button
            className="outline-button"
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload size={15} />
            {busy ? "Uploading…" : "Upload image"}
          </button>
          {library.length > 0 && (
            <button
              className="small-link"
              type="button"
              onClick={() => setChoosing(!choosing)}
            >
              Choose from media library
            </button>
          )}
          <small>
            JPG, PNG or WebP · up to 15 MB · optimised automatically
          </small>
        </div>
        {value && (
          <button
            className="icon-button"
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => onChange("")}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setError("");
          try {
            onChange(await uploadImage(f));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Upload failed.");
          } finally {
            setBusy(false);
            e.target.value = "";
          }
        }}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {choosing && (
        <div className="picker-library">
          {library.map((asset) => (
            <button
              key={asset.id}
              type="button"
              aria-label={`Use ${asset.fileName}`}
              onClick={() => {
                onChange(`media:${asset.id}`);
                setChoosing(false);
              }}
            >
              <ManagedImage src={`media:${asset.id}`} alt={asset.fileName} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
