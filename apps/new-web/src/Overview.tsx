import { useState } from "react";
import {
  BookOpen,
  Library,
  Plus,
  ArrowRight,
  Folder,
  ArrowUpRight,
  FileText,
  ChevronRight,
  Clock,
  Search,
  Star,
} from "lucide-react";
import type { Workspace, PublicData } from "./domain";
import { Button, Panel, Empty, LightSurface, date } from "./ui";
export default function Overview({
  w,
  data,
  dataError,
  read,
  add,
  library,
  chooseCollection,
  profile,
}: {
  w: Workspace;
  data: PublicData;
  dataError: string;
  read: (id: string) => void;
  add: () => void;
  library: () => void;
  chooseCollection: (id: string) => void;
  profile: (id: string) => void;
}) {
  const recent = [...w.papers].sort((a, b) =>
      (b.last_read_at ?? b.updated_at).localeCompare(
        a.last_read_at ?? a.updated_at,
      ),
    ),
    current = recent.find((p) => p.last_read_at && p.status !== "completed");
  const completed = w.papers.filter((p) => p.status === "completed").length;
  return (
    <div className="nw-page nw-overview">
      <header className="nw-page-heading">
        <div>
          <span className="nw-eyebrow">Your research, connected</span>
          <h1>
            A little clarity.
            <br />A new perspective.
          </h1>
          <p>A quiet place to follow your curiosity, one paper at a time.</p>
        </div>
        <Button onClick={add}>
          <Plus size={16} />
          Add paper
        </Button>
      </header>
      <div className="nw-overview-grid">
        <LightSurface className="nw-continue">
          <span className="nw-eyebrow">
            <BookOpen size={14} />
            Continue reading
          </span>
          {current ? (
            <>
              <h2>{current.title}</h2>
              <p>{current.authors.slice(0, 3).join(", ")}</p>
              <div className="nw-progress">
                <span
                  style={{
                    width:
                      Math.min(
                        100,
                        current.progress.pages
                          ? (current.progress.page / current.progress.pages) *
                              100
                          : 0,
                      ) + "%",
                  }}
                />
              </div>
              <div className="nw-row">
                <small>
                  Page {current.progress.page}
                  {current.progress.pages
                    ? " of " + current.progress.pages
                    : ""}{" "}
                  · {date(current.last_read_at)}
                </small>
                <Button kind="primary" onClick={() => read(current.id)}>
                  Resume reading
                  <ArrowRight size={16} />
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2>
                Find your next
                <br />
                moment of insight.
              </h2>
              <p>
                Bring a paper. Keep your connections and reading progress
                together.
              </p>
              <Button kind="primary" onClick={add}>
                Add your first paper
                <ArrowRight size={16} />
              </Button>
            </>
          )}
        </LightSurface>
        <Panel className="nw-reading-rhythm">
          <span className="nw-eyebrow">Reading rhythm</span>
          <div className="nw-stat">
            <strong>{w.papers.length}</strong>
            <span>papers in your library</span>
          </div>
          <div className="nw-stat-grid">
            <div>
              <strong>{completed}</strong>
              <small>Completed</small>
            </div>
            <div>
              <strong>{w.papers.filter((p) => p.last_read_at).length}</strong>
              <small>Papers opened</small>
            </div>
            <div>
              <strong>
                {w.papers.filter((p) => p.status === "reading").length}
              </strong>
              <small>In progress</small>
            </div>
          </div>
          <div
            className="nw-rhythm-bars"
            aria-label="Reading activity over the last seven days"
          >
            {Array.from({ length: 7 }, (_, i) => {
              const day = new Date();
              day.setDate(day.getDate() - 6 + i);
              const count = w.activity.filter(
                (a) =>
                  a.type === "read" &&
                  a.at.slice(0, 10) === day.toISOString().slice(0, 10),
              ).length;
              return (
                <div
                  key={i}
                  title={`${day.toLocaleDateString()}: ${count} reading opens`}
                >
                  <span style={{ height: Math.min(70, 4 + count * 12) }} />
                  <small>
                    {day.toLocaleDateString("en", { weekday: "narrow" })}
                  </small>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <section>
        <div className="nw-section-heading">
          <h2>Research collections</h2>
          <small>{w.collections.length} spaces for your ideas</small>
        </div>
        <div className="nw-collection-grid">
          {w.collections.map((c, i) => (
            <button
              key={c.id}
              className="nw-collection-card nw-panel"
              onClick={() => chooseCollection(c.id)}
            >
              <Folder size={20} />
              <small>{String(i + 1).padStart(2, "0")}</small>
              <h3>{c.name}</h3>
              <span>
                {w.papers.filter((p) => p.category_ids.includes(c.id)).length}{" "}
                papers
                <ArrowUpRight size={16} />
              </span>
            </button>
          ))}
        </div>
      </section>
      <div className="nw-overview-bottom">
        <section>
          <div className="nw-section-heading">
            <h2>Recently in your orbit</h2>
            <Button onClick={library}>
              View library
              <ArrowRight size={15} />
            </Button>
          </div>
          <Panel>
            {recent.length ? (
              recent.slice(0, 5).map((p) => (
                <button
                  className="nw-recent-paper"
                  key={p.id}
                  onClick={() => read(p.id)}
                >
                  <div className="nw-paper-icon">
                    <FileText size={22} />
                  </div>
                  <span>
                    <strong>{p.title}</strong>
                    <small>
                      {p.authors.slice(0, 2).join(", ") || "Local paper"} ·{" "}
                      {p.year ?? "Year not set"}
                    </small>
                  </span>
                  <span className="nw-status">{p.status}</span>
                  <ChevronRight size={16} />
                </button>
              ))
            ) : (
              <Empty
                icon={<Library />}
                title="Your library starts here"
                action={<Button onClick={add}>Import a paper</Button>}
              >
                Local PDFs stay in your browser.
              </Empty>
            )}
          </Panel>
        </section>
        <section>
          <div className="nw-section-heading">
            <h2>Workspace activity</h2>
            <Clock size={16} />
          </div>
          <Panel className="nw-activity">
            {w.activity.length ? (
              w.activity.slice(0, 5).map((a) => (
                <div key={a.id}>
                  <span className="nw-activity-dot" />
                  <p>
                    {a.title}
                    <small>{date(a.at)}</small>
                  </p>
                </div>
              ))
            ) : (
              <p className="nw-muted">
                Reading sessions, reading progress and new papers will appear
                here.
              </p>
            )}
          </Panel>
        </section>
      </div>
      <Scholars data={data} w={w} profile={profile} error={dataError} />
    </div>
  );
}
export function Scholars({
  data,
  w,
  profile,
  error,
}: {
  data: PublicData;
  w: Workspace;
  profile: (id: string) => void;
  error: string;
}) {
  const [topic, setTopic] = useState(""),
    [query, setQuery] = useState(""),
    [favorites, setFavorites] = useState(false);
  const scholars = data.researchers.filter(
    (a) =>
      (!topic || a.topics.includes(topic)) &&
      (!query || a.name.toLowerCase().includes(query.toLowerCase())) &&
      (!favorites || w.favorites.includes(a.id)),
  );
  return (
    <section>
      <div className="nw-section-heading">
        <div>
          <span className="nw-eyebrow">People moving research forward</span>
          <h2>Rising Scholars</h2>
        </div>
        <small>Curated by representative work · {date(data.updatedAt)}</small>
      </div>
      <div className="nw-toolbar">
        <input
          aria-label="Find researcher"
          placeholder="Find a researcher…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Researcher topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="">All topics</option>
          {[...new Set(data.researchers.flatMap((a) => a.topics))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <Button
          aria-pressed={favorites}
          onClick={() => setFavorites(!favorites)}
        >
          <Star size={15} />
          Favorites
        </Button>
      </div>
      {error && <p role="status">{error}</p>}
      <div className="nw-scholar-grid">
        {scholars.map((a) => (
          <button
            className="nw-scholar nw-panel"
            key={a.id}
            onClick={() => profile(a.id)}
          >
            <span className="nw-avatar">
              {a.name
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("")}
            </span>
            <h3>{a.name}</h3>
            <p>
              {a.institutions.slice(0, 2).join(" · ") ||
                "Affiliation unavailable"}
            </p>
            <span className="nw-chip">{a.topics[0]}</span>
            <div className="nw-scholar-work">
              {data.papers.find((p) => p.id === a.works[0])?.title}
            </div>
            <small>
              {a.citations.toLocaleString()} citations · OpenAlex
              <ArrowUpRight size={14} />
            </small>
          </button>
        ))}
      </div>
      {!scholars.length && (
        <Panel>
          <Empty
            icon={<Search />}
            title={
              data.researchers.length
                ? "No researchers match"
                : "Verified profiles are not available yet"
            }
          >
            Profiles appear only after source and author identity validation. No
            metrics or portraits are fabricated.
          </Empty>
        </Panel>
      )}
      <p className="nw-footnote">
        Editorial selection based on published work, not age or a ranking.
        Metrics are an OpenAlex snapshot; affiliations may lag. Initials
        indicate that no licensed portrait is available.
      </p>
    </section>
  );
}
