import { Search, Star, FileText, ArrowUpRight } from "lucide-react";
import type { Researcher, PublicData, Workspace, PublicPaper } from "./domain";
import { activity } from "./domain";
import { Button, Panel, Empty, External, date } from "./ui";
export default function Profile({
  researcher: a,
  data,
  w,
  change,
  open,
}: {
  researcher: Researcher | undefined;
  data: PublicData;
  w: Workspace;
  change: (fn: (w: Workspace) => void) => void;
  open: (p: PublicPaper) => void;
}) {
  if (!a)
    return (
      <Empty icon={<Search />} title="Researcher not found">
        Return to Overview to browse verified profiles.
      </Empty>
    );
  return (
    <div className="nw-page">
      <header className="nw-profile-heading">
        <span className="nw-avatar large">
          {a.name
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <span className="nw-eyebrow">Researcher spotlight</span>
          <h1>{a.name}</h1>
          <p>{a.institutions.join(" · ") || "Affiliations unavailable"}</p>
          <small>OpenAlex affiliations · verified {date(a.updatedAt)}</small>
        </div>
        <Button
          aria-pressed={w.favorites.includes(a.id)}
          onClick={() =>
            change((x) => {
              x.favorites = x.favorites.includes(a.id)
                ? x.favorites.filter((id) => id !== a.id)
                : [...x.favorites, a.id];
              activity(x, "favorite", null, "Updated favorite: " + a.name);
            })
          }
        >
          <Star size={16} />
          {w.favorites.includes(a.id) ? "Favorited" : "Favorite researcher"}
        </Button>
      </header>
      <div className="nw-profile-layout">
        <Panel>
          <h2>Research direction</h2>
          <div className="nw-row">
            {a.topics.map((t) => (
              <span key={t} className="nw-chip">
                {t}
              </span>
            ))}
          </div>
          <p>{a.selectionReason}</p>
          <h2>Representative publications</h2>
          {a.works
            .map((id) => data.papers.find((p) => p.id === id))
            .filter((p): p is PublicPaper => Boolean(p))
            .map((p) => (
              <button
                className="nw-recent-paper"
                key={p.id}
                onClick={() => open(p)}
              >
                <FileText size={21} />
                <span>
                  <strong>{p.title}</strong>
                  <small>
                    {p.year} · {p.venue || "Venue unavailable"}
                  </small>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
        </Panel>
        <Panel>
          <span className="nw-eyebrow">Source snapshot</span>
          <div className="nw-stat">
            <strong>{a.citations.toLocaleString()}</strong>
            <span>Total citations</span>
          </div>
          <div className="nw-stat">
            <strong>{a.worksCount.toLocaleString()}</strong>
            <span>Indexed works</span>
          </div>
          <p className="nw-muted">
            OpenAlex metrics are source snapshots, not quality scores or current
            live counts.
          </p>
          <External href={a.source}>OpenAlex author record</External>
          {a.orcid && <External href={a.orcid}>ORCID</External>}
          <small>Updated {date(a.updatedAt)}</small>
        </Panel>
      </div>
    </div>
  );
}
