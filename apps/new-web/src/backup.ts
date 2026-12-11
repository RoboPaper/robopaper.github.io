import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { migrateWorkspace } from "./domain";
import type { Workspace } from "./domain";
const MAGIC = "RPNWENC1\n";
const MAX = 25 * 1024 * 1024;
const bytes = (b: Uint8Array) => b.slice().buffer as ArrayBuffer;
async function key(password: string, salt: Uint8Array) {
  if (password.length < 12)
    throw Error("Use a passphrase with at least 12 characters.");
  const material = await crypto.subtle.importKey(
    "raw",
    strToU8(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(salt), iterations: 310000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encodeBackup(w: Workspace, password?: string) {
  const json = JSON.stringify(migrateWorkspace(w));
  if (strToU8(json).length > MAX)
    throw Error("Workspace metadata exceeds the 25 MiB backup limit.");
  if (!password) return new Blob([json], { type: "application/json" });
  const zip = zipSync({ "workspace.json": strToU8(json) }, { level: 6 });
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key(password, salt),
      bytes(zip),
    ),
  );
  const output = new Uint8Array(strToU8(MAGIC).length + 28 + encrypted.length);
  output.set(strToU8(MAGIC));
  output.set(salt, MAGIC.length);
  output.set(iv, MAGIC.length + 16);
  output.set(encrypted, MAGIC.length + 28);
  return new Blob([output], { type: "application/octet-stream" });
}
export async function decodeBackup(file: Blob, password?: string) {
  if (file.size > MAX)
    throw Error(
      "Workspace backups are limited to 25 MiB. PDFs belong in separate files.",
    );
  const data = new Uint8Array(await file.arrayBuffer());
  if (strFromU8(data.subarray(0, MAGIC.length)) !== MAGIC)
    return migrateWorkspace(JSON.parse(strFromU8(data)));
  if (!password) throw Error("Enter the backup passphrase.");
  let zip: ArrayBuffer;
  try {
    zip = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: data.slice(MAGIC.length + 16, MAGIC.length + 28) },
      await key(password, data.slice(MAGIC.length, MAGIC.length + 16)),
      bytes(data.slice(MAGIC.length + 28)),
    );
  } catch {
    throw Error("Incorrect passphrase or damaged encrypted backup.");
  }
  const files = unzipSync(new Uint8Array(zip), {
    filter: (entry) =>
      entry.name === "workspace.json" && entry.originalSize <= MAX,
  });
  if (!files["workspace.json"]) throw Error("Invalid backup archive.");
  return migrateWorkspace(JSON.parse(strFromU8(files["workspace.json"])));
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
