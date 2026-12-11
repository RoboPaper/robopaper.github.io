import Dexie, { liveQuery } from "dexie";
import type { Table } from "dexie";
import { useEffect, useState } from "react";
import { emptyWorkspace, validateWorkspace } from "./domain";
import type { Workspace } from "./domain";
class WorkspaceDB extends Dexie {
  workspaces!: Table<{ id: string; value: Workspace }>;
  assets!: Table<{
    hash: string;
    blob: Blob | ArrayBuffer;
    name: string;
    size: number;
  }>;
  constructor() {
    super("robopaper-new-web");
    this.version(1).stores({ workspaces: "&id", assets: "&hash" });
  }
}
export const db = new WorkspaceDB();
export async function initialize() {
  void navigator.storage?.persist?.().catch(() => false);
  await db.transaction("rw", db.workspaces, async () => {
    if (!(await db.workspaces.get("local")))
      await db.workspaces.add({ id: "local", value: emptyWorkspace() });
  });
}
export async function updateWorkspace(change: (w: Workspace) => void) {
  await db.transaction("rw", db.workspaces, async () => {
    const w = validateWorkspace(
      (await db.workspaces.get("local"))?.value ?? emptyWorkspace(),
    );
    change(w);
    await db.workspaces.put({ id: "local", value: validateWorkspace(w) });
  });
}
export async function replaceWorkspace(w: Workspace) {
  await db.workspaces.put({ id: "local", value: validateWorkspace(w) });
}
export async function saveAsset(file: File) {
  if (!file.size || file.size > 100 * 1024 * 1024)
    throw Error("Choose a PDF between 1 byte and 100 MiB.");
  if (
    new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== "%PDF-"
  )
    throw Error("This is not a PDF file.");
  const bytes = await file.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (!(await db.assets.get(hash)))
    await db.assets.put({
      hash,
      blob: bytes,
      name: file.name,
      size: file.size,
    });
  return { hash, name: file.name, size: file.size };
}
export function useWorkspace() {
  const [workspace, set] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let subscription:
      | ReturnType<ReturnType<typeof liveQuery>["subscribe"]>
      | undefined;
    void initialize()
      .then(() => {
        subscription = liveQuery(async () =>
          validateWorkspace((await db.workspaces.get("local"))!.value),
        ).subscribe({ next: set, error: (e) => setError(String(e)) });
      })
      .catch((e) => setError(String(e)));
    return () => subscription?.unsubscribe();
  }, []);
  return { workspace, error };
}
export async function storageStatus() {
  const estimate = await navigator.storage?.estimate?.();
  return {
    usage: estimate?.usage ?? 0,
    quota: estimate?.quota ?? 0,
    persistent: (await navigator.storage?.persisted?.()) ?? false,
    pdfs: await db.assets.count(),
  };
}
export async function cleanUnusedAssets() {
  const w = (await db.workspaces.get("local"))!.value;
  const used = new Set(
    w.papers.flatMap((p) => (p.attachment ? [p.attachment.hash] : [])),
  );
  await db.assets.bulkDelete(
    (await db.assets.toArray())
      .filter((a) => !used.has(a.hash))
      .map((a) => a.hash),
  );
}

export function assetBlob(asset: { blob: Blob | ArrayBuffer }) {
  return asset.blob instanceof Blob
    ? asset.blob
    : new Blob([asset.blob], { type: "application/pdf" });
}
