import { useState } from "react";
import { Upload } from "lucide-react";
import type { Workspace, LocalPaper } from "./domain";
import { stamp, uid, activity } from "./domain";
import { Button, Modal } from "./ui";
import { saveAsset, updateWorkspace } from "./storage";
import { blankEditable, parseArxiv } from "../../../src/services/model";
import { errorMessage as message } from "./utils";
export default function AddPaper({
  w,
  existing,
  close,
  fail,
  saved,
}: {
  w: Workspace;
  existing?: LocalPaper;
  close: () => void;
  fail: (e: unknown) => void;
  saved: (p: LocalPaper) => void;
}) {
  const [title, setTitle] = useState(existing?.title ?? ""),
    [authors, setAuthors] = useState(existing?.authors.join(", ") ?? ""),
    [year, setYear] = useState(existing?.year?.toString() ?? ""),
    [venue, setVenue] = useState(existing?.venue ?? ""),
    [abstract, setAbstract] = useState(existing?.abstract ?? ""),
    [source, setSource] = useState(
      existing?.links.arxiv || existing?.links.doi || "",
    ),
    [categories, setCategories] = useState(existing?.category_ids ?? []),
    [tags, setTags] = useState(
      existing?.tag_ids
        .map((id) => w.tags.find((t) => t.id === id)?.name)
        .join(", ") ?? "",
    ),
    [status, setStatus] = useState<LocalPaper["status"]>(
      existing?.status ?? "unread",
    ),
    [importance, setImportance] = useState(existing?.importance ?? 0),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      let arxiv = existing?.arxiv_id ?? null,
        version = existing?.arxiv_version ?? null,
        doi = existing?.doi ?? null;
      const links = { ...(existing?.links ?? blankEditable.links) };
      if (source.trim()) {
        if (/arxiv|^\d{4}\./i.test(source)) {
          const a = parseArxiv(source);
          arxiv = a.id;
          version = a.version;
          links.arxiv =
            "https://arxiv.org/abs/" +
            a.id +
            (a.version ? "v" + a.version : "");
        } else {
          const url = new URL(source);
          if (url.protocol !== "https:")
            throw Error("Use an HTTPS arXiv or DOI link.");
          if (url.hostname === "doi.org") {
            doi = url.pathname.slice(1);
            links.doi = url.href;
          } else links.paper = url.href;
        }
      } else {
        arxiv = null;
        version = null;
        doi = null;
        links.arxiv = "";
        links.doi = "";
      }
      const attachment = file
        ? await saveAsset(file)
        : (existing?.attachment ?? null);
      const now = stamp();
      let result: LocalPaper | undefined;
      await updateWorkspace((x) => {
        const tagIds = tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name) => {
            let t = x.tags.find(
              (t) => t.name.toLowerCase() === name.toLowerCase(),
            );
            if (!t) {
              t = { id: uid(), name, color: "#83cfc0" };
              x.tags.push(t);
            }
            return t.id;
          });
        result = {
          ...blankEditable,
          ...existing,
          id: existing?.id ?? uid(),
          title: title.trim() || file?.name.replace(/\.pdf$/i, "") || "",
          authors: authors
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          year: year ? Number(year) : null,
          venue,
          abstract,
          arxiv_id: arxiv,
          arxiv_version: version,
          doi,
          links,
          category_ids: categories,
          tag_ids: [...new Set(tagIds)],
          importance,
          status,
          created_at: existing?.created_at ?? now,
          updated_at: now,
          last_read_at: existing?.last_read_at ?? null,
          progress: existing?.progress ?? {
            page: 1,
            pages: 0,
            zoom: "page-width",
          },
          attachment,
          publicId: existing?.publicId ?? null,
        };
        const index = x.papers.findIndex((p) => p.id === result!.id);
        if (index >= 0) x.papers[index] = result;
        else x.papers.unshift(result);
        activity(
          x,
          "import",
          result,
          existing ? "Updated " + result.title : "Added " + result.title,
        );
      });
      saved(result!);
    } catch (e) {
      setError(message(e));
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={existing ? "Edit paper" : "Add a paper"}
      description="Save metadata and an optional PDF locally. Public links open their original source; no private repository is accessed."
      close={() => {
        if (!busy) close();
      }}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="nw-form"
      >
        <label className="nw-full">
          arXiv / DOI / source URL
          <input
            placeholder="https://arxiv.org/abs/…"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <label className="nw-file nw-full">
          <Upload size={19} />
          <span>
            {file?.name ||
              existing?.attachment?.name ||
              "Attach a PDF (optional, up to 100 MiB)"}
          </span>
          <input
            aria-label="PDF file"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                if (!title) setTitle(f.name.replace(/\.pdf$/i, ""));
              }
            }}
          />
        </label>
        <label className="nw-full">
          Title
          <input
            required
            maxLength={1000}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="nw-full">
          Authors, separated by commas
          <input value={authors} onChange={(e) => setAuthors(e.target.value)} />
        </label>
        <label>
          Year
          <input
            type="number"
            min={1000}
            max={9999}
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </label>
        <label>
          Venue
          <input value={venue} onChange={(e) => setVenue(e.target.value)} />
        </label>
        <fieldset className="nw-full">
          <legend>Collections</legend>
          <div className="nw-check-grid">
            {w.collections.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  checked={categories.includes(c.id)}
                  onChange={(e) =>
                    setCategories((ids) =>
                      e.target.checked
                        ? [...ids, c.id]
                        : ids.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Reading status
          <select
            aria-label="Reading status"
            value={status}
            onChange={(e) => setStatus(e.target.value as LocalPaper["status"])}
          >
            {["unread", "reading", "completed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Importance
          <select
            aria-label="Importance"
            value={importance}
            onChange={(e) => setImportance(Number(e.target.value))}
          >
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option value={n} key={n}>
                {n} stars
              </option>
            ))}
          </select>
        </label>
        <label className="nw-full">
          Tags, separated by commas
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label className="nw-full">
          Abstract
          <textarea
            value={abstract}
            onChange={(e) => setAbstract(e.target.value)}
            maxLength={30000}
          />
        </label>
        {error && (
          <p role="alert" className="nw-error nw-full">
            {error}
          </p>
        )}
        <div className="nw-row nw-full">
          <small>PDFs are deduplicated by SHA-256.</small>
          <Button type="button" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button kind="primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save paper"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
