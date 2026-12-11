import { describe, it, expect } from "vitest";
import {
  emptyWorkspace,
  migrateWorkspace,
  validateWorkspace,
} from "../apps/new-web/src/domain";
import { encodeBackup, decodeBackup } from "../apps/new-web/src/backup";
describe("New Web backup boundaries", () => {
  it("migrates known versions and rejects future schemas", () => {
    const w = emptyWorkspace();
    expect(migrateWorkspace({ ...w, schemaVersion: 1 }).schemaVersion).toBe(2);
    expect(() => migrateWorkspace({ ...w, schemaVersion: 99 })).toThrow(
      "Unsupported",
    );
  });
  it("rejects duplicate collections and cyclic hierarchy", () => {
    const w = emptyWorkspace();
    expect(() =>
      validateWorkspace({
        ...w,
        collections: [...w.collections, w.collections[0]],
      }),
    ).toThrow("Duplicate");
    w.collections[0].parent_id = w.collections[0].id;
    expect(() => validateWorkspace(w)).toThrow("hierarchy");
  });
  it("roundtrips JSON without PDF binary or removed annotation features", async () => {
    const w = emptyWorkspace();
    const encoded = await encodeBackup(w);
    expect(await decodeBackup(encoded)).toEqual(w);
    expect(await encoded.text()).not.toMatch(
      /notes|bookmarks|annotations|highlights/,
    );
  });
  it("authenticates encrypted compressed backups and rejects wrong passwords", async () => {
    const w = emptyWorkspace();
    const file = await encodeBackup(w, "a long backup passphrase");
    expect(await decodeBackup(file, "a long backup passphrase")).toEqual(w);
    await expect(decodeBackup(file, "a wrong password value")).rejects.toThrow(
      "Incorrect",
    );
    await expect(encodeBackup(w, "short")).rejects.toThrow("12");
  });
  it("rejects oversized and malformed restores before applying them", async () => {
    await expect(
      decodeBackup(new Blob(['{"schemaVersion":2}'])),
    ).rejects.toThrow();
    await expect(
      decodeBackup(new Blob([new Uint8Array(26 * 1024 * 1024)])),
    ).rejects.toThrow("25 MiB");
  });
});

import { readFileSync } from "node:fs";
import { validatePublicData } from "../apps/new-web/src/domain";
const catalog = () =>
  Object.assign(
    {},
    ...["papers", "researchers", "paper_graph", "author_graph"].map((name) =>
      JSON.parse(
        readFileSync(
          new URL("../research-data/" + name + ".json", import.meta.url),
          "utf8",
        ),
      ),
    ),
  );
describe("published research evidence", () => {
  it("validates the actual snapshot used by Pages", () => {
    expect(
      validatePublicData(catalog()).researchers.length,
    ).toBeGreaterThanOrEqual(4);
  });
  it("rejects invented citation edges and false researcher attribution", () => {
    const data = validatePublicData(catalog());
    expect(() =>
      validatePublicData({
        ...data,
        paperEdges: [
          {
            source: data.papers[0].id,
            target: data.papers[0].id,
            type: "citation",
            provenance: data.papers[0].id,
          },
        ],
      }),
    ).toThrow("Unverified citation");
    const author = data.researchers[0];
    expect(() =>
      validatePublicData({
        ...data,
        researchers: [{ ...author, works: ["https://openalex.org/W0"] }],
      }),
    ).toThrow("authorship");
  });
});
