import { memo, useEffect, useMemo, useRef, useState } from "react";
import { PDFViewer } from "@embedpdf/viewer-react";
import type {
  Viewer,
  EmbedPdfViewerElement,
  ViewerConfig,
} from "@embedpdf/viewer-react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize,
  PanelLeft,
  PanelRight,
  Focus,
  Image,
  Download,
} from "lucide-react";
import {
  engine,
  readerLayout,
  pageRasters,
  sameView,
  readerPlugins,
  pdfFeatures,
} from "../../../src/components/pdfViewerConfig";
import { db, updateWorkspace, assetBlob } from "./storage";
import { stamp } from "./domain";
import type { LocalPaper, Workspace } from "./domain";
import { Button, Empty, Modal } from "./ui";
import { download } from "./backup";
import { unconfiguredAssistant } from "./ai";
const newReaderPlugins: ViewerConfig["plugins"] = {
  ...readerPlugins,
  stage: { ...readerPlugins?.stage, scrollBehavior: "instant" },
};
const readingViews = new Map<
  string,
  ReturnType<
    import("../../../src/components/pdfViewerConfig").Stage["getViewState"]
  >
>();
type Props = {
  workspace: Workspace;
  paper: LocalPaper | undefined;
  theme: "dark" | "light";
  read: (id: string) => void;
  attach: (p: LocalPaper) => void;
  fail: (e: unknown) => void;
};
export default function Reader({
  workspace: w,
  paper,
  theme,
  read,
  attach,
  fail,
}: Props) {
  const [focus, setFocus] = useState(false),
    [nav, setNav] = useState(true),
    [tab, setTab] = useState("details"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(paper?.progress.page ?? 1),
    [image, setImage] = useState(""),
    [viewer, setViewer] = useState<Viewer | null>(null),
    [aiAction, setAiAction] = useState("Explain this paper"),
    [question, setQuestion] = useState("");
  const outer = useRef<HTMLDivElement>(null);
  const filtered = w.papers
    .filter(
      (p) =>
        !query ||
        `${p.title} ${p.authors.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => (b.last_read_at ?? "").localeCompare(a.last_read_at ?? ""));
  const index = w.papers.findIndex((p) => p.id === paper?.id);
  useEffect(() => {
    setViewer(null);
    setPage(paper?.progress.page ?? 1);
  }, [paper?.id]);
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );
  return (
    <div className={"nw-reader " + (focus ? "focused" : "")} ref={outer}>
      <header className="nw-reader-bar">
        <Button
          aria-label="Toggle paper navigation"
          aria-pressed={nav}
          onClick={() => setNav(!nav)}
        >
          <PanelLeft size={17} />
        </Button>
        <div className="nw-reader-title">
          <strong>{paper?.title ?? "Reader"}</strong>
          <small>
            {paper?.authors.slice(0, 3).join(", ") ||
              "Your immersive reading space"}
          </small>
        </div>
        <Button
          aria-label="Previous paper"
          disabled={index <= 0}
          onClick={() => read(w.papers[index - 1].id)}
        >
          <ChevronLeft size={17} />
        </Button>
        <Button
          aria-label="Next paper"
          disabled={index < 0 || index >= w.papers.length - 1}
          onClick={() => read(w.papers[index + 1].id)}
        >
          <ChevronRight size={17} />
        </Button>
        <Button
          aria-label="Focus reading"
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
        >
          <Focus size={17} />
        </Button>
        <Button
          aria-label="Toggle reading companion"
          aria-pressed={w.preferences.aiPanel}
          onClick={() =>
            void updateWorkspace((x) => {
              x.preferences.aiPanel = !x.preferences.aiPanel;
            }).catch(fail)
          }
        >
          <PanelRight size={17} />
        </Button>
      </header>
      <div className="nw-reader-columns">
        {nav && (
          <aside className="nw-paper-nav">
            <div className="nw-section-label">
              Papers <span>{w.papers.length}</span>
            </div>
            <input
              aria-label="Find reading paper"
              placeholder="Find a paper…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {w.collections.map((c) => (
              <details key={c.id} open>
                <summary>
                  {c.name}
                  <small>
                    {
                      filtered.filter((p) => p.category_ids.includes(c.id))
                        .length
                    }
                  </small>
                </summary>
                {filtered
                  .filter((p) => p.category_ids.includes(c.id))
                  .map((p) => (
                    <button
                      className={
                        "nw-paper-link " +
                        (p.id === paper?.id ? "selected" : "")
                      }
                      key={p.id}
                      onClick={() => read(p.id)}
                    >
                      <FileText size={15} />
                      <span>
                        {p.short_title || p.title}
                        <small>
                          {p.progress.pages
                            ? `${Math.round((p.progress.page / p.progress.pages) * 100)}% · `
                            : ""}
                          {p.status}
                        </small>
                      </span>
                    </button>
                  ))}
              </details>
            ))}
            {filtered
              .filter((p) => !p.category_ids.length)
              .map((p) => (
                <button
                  key={p.id}
                  className={
                    "nw-paper-link " + (p.id === paper?.id ? "selected" : "")
                  }
                  onClick={() => read(p.id)}
                >
                  {p.title}
                </button>
              ))}
          </aside>
        )}
        <section
          className="nw-reading-stage"
          aria-label="PDF reading workspace"
        >
          {!paper ? (
            <Empty icon={<FileText />} title="Make room for a paper">
              Choose a paper from your library. Your reading position stays
              here.
            </Empty>
          ) : !paper.attachment ? (
            <Empty icon={<FileText />} title="Attach the original PDF">
              Paper metadata is saved. Attach a local PDF to start reading
              privately.
              <Button kind="primary" onClick={() => attach(paper)}>
                Attach PDF
              </Button>
            </Empty>
          ) : (
            <StablePDFDocument
              key={paper.id + paper.attachment.hash}
              paper={paper}
              theme={theme}
              ready={setViewer}
              pageChanged={setPage}
              fail={fail}
            />
          )}
          {paper && (
            <div className="nw-reader-actions">
              <Button aria-label="Reattach PDF" onClick={() => attach(paper)}>
                Attach PDF
              </Button>
              <Button
                disabled={!viewer}
                onClick={() =>
                  void (async () => {
                    const rendered = await viewer!
                      .get("render")
                      .renderPage(page - 1, { scale: 1.5 });
                    setImage(URL.createObjectURL(await rendered.blob()));
                  })().catch(fail)
                }
              >
                <Image size={14} />
                Page preview
              </Button>
              <Button
                disabled={!paper.attachment}
                aria-label="Download original PDF"
                onClick={() =>
                  void db.assets
                    .get(paper.attachment!.hash)
                    .then((a) => {
                      if (a) download(assetBlob(a), a.name);
                    })
                    .catch(fail)
                }
              >
                <Download size={15} />
              </Button>
              <Button
                aria-label="Fullscreen reader"
                onClick={() => {
                  const task = document.fullscreenElement
                    ? document.exitFullscreen?.()
                    : outer.current?.requestFullscreen?.();
                  if (task) void task.catch(fail);
                  else
                    fail(Error("Fullscreen is unavailable in this browser."));
                }}
              >
                <Maximize size={15} />
              </Button>
            </div>
          )}
        </section>
        {w.preferences.aiPanel && !focus && (
          <aside className="nw-companion">
            <div className="nw-segment">
              {["details", "assistant"].map((t) => (
                <Button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                >
                  {t}
                </Button>
              ))}
            </div>
            {tab === "assistant" ? (
              <>
                <span className="nw-eyebrow">Research companion</span>
                <h3>A second perspective.</h3>
                <p className="nw-muted">
                  No AI provider configured. Your paper stays on this device.
                </p>
                <label>
                  Research action
                  <select
                    value={aiAction}
                    onChange={(e) => setAiAction(e.target.value)}
                  >
                    {[
                      "Explain this paper",
                      "Summarize section",
                      "Explain equation",
                      "Analyze figure",
                      "Compare papers",
                      "Ask a question",
                    ].map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Question
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="What would you like to understand?"
                  />
                </label>
                <Button
                  disabled={!unconfiguredAssistant.configured}
                  kind="primary"
                >
                  Ask assistant
                </Button>
                <small>
                  Connect a server-side provider through the documented adapter
                  before using these actions.
                </small>
              </>
            ) : tab === "details" ? (
              <>
                <h3>{paper?.title ?? "No paper selected"}</h3>
                <p>{paper?.authors.join(", ")}</p>
                <p>
                  {paper?.year} · {paper?.venue}
                </p>
                <p>{paper?.abstract || "No abstract saved."}</p>
              </>
            ) : null}
          </aside>
        )}
      </div>
      {image && (
        <Modal
          title={`Page ${page} preview`}
          description="Full-resolution preview of the current PDF page."
          close={() => setImage("")}
          wide
        >
          <img
            className="nw-page-preview"
            src={image}
            alt={`PDF page ${page}`}
          />
        </Modal>
      )}
    </div>
  );
}
function PDFDocument({
  paper,
  theme,
  ready,
  pageChanged,
  fail,
}: {
  paper: LocalPaper;
  theme: "dark" | "light";
  ready: (v: Viewer) => void;
  pageChanged: (p: number) => void;
  fail: (e: unknown) => void;
}) {
  const [file, setFile] = useState<File | null>(null),
    [error, setError] = useState(""),
    [viewer, setViewer] = useState<Viewer | null>(null),
    [loading, setLoading] = useState(true);
  const element = useRef<EmbedPdfViewerElement | null>(null);
  const initial = useRef(paper);
  const viewerTheme = useMemo(
    () => ({
      preference: theme,
      accent: theme === "dark" ? "#83cfc0" : "#28695f",
      tokens: {
        background: "transparent",
        canvas: "transparent",
        font: "inherit",
        radius: "6px",
      },
    }),
    [theme],
  );
  useEffect(() => {
    let cancel = false;
    void db.assets
      .get(initial.current.attachment!.hash)
      .then((a) => {
        if (cancel) return;
        if (!a)
          throw Error(
            "PDF is not on this device. Reattach the original file from Library.",
          );
        setFile(new File([a.blob], a.name, { type: "application/pdf" }));
      })
      .catch((e) => setError(String(e)));
    return () => {
      cancel = true;
    };
  }, []);
  useEffect(() => {
    if (!viewer) return;
    let cancelled = false,
      active = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let latest = initial.current.progress;
    const stops: (() => void)[] = [];
    const persist = () =>
      void updateWorkspace((w) => {
        const p = w.papers.find((p) => p.id === initial.current.id);
        if (p) {
          p.progress = latest;
          p.last_read_at = stamp();
          if (p.status === "unread") p.status = "reading";
        }
      }).catch(fail);
    const store = () => {
      const s = viewer.get("stage"),
        mode = s.getZoomMode();
      latest = {
        page: s.getCurrentPageIndex() + 1,
        pages: s.getPageCount(),
        zoom:
          mode === "fit-width"
            ? "page-width"
            : mode === "fit-page"
              ? "page-fit"
              : s.getZoomLevel(),
      };
      readingViews.set(initial.current.id, s.getViewState());
      pageChanged(latest.page);
      clearTimeout(timer);
      timer = setTimeout(persist, 180);
    };
    const opened = () => {
      const s = viewer.tryGet("stage");
      if (cancelled || active || !s?.getPageCount()) return;
      active = true;
      const p = initial.current.progress,
        saved = readingViews.get(initial.current.id);
      const restore = () => {
        if (saved) {
          if (!sameView(s.getViewState(), saved)) s.applyViewState(saved);
        } else {
          if (p.zoom === "page-fit") s.fitPage();
          else if (p.zoom === "page-width") s.fitWidth();
          else s.zoomTo(p.zoom);
          s.goToPage(Math.min(p.page, s.getPageCount()) - 1, {
            behavior: "instant",
          });
        }
      };
      const start = performance.now();
      const settle = () => {
        if (cancelled) return;
        restore();
        if (performance.now() - start < 320) {
          frame = requestAnimationFrame(settle);
          return;
        }
        stops.push(
          s.onPageChanged(store),
          s.onZoomChanged(store),
          s.onCameraChanged(() =>
            readingViews.set(initial.current.id, s.getViewState()),
          ),
        );
        setLoading(false);
        store();
        ready(viewer);
      };
      frame = requestAnimationFrame(settle);
    };
    stops.push(
      viewer.documents.onOpened(opened),
      viewer.documents.onOpenFailed((e) => {
        setError(e.error.message);
        setLoading(false);
      }),
    );
    opened();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stops.forEach((s) => s());
      clearTimeout(timer);
      if (active) persist();
    };
  }, [viewer]);
  return (
    <div className="nw-pdf-document" aria-label="PDF document">
      {file && (
        <PDFViewer
          readOnly
          src={file}
          elementRef={element}
          style={{ height: "100%", width: "100%", display: "block" }}
          engine={engine}
          layout={readerLayout}
          plugins={newReaderPlugins}
          features={pdfFeatures}
          warnBeforeLeaving={false}
          theme={viewerTheme}
          onReady={(v) => {
            const style = document.createElement("style");
            style.textContent = `${pageRasters}{filter:var(--nw-pdf-filter,none)}`;
            element.current?.shadowRoot?.append(style);
            setViewer(v);
          }}
        />
      )}
      {(loading || error) && (
        <div className="nw-pdf-loading" role="status">
          {error || "Opening PDF…"}
        </div>
      )}
    </div>
  );
}

const StablePDFDocument = memo(
  PDFDocument,
  (a, b) =>
    a.paper.id === b.paper.id &&
    a.paper.attachment?.hash === b.paper.attachment?.hash &&
    a.theme === b.theme,
);
