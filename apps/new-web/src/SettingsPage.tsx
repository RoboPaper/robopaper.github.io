import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { emptyWorkspace, stamp } from "./domain";
import type { Workspace } from "./domain";
import {
  storageStatus,
  cleanUnusedAssets,
  replaceWorkspace,
  db,
  updateWorkspace,
} from "./storage";
import { Button, Panel, Modal, External, date } from "./ui";
import { encodeBackup, decodeBackup, download } from "./backup";
import { errorMessage as message } from "./utils";
export default function SettingsPage({
  w,
  theme,
  setTheme,
  fail,
  notify,
}: {
  w: Workspace;
  theme: string;
  setTheme: (t: "dark" | "light" | "system") => void;
  fail: (e: unknown) => void;
  notify: (s: string) => void;
}) {
  const [storage, setStorage] = useState<Awaited<
      ReturnType<typeof storageStatus>
    > | null>(null),
    [password, setPassword] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState<Workspace | null>(null),
    [error, setError] = useState(""),
    [clear, setClear] = useState(false),
    [busy, setBusy] = useState(false);
  const refresh = () => void storageStatus().then(setStorage).catch(fail);
  useEffect(refresh, []);
  async function backup(encrypted: boolean) {
    setBusy(true);
    try {
      const now = stamp();
      const copy = { ...w, preferences: { ...w.preferences, lastBackup: now } };
      download(
        await encodeBackup(copy, encrypted ? password : undefined),
        "robopaper-new-web-" +
          now.slice(0, 10) +
          (encrypted ? ".zip.enc" : ".json"),
      );
      await updateWorkspace((x) => {
        x.preferences.lastBackup = now;
      });
      notify("Backup downloaded. PDFs are kept separately.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="nw-page nw-settings">
      <header className="nw-page-heading">
        <div>
          <span className="nw-eyebrow">Make space your own</span>
          <h1>Settings</h1>
          <p>Your workspace belongs to you.</p>
        </div>
        <ShieldCheck size={24} />
      </header>
      <SettingsSection
        title="Appearance"
        subtitle="A distinct material and palette for each environment."
      >
        <div className="nw-theme-options">
          {(["dark", "light", "system"] as const).map((t) => (
            <button
              className={"nw-theme-option " + t}
              key={t}
              aria-pressed={theme === t}
              onClick={() => setTheme(t)}
            >
              <div />
              <strong>
                {t === "dark"
                  ? "Aurora Glass"
                  : t === "light"
                    ? "Ethereal Light"
                    : "Follow system"}
              </strong>
            </button>
          ))}
        </div>
      </SettingsSection>
      <SettingsSection
        title="Local storage"
        subtitle="IndexedDB holds papers and personal reading data. The original RoboPaper workspace is separate."
      >
        <div className="nw-storage-grid">
          <span>
            <strong>{storage?.pdfs ?? "…"}</strong> cached PDFs
          </span>
          <span>
            <strong>
              {storage ? Math.round(storage.usage / 1048576) + " MiB" : "…"}
            </strong>{" "}
            origin usage
          </span>
          <span>
            <strong>
              {storage ? Math.round(storage.quota / 1073741824) + " GiB" : "…"}
            </strong>{" "}
            origin quota
          </span>
          <span>
            <strong>
              {storage?.persistent ? "Persistent" : "Best effort"}
            </strong>{" "}
            browser retention
          </span>
        </div>
        <p>
          Browser storage can be removed by clearing site data or by private
          browsing. Back up your reading data regularly.
        </p>
        <div className="nw-row">
          <Button
            onClick={() =>
              void navigator.storage
                ?.persist?.()
                .then((ok) => {
                  notify(
                    ok
                      ? "Persistent storage enabled."
                      : "The browser did not grant persistent storage. Keep backups.",
                  );
                  refresh();
                })
                .catch(fail)
            }
          >
            Request persistent storage
          </Button>
          <Button
            onClick={() =>
              void cleanUnusedAssets()
                .then(() => {
                  refresh();
                  notify("Unused PDF blobs removed.");
                })
                .catch(fail)
            }
          >
            Clean unused PDFs
          </Button>
          <Button kind="danger" onClick={() => setClear(true)}>
            Clear PDF cache
          </Button>
        </div>
      </SettingsSection>
      <SettingsSection
        title="Backup & restore"
        subtitle="Versioned, validated backups include metadata, reading progress and favorites. Original PDF files are excluded."
      >
        <p>
          Last backup:{" "}
          {w.preferences.lastBackup
            ? date(w.preferences.lastBackup)
            : "Not backed up yet"}
        </p>
        <label>
          Encryption passphrase (12+ characters)
          <input
            aria-label="Backup passphrase"
            autoComplete="new-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Keep this somewhere safe"
          />
        </label>
        <div className="nw-row">
          <Button disabled={busy} onClick={() => void backup(false)}>
            Export workspace JSON
          </Button>
          <Button
            disabled={busy || password.length < 12}
            onClick={() => void backup(true)}
          >
            Export encrypted ZIP
          </Button>
        </div>
        <p className="nw-muted">
          Encrypted backups use a compressed ZIP payload with AES-256-GCM and
          PBKDF2. The .zip.enc file is restored here with your passphrase.
        </p>
        <label>
          Choose a backup
          <input
            aria-label="Workspace backup file"
            type="file"
            accept=".json,.enc"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setError("");
            }}
          />
        </label>
        <Button
          disabled={!file || busy}
          onClick={() =>
            void (async () => {
              setBusy(true);
              try {
                setPreview(await decodeBackup(file!, password || undefined));
                setError("");
              } catch (e) {
                setError(message(e));
              } finally {
                setBusy(false);
              }
            })()
          }
        >
          Validate & preview restore
        </Button>
        {error && (
          <p role="alert" className="nw-error">
            {error}
          </p>
        )}
      </SettingsSection>
      <SettingsSection
        title="Research data & AI"
        subtitle="Public research metadata is a verified OpenAlex snapshot refreshed by a separate scheduled GitHub workflow."
      >
        <p>
          No API keys, private GitHub tokens, personal local PDFs are published.
          The AI adapter is currently unconfigured and sends no content
          externally.
        </p>
        <External href="https://github.com/RoboPaper/robopaper.github.io/tree/main/apps/new-web">
          New Web source & documentation
        </External>
        <p className="nw-muted">
          Workspace schema {emptyWorkspace().schemaVersion} · New Web 1.0 ·
          Experimental
        </p>
      </SettingsSection>
      {preview && (
        <Modal
          title="Replace the local workspace?"
          description="Validation passed. Review the backup before replacing metadata on this device. Existing PDF blobs remain; missing files can be reattached."
          close={() => setPreview(null)}
        >
          <p>
            {preview.papers.length} papers · {preview.collections.length}{" "}
            collections
          </p>
          <p>
            Back up current data first. This replaces your current New Web
            metadata.
          </p>
          <div className="nw-row">
            <Button onClick={() => setPreview(null)}>Cancel</Button>
            <Button
              kind="primary"
              onClick={() =>
                void replaceWorkspace(preview)
                  .then(() => {
                    setPreview(null);
                    notify(
                      "Workspace restored. Reattach PDFs that are missing on this device.",
                    );
                    refresh();
                  })
                  .catch(fail)
              }
            >
              Replace workspace
            </Button>
          </div>
        </Modal>
      )}
      {clear && (
        <Modal
          title="Remove all cached PDFs?"
          description="Only New Web PDF blobs will be deleted. Paper metadata and reading progress remain. You will need to reattach PDFs to read them again."
          close={() => setClear(false)}
        >
          <div className="nw-row">
            <Button onClick={() => setClear(false)}>Cancel</Button>
            <Button
              kind="danger"
              onClick={() =>
                void db.assets
                  .clear()
                  .then(() => {
                    setClear(false);
                    refresh();
                    notify("PDF cache cleared. Metadata preserved.");
                  })
                  .catch(fail)
              }
            >
              Remove cached PDFs
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function SettingsSection({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Panel className="nw-settings-section">
      <header>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </header>
      <div>{children}</div>
    </Panel>
  );
}
