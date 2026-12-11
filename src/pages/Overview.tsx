import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Folder,
  LibraryBig,
  Plus,
  Inbox,
  MessageSquare,
  GitFork,
  Mail,
  Newspaper,
} from "lucide-react";
import { useWorkspace } from "@/app/workspace";
import { Main } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/Controls";
import { withinCategory } from "@/components/Explorer";
import { recentPapers, sortCollections } from "@/services/libraryPresentation";
const links = [
  {
    name: "ChatGPT",
    description: "Think, write and explore",
    href: "https://chatgpt.com/",
    Icon: MessageSquare,
  },
  {
    name: "GitHub",
    description: "Code and research projects",
    href: "https://github.com/",
    Icon: GitFork,
  },
  {
    name: "北航邮箱",
    description: "Beihang University mail",
    href: "https://mail.buaa.edu.cn/",
    Icon: Mail,
  },
  {
    name: "AIHOT",
    description: "AI news and developments",
    href: "https://aihot.news/",
    Icon: Newspaper,
  },
];
const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Ready when you are";
export default function Overview() {
  const w = useWorkspace(),
    { papers, categories } = w.library,
    read = recentPapers(papers),
    last =
      papers.find((p) => p.id === w.lastPaper && p.status !== "completed") ??
      read.find((p) => p.status !== "completed"),
    collections = sortCollections(categories).slice(0, 6),
    unfiled = papers.filter((p) => !p.category_ids.length);
  const library = (scope: typeof w.scope = "all") => {
    w.setScope(scope);
    w.setTag("");
    location.hash = "/library";
  };
  return (
    <Main id="main" tabIndex={-1} className="research-overview">
      <header className="home-heading">
        <div>
          <p className="home-eyebrow">Your research, connected</p>
          <h1>
            A little clarity.
            <br />A new perspective.
          </h1>
          <p className="home-description">
            A quiet place to follow your curiosity, one paper at a time.
          </p>
        </div>
        <Button variant="ghost" onClick={() => w.add()}>
          <Plus />
          Add paper
        </Button>
      </header>
      <div className="home-reading-grid">
        <Card className="home-continue" data-reveal data-glass-tilt>
          <p className="home-eyebrow">
            <BookOpen />
            Continue reading
          </p>
          {last ? (
            <>
              <h2>{last.title}</h2>
              <p className="home-authors">
                {last.authors.slice(0, 3).join(", ")}
              </p>
              <div className="home-reading-line" />
              <div className="home-resume">
                <span>
                  Page {last.reading_progress.page} · {date(last.last_read_at)}
                </span>
                <Button onClick={() => w.open(last.id)}>
                  Resume reading
                  <ArrowRight />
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
              <p className="home-description">
                Bring a paper. Keep your reading and research together.
              </p>
              <Button className="w-fit" onClick={() => w.add()}>
                <Plus />
                Add your first paper
              </Button>
            </>
          )}
        </Card>
        <Card className="home-rhythm" data-reveal>
          <p className="home-eyebrow">Reading rhythm</p>
          <div className="home-total">
            <strong>{papers.length}</strong>
            <span>papers in your library</span>
          </div>
          <div className="home-metrics">
            <div className="home-metric">
              <strong>
                {papers.filter((p) => p.status === "completed").length}
              </strong>
              <span>Completed</span>
            </div>
            <button onClick={() => library("read")}>
              <strong>{read.length}</strong>
              <span>Papers opened</span>
            </button>
            <button onClick={() => library("inbox")}>
              <strong>{unfiled.length}</strong>
              <span>Unfiled</span>
            </button>
          </div>
          <div
            className="home-week"
            aria-label="Latest paper visits over seven days"
          >
            {Array.from({ length: 7 }, (_, i) => {
              const day = new Date();
              day.setDate(day.getDate() - 6 + i);
              const key = day.toLocaleDateString();
              const count = read.filter(
                (p) => new Date(p.last_read_at!).toLocaleDateString() === key,
              ).length;
              return (
                <div key={i} title={`${key}: ${count} latest paper visits`}>
                  <span style={{ height: Math.min(54, 4 + count * 10) }} />
                  <small>
                    {day.toLocaleDateString("en", { weekday: "narrow" })}
                  </small>
                </div>
              );
            })}
          </div>
          <small className="home-rhythm-note">
            Based on each paper’s most recent visit
          </small>
        </Card>
      </div>
      <section aria-label="Research collections">
        <div className="home-section-heading">
          <h2>Research collections</h2>
          <Button variant="ghost" size="sm" onClick={() => library()}>
            {categories.length > 6
              ? `View all ${categories.length}`
              : "View library"}
            <ArrowRight />
          </Button>
        </div>
        <div className="home-collections">
          {collections.map((c, i) => {
            const ids = withinCategory(categories, c.id),
              count = papers.filter((p) =>
                p.category_ids.some((id) => ids.has(id)),
              ).length;
            return (
              <button
                className="home-collection" data-reveal data-glass-tilt
                key={c.id}
                onClick={() => library(`category:${c.id}`)}
              >
                <Folder />
                <small>{String(i + 1).padStart(2, "0")}</small>
                <h3>{c.name}</h3>
                <span>
                  {count} {count === 1 ? "paper" : "papers"}
                  <ArrowUpRight />
                </span>
              </button>
            );
          })}
        </div>
        {!collections.length && (
          <Card className="home-empty">
            <Folder />
            <h3>A space for every research direction</h3>
            <p>Create collections to organize your library.</p>
            <Button
              variant="outline"
              disabled={!w.client}
              onClick={() => w.setDialog({ type: "category" })}
            >
              New collection
            </Button>
          </Card>
        )}
      </section>
      <div className="home-bottom-grid">
        <section>
          <div className="home-section-heading">
            <h2>Recently in your orbit</h2>
            <Button variant="ghost" size="sm" onClick={() => library("added")}>
              View library
              <ArrowRight />
            </Button>
          </div>
          <Card className="home-recent">
            {[...papers]
              .sort((a, b) =>
                (b.last_read_at ?? b.created_at).localeCompare(
                  a.last_read_at ?? a.created_at,
                ),
              )
              .slice(0, 5)
              .map((p) => (
                <button
                  key={p.id}
                  className="home-recent-paper"
                  onClick={() => w.open(p.id)}
                >
                  <FileText />
                  <span>
                    <strong>{p.title}</strong>
                    <small>
                      {p.authors.slice(0, 2).join(", ") || "Authors not set"} ·{" "}
                      {p.year ?? "Year not set"}
                    </small>
                  </span>
                  <StatusPill status={p.status} />
                  <ArrowUpRight />
                </button>
              ))}
            {!papers.length && (
              <div className="home-empty">
                <LibraryBig />
                <h3>Your library starts here</h3>
                <p>Import from arXiv or attach an original PDF.</p>
                <Button variant="outline" onClick={() => w.add()}>
                  Add paper
                </Button>
              </div>
            )}
          </Card>
        </section>
        <section>
          <div className="home-section-heading">
            <h2>Make room for new ideas</h2>
            <Inbox className="size-4 text-muted-foreground" />
          </div>
          <Card className="home-inbox" data-reveal>
            <span className="home-eyebrow">Inbox</span>
            <strong>{unfiled.length}</strong>
            <h3>
              {unfiled.length
                ? "papers waiting for a collection"
                : "Everything has its place"}
            </h3>
            <p>
              Unfiled papers stay in Inbox until you assign them to a
              collection. Recently added and Recently read work across every
              folder.
            </p>
            <Button variant="outline" onClick={() => library("inbox")}>
              Organize Inbox
              <ArrowRight />
            </Button>
          </Card>
        </section>
      </div>
      <section aria-label="常用链接">
        <div className="home-section-heading">
          <div>
            <p className="home-eyebrow">Your everyday research tools</p>
            <h2>常用链接</h2>
          </div>
        </div>
        <div className="home-links">
          {links.map(({ name, description, href, Icon }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="home-link" data-reveal data-glass-tilt
            >
              <Icon />
              <h3>{name}</h3>
              <p>{description}</p>
              <ArrowUpRight className="home-link-arrow" />
            </a>
          ))}
        </div>
      </section>
    </Main>
  );
}
