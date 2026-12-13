import { Scholars } from "./Overview";
import { useMemo, useState } from "react";
import { Plus, Search, Library } from "lucide-react";
import type { Workspace, LocalPaper, PublicData } from "./domain";
import { stamp } from "./domain";
import { Button, Panel, Modal, Empty } from "./ui";
export default function LibraryPage({
  w,
  data,
  profile,
  collection,
  setCollection,
  read,
  edit,
  change,
  add,
}: {
  w: Workspace;
  data: PublicData;
  profile: (id: string) => void;
  collection: string;
  setCollection: (id: string) => void;
  read: (id: string) => void;
  edit: (p: LocalPaper) => void;
  change: (fn: (w: Workspace) => void) => void;
  add: () => void;
}) {
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [importance, setImportance] = useState(""),
    [tag, setTag] = useState(""),
    [sort, setSort] = useState("recent"),
    [selected, setSelected] = useState<string[]>([]),
    [remove, setRemove] = useState(false);
  const view = w.preferences.view;
  const papers = useMemo(
    () =>
      w.papers
        .filter(
          (p) =>
            (!collection || p.category_ids.includes(collection)) &&
            (!status || p.status === status) &&
            (!importance || p.importance >= Number(importance)) &&
            (!tag || p.tag_ids.includes(tag)) &&
            (!query ||
              `${p.title} ${p.authors.join(" ")} ${p.abstract}`
                .toLowerCase()
                .includes(query.toLowerCase())),
        )
        .sort((a, b) =>
          sort === "title"
            ? a.title.localeCompare(b.title)
            : sort === "year"
              ? (b.year ?? 0) - (a.year ?? 0)
              : b.updated_at.localeCompare(a.updated_at),
        ),
    [w, collection, status, importance, tag, query, sort],
  );
  return (
    <div className="nw-page">
      <header className="nw-page-heading">
        <div>
          <span className="nw-eyebrow">Collected knowledge</span>
          <h1>
            {w.collections.find((c) => c.id === collection)?.name ||
              "Your library"}
          </h1>
          <p>{w.papers.length} papers. A growing map of what matters to you.</p>
        </div>
        <Button kind="primary" onClick={add}>
          <Plus size={16} />
          Add paper
        </Button>
      </header>
      <div className="nw-toolbar nw-panel">
        <label className="nw-search-field">
          <Search size={16} />
          <input
            aria-label="Search library"
            placeholder="Search title, author, abstract…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Library collection"
          value={collection}
          onChange={(e) => setCollection(e.target.value)}
        >
          <option value="">All collections</option>
          {w.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Reading status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {["unread", "reading", "completed"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Minimum importance"
          value={importance}
          onChange={(e) => setImportance(e.target.value)}
        >
          <option value="">Any importance</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}+ stars
            </option>
          ))}
        </select>
        <select
          aria-label="Filter tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">All tags</option>
          {w.tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort papers"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="recent">Recently updated</option>
          <option value="title">Title</option>
          <option value="year">Year</option>
        </select>
        <div className="nw-segment">
          {(["table", "cards", "compact"] as const).map((v) => (
            <Button
              key={v}
              aria-pressed={view === v}
              onClick={() =>
                change((x) => {
                  x.preferences.view = v;
                })
              }
            >
              {v}
            </Button>
          ))}
        </div>
      </div>
      <details className="nw-library-scholars">
        <summary>
          Rising Scholars{" "}
          <small>Explore {data.researchers.length} verified profiles</small>
        </summary>
        <Scholars data={data} w={w} profile={profile} error="" />
      </details>
      {selected.length > 0 && (
        <div className="nw-batch nw-surface">
          <strong>{selected.length} selected</strong>
          <select
            aria-label="Set selected reading status"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              if (val)
                change((x) => {
                  x.papers.forEach((p) => {
                    if (selected.includes(p.id)) {
                      p.status = val as LocalPaper["status"];
                      p.updated_at = stamp();
                    }
                  });
                });
              e.target.value = "";
            }}
          >
            <option value="">Set status…</option>
            {["unread", "reading", "completed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Move selected to collection"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              if (val)
                change((x) => {
                  x.papers.forEach((p) => {
                    if (selected.includes(p.id)) p.category_ids = [val];
                  });
                });
              e.target.value = "";
            }}
          >
            <option value="">Move to collection…</option>
            {w.collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button kind="danger" onClick={() => setRemove(true)}>
            Delete selected
          </Button>
          <Button onClick={() => setSelected([])}>Clear selection</Button>
        </div>
      )}
      {!papers.length ? (
        <Panel>
          <Empty
            icon={<Library />}
            title={
              w.papers.length
                ? "No papers match these filters"
                : "A home for your reading"
            }
            action={<Button onClick={add}>Add a paper</Button>}
          >
            Keep original PDFs, collections and reading progress together on
            this device.
          </Empty>
        </Panel>
      ) : (
        <div className={"nw-paper-list " + view}>
          {view === "table" && (
            <div className="nw-table-head">
              <label>
                <input
                  aria-label="Select all visible papers"
                  type="checkbox"
                  checked={papers.every((p) => selected.includes(p.id))}
                  onChange={(e) =>
                    setSelected(e.target.checked ? papers.map((p) => p.id) : [])
                  }
                />
              </label>
              <span>Paper</span>
              <span>Collection</span>
              <span>Status</span>
              <span>Year</span>
              <span>Actions</span>
            </div>
          )}
          {papers.map((p) => (
            <article key={p.id} className="nw-paper-row nw-panel">
              <input
                aria-label={"Select " + p.title}
                type="checkbox"
                checked={selected.includes(p.id)}
                onChange={(e) =>
                  setSelected((s) =>
                    e.target.checked
                      ? [...s, p.id]
                      : s.filter((id) => id !== p.id),
                  )
                }
              />
              <button className="nw-paper-title" onClick={() => read(p.id)}>
                <strong>{p.title}</strong>
                <small>
                  {p.authors.slice(0, 3).join(", ") || "Authors not set"}
                </small>
                {view === "cards" && (
                  <p>
                    {p.abstract ||
                      "Add an abstract to keep the research question close."}
                  </p>
                )}
              </button>
              <div className="nw-paper-categories">
                {p.category_ids.map((id) => (
                  <span className="nw-chip" key={id}>
                    {w.collections.find((c) => c.id === id)?.name}
                  </span>
                ))}
              </div>
              <span className="nw-status">{p.status}</span>
              <small>{p.year ?? "—"}</small>
              <Button onClick={() => edit(p)}>Edit</Button>
            </article>
          ))}
        </div>
      )}
      {remove && (
        <Modal
          title="Delete selected papers?"
          description="Metadata and reading progress for these papers will be removed. Unused PDF blobs can be cleaned from Settings."
          close={() => setRemove(false)}
        >
          <div className="nw-row">
            <Button onClick={() => setRemove(false)}>Cancel</Button>
            <Button
              kind="danger"
              onClick={() => {
                change((x) => {
                  x.papers = x.papers.filter((p) => !selected.includes(p.id));
                });
                setRemove(false);
                setSelected([]);
              }}
            >
              Delete {selected.length} papers
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
