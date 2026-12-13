import { lazy, Suspense, useEffect, useState } from "react";
import {
  BookOpen,
  Library,
  LayoutDashboard,
  Network,
  Settings,
  Search,
  Plus,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Folder,
  ArrowUpRight,
  FileText,
  ShieldCheck,
  Command,
  Menu,
} from "lucide-react";
import { validatePublicData, stamp, uid, activity } from "./domain";
import type { Workspace, LocalPaper, PublicData, PublicPaper } from "./domain";
import { useWorkspace, updateWorkspace } from "./storage";
import { Button, Modal, Empty, External, LightSurface } from "./ui";
import { blankEditable } from "../../../src/services/model";
import { errorMessage as message } from "./utils";
import Overview from "./Overview";
import LibraryPage from "./LibraryPage";
import AddPaper from "./AddPaper";
import Profile from "./Profile";
import SettingsPage from "./SettingsPage";
const Graph = lazy(() => import("./Graph"));
const Reader = lazy(() => import("./Reader"));
const decodeRoute = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
};
const navigate = (route: string) => {
  location.hash = "/" + route;
};
const icons = {
  overview: LayoutDashboard,
  library: Library,
  reader: BookOpen,
  graph: Network,
  settings: Settings,
};
const emptyData: PublicData = {
  schemaVersion: 1,
  updatedAt: null,
  papers: [],
  researchers: [],
  paperEdges: [],
  authorEdges: [],
};

export default function App() {
  const { workspace: w, error } = useWorkspace();
  const [route, setRoute] = useState(location.hash.slice(2) || "overview"),
    [theme, setTheme] = useState<"dark" | "light" | "system">(() => {
      const saved = localStorage.getItem("rpn:theme");
      return saved === "light" || saved === "system" ? saved : "dark";
    }),
    [resolved, setResolved] = useState<"dark" | "light">("dark"),
    [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false),
    [data, setData] = useState<PublicData>(emptyData),
    [dataError, setDataError] = useState(""),
    [notice, setNotice] = useState(""),
    [add, setAdd] = useState<LocalPaper | true | null>(null),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState(""),
    [collection, setCollection] = useState(""),
    [catalog, setCatalog] = useState<PublicPaper | null>(null);
  const fail = (e: unknown) => setNotice(message(e));
  const change = (fn: (w: Workspace) => void) =>
    void updateWorkspace(fn).catch(fail);
  useEffect(() => {
    const onHash = () => {
      setRoute(location.hash.slice(2) || "overview");
      setMobile(false);
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme:dark)");
    const apply = () => {
      const actual =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.theme = actual;
      document.documentElement.style.colorScheme = actual;
      document.querySelector("meta[name='color-scheme']")?.setAttribute("content", actual);
      document.querySelector("meta[name='theme-color']")?.setAttribute("content", actual === "dark" ? "#0f1011" : "#f6f6f7");
      setResolved(actual);
    };
    localStorage.setItem("rpn:theme", theme);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    const ctrl = new AbortController();
    void Promise.all(
      ["papers", "researchers", "paper_graph", "author_graph"].map(
        async (name) => {
          const r = await fetch(
            import.meta.env.BASE_URL + "research-data/" + name + ".json",
            { signal: ctrl.signal },
          );
          if (!r.ok)
            throw Error(
              "Public catalog is unavailable. Your local library still works.",
            );
          return r.json();
        },
      ),
    )
      .then((parts) => {
        if (parts.some((p) => p.updatedAt !== parts[0].updatedAt))
          throw Error("The public catalog is updating. Reload in a moment.");
        setData(validatePublicData(Object.assign({}, ...parts)));
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          setDataError(
            "The verified public catalog could not load. Reload to retry. Your local library remains available.",
          );
      });
    return () => ctrl.abort();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const page = route.split("/")[0],
    paper = w?.papers.find((p) => p.id === route.split("/")[1]);
  const read = (id: string) => {
    navigate("reader/" + id);
    change((x) => {
      const p = x.papers.find((p) => p.id === id);
      if (p) {
        p.last_read_at = stamp();
        activity(x, "read", p, "Opened " + p.title);
      }
    });
  };
  if (error)
    return (
      <div className="nw-start">
        <ShieldCheck />
        <h1>Local workspace could not open</h1>
        <p>{error}</p>
        <p>
          Allow IndexedDB storage in this browser, then reload. Existing data
          has not been reset.
        </p>
        <Button onClick={() => location.reload()}>Reload</Button>
      </div>
    );
  if (!w)
    return (
      <div className="nw-start" role="status">
        <BookOpen />
        <p>Opening your research workspace…</p>
      </div>
    );
  const active = (name: string) => page === name;
  const results = w.papers.filter((p) =>
    `${p.title} ${p.authors.join(" ")} ${p.abstract}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  async function addPublic(p: PublicPaper) {
    const found = w!.papers.find((x) => x.publicId === p.id);
    if (found) {
      read(found.id);
      setCatalog(null);
      return;
    }
    const now = stamp();
    const item: LocalPaper = {
      ...blankEditable,
      title: p.title,
      authors: p.authors.map((a) => a.name),
      year: p.year,
      venue: p.venue,
      doi: p.doi,
      links: { ...blankEditable.links, paper: p.source, doi: p.doi ?? "" },
      id: uid(),
      created_at: now,
      updated_at: now,
      last_read_at: null,
      progress: { page: 1, pages: 0, zoom: "page-width" },
      attachment: null,
      publicId: p.id,
    };
    await updateWorkspace((x) => {
      x.papers.push(item);
      activity(x, "import", item, "Added " + item.title);
    });
    setCatalog(null);
    read(item.id);
  }
  return (
    <div
      className={
        "nw-app " +
        (collapsed ? "nav-collapsed " : "") +
        (mobile ? "nav-mobile-open" : "")
      }
    >
      <a
        className="nw-skip"
        href="#nw-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("nw-content")?.focus();
        }}
      >
        Skip to workspace
      </a>
      <LightSurface className="nw-sidebar">
        <header className="nw-brand">
          <div className="nw-brand-symbol">
            <BookOpen size={22} />
          </div>
          {!collapsed && (
            <div>
              <strong>
                RoboPaper<span>New Web</span>
              </strong>
              <small>Research, in perspective.</small>
            </div>
          )}
          <Button
            aria-label="Collapse sidebar"
            onClick={() => {
              setCollapsed(!collapsed);
              setMobile(false);
            }}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </Button>
        </header>
        <Button
          className="nw-global-search"
          aria-label="Search workspace"
          onClick={() => setSearch(true)}
        >
          <Search size={17} />
          {!collapsed && (
            <>
              Search workspace<kbd>⌘ K</kbd>
            </>
          )}
        </Button>
        <nav aria-label="Main navigation">
          {Object.entries(icons).map(([key, Icon]) => (
            <button
              key={key}
              className={"nw-nav-link " + (active(key) ? "selected" : "")}
              title={key}
              aria-label={key[0].toUpperCase() + key.slice(1)}
              aria-current={active(key) ? "page" : undefined}
              onClick={() =>
                navigate(
                  key === "reader" && w.papers.length
                    ? "reader/" +
                        w.papers.toSorted((a, b) =>
                          (b.last_read_at ?? "").localeCompare(
                            a.last_read_at ?? "",
                          ),
                        )[0].id
                    : key,
                )
              }
            >
              <Icon size={18} />
              {!collapsed && (
                <span>
                  {key === "graph"
                    ? "Knowledge Graph"
                    : key[0].toUpperCase() + key.slice(1)}
                </span>
              )}
            </button>
          ))}
        </nav>
        {!collapsed && (
          <div className="nw-collections">
            <div className="nw-section-label">
              Collections
              <Button
                aria-label="New collection"
                onClick={() => {
                  const name = prompt("Collection name");
                  if (name?.trim())
                    change((x) => {
                      x.collections.push({
                        id: uid(),
                        name: name.trim(),
                        parent_id: null,
                        order: x.collections.length,
                      });
                    });
                }}
              >
                <Plus size={14} />
              </Button>
            </div>
            {w.collections.map((c) => (
              <button
                key={c.id}
                className={
                  "nw-collection " +
                  (collection === c.id && page === "library" ? "selected" : "")
                }
                onClick={() => {
                  setCollection(c.id);
                  navigate("library");
                }}
              >
                <Folder size={15} />
                <span>{c.name}</span>
                <small>
                  {w.papers.filter((p) => p.category_ids.includes(c.id)).length}
                </small>
              </button>
            ))}
          </div>
        )}
        <footer>
          <Button
            kind="primary"
            aria-label="Add paper"
            onClick={() => setAdd(true)}
          >
            <Plus size={17} />
            {!collapsed && "Add paper"}
          </Button>
          <Button
            aria-label="Toggle color theme"
            onClick={() => setTheme(resolved === "dark" ? "light" : "dark")}
          >
            {resolved === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </Button>
          {!collapsed && (
            <div className="nw-local-status">
              <span />
              Local workspace<small>Private by default</small>
            </div>
          )}
        </footer>
      </LightSurface>
      <main
        tabIndex={-1}
        id="nw-content"
        className={"nw-main nw-surface " + (page === "reader" ? "reading" : "")}
      >
        <div className="nw-topbar">
          <Button
            aria-label="Open navigation"
            className="nw-mobile-toggle"
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={18} />
          </Button>
          <span>
            Workspace <ChevronRight size={13} />{" "}
            {page === "graph"
              ? "Knowledge Graph"
              : page === "researcher"
                ? "Researcher"
                : page[0]?.toUpperCase() + page.slice(1)}
          </span>
          <div>
            <span className="nw-experimental">New Web · Preview</span>
            <a href="/">
              Original RoboPaper
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
        {page === "overview" ? (
          <Overview
            w={w}
            data={data}
            dataError={dataError}
            read={read}
            add={() => setAdd(true)}
            library={() => {
              setCollection("");
              navigate("library");
            }}
            chooseCollection={(id) => {
              setCollection(id);
              navigate("library");
            }}
            profile={(id) => navigate("researcher/" + encodeURIComponent(id))}
          />
        ) : page === "library" ? (
          <LibraryPage
            w={w}
            data={data}
            profile={(id) => navigate("researcher/" + encodeURIComponent(id))}
            collection={collection}
            setCollection={setCollection}
            read={read}
            edit={setAdd}
            change={change}
            add={() => setAdd(true)}
          />
        ) : page === "reader" ? (
          <Suspense fallback={<div className="nw-start">Loading reader…</div>}>
            <Reader
              workspace={w}
              paper={paper}
              theme={resolved}
              read={read}
              attach={setAdd}
              fail={fail}
            />
          </Suspense>
        ) : page === "graph" ? (
          <Suspense fallback={<div className="nw-start">Loading graph…</div>}>
            <Graph
              data={data}
              workspace={w}
              profile={(id) => navigate("researcher/" + encodeURIComponent(id))}
              read={(id) =>
                setCatalog(data.papers.find((p) => p.id === id) ?? null)
              }
            />
          </Suspense>
        ) : page === "settings" ? (
          <SettingsPage
            w={w}
            theme={theme}
            setTheme={setTheme}
            fail={fail}
            notify={setNotice}
          />
        ) : page === "researcher" ? (
          <Profile
            researcher={data.researchers.find(
              (a) => a.id === decodeRoute(route.slice("researcher/".length)),
            )}
            data={data}
            w={w}
            change={change}
            open={setCatalog}
          />
        ) : (
          <Empty
            icon={<Search />}
            title="Page not found"
            action={
              <Button onClick={() => navigate("overview")}>
                Go to overview
              </Button>
            }
          >
            Choose a workspace page from the navigation.
          </Empty>
        )}
      </main>
      {notice && (
        <div className="nw-toast" role="status">
          <span>{notice}</span>
          <Button onClick={() => setNotice("")}>Dismiss</Button>
        </div>
      )}
      {add && (
        <AddPaper
          w={w}
          existing={add === true ? undefined : add}
          close={() => setAdd(null)}
          fail={fail}
          saved={(p) => {
            setAdd(null);
            setNotice("Paper saved on this device.");
            if (page === "reader") read(p.id);
          }}
        />
      )}
      {search && (
        <Modal
          title="Search workspace"
          description="Find local papers, verified researchers and workspace pages. Cmd/Ctrl K opens search."
          close={() => setSearch(false)}
        >
          <input
            autoFocus
            aria-label="Global search"
            placeholder="Title, author or idea…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="nw-search-results">
            {Object.keys(icons)
              .filter((p) => !query || p.includes(query.toLowerCase()))
              .map((p) => (
                <Button
                  key={p}
                  onClick={() => {
                    navigate(p);
                    setSearch(false);
                  }}
                >
                  <Command size={15} />
                  {p}
                </Button>
              ))}
            {results.map((p) => (
              <Button
                key={p.id}
                onClick={() => {
                  read(p.id);
                  setSearch(false);
                }}
              >
                <FileText size={16} />
                {p.title}
              </Button>
            ))}
            {data.researchers
              .filter(
                (a) =>
                  !query || a.name.toLowerCase().includes(query.toLowerCase()),
              )
              .map((a) => (
                <Button
                  key={a.id}
                  onClick={() => {
                    navigate("researcher/" + encodeURIComponent(a.id));
                    setSearch(false);
                  }}
                >
                  {a.name}
                  <small>Researcher</small>
                </Button>
              ))}
            {!results.length && query && (
              <p>No local papers match. Try an author name or add a paper.</p>
            )}
          </div>
        </Modal>
      )}
      {catalog && (
        <Modal
          title={catalog.title}
          description={`${catalog.year} · ${catalog.venue || "Publication"}`}
          close={() => setCatalog(null)}
        >
          <p>{catalog.authors.map((a) => a.name).join(", ")}</p>
          <p className="nw-muted">
            Verified public metadata. A PDF is attached locally after adding
            this paper.
          </p>
          <div className="nw-row">
            <External href={catalog.source}>Source</External>
            {catalog.pdfUrl && (
              <External href={catalog.pdfUrl}>Publisher PDF</External>
            )}
            <Button
              kind="primary"
              onClick={() => void addPublic(catalog).catch(fail)}
            >
              Add to my library
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
