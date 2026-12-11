import type { ReactNode } from "react";
import { ArrowUpRight, BookOpen, ExternalLink } from "lucide-react";
import { useWorkspace } from "@/app/workspace";
import type { Paper } from "@/services/model";
import { StatusPill, TagPill } from "./Controls";
import { PaperRowActions } from "./PaperRowActions";
import { Button } from "./ui/button";

export function PaperResources({
  paper,
  read = true,
}: {
  paper: Paper;
  read?: boolean;
}) {
  const w = useWorkspace();
  const labels = {
    paper: "Paper",
    arxiv: "arXiv",
    project: "Project",
    code: "Code",
    doi: "DOI",
  };
  return (
    <div className="paper-resources">
      {read && (
        <Button variant="outline" size="sm" onClick={() => w.open(paper.id)}>
          <BookOpen />
          Read PDF
        </Button>
      )}
      {Object.entries(paper.links)
        .filter(([, url]) => url)
        .map(([key, url]) => (
          <a key={key} href={url} target="_blank" rel="noopener noreferrer">
            {labels[key as keyof typeof labels]}
            <ExternalLink />
          </a>
        ))}
    </div>
  );
}
/** A presentation of the existing Paper; every action uses the original workspace pipeline. */
export function PaperCard({
  paper,
  selection,
  onTag,
  compact = false,
}: {
  paper: Paper;
  selection?: ReactNode;
  onTag?: (id: string) => void;
  compact?: boolean;
}) {
  const w = useWorkspace();
  return (
    <article className="paper-card" data-paper-id={paper.id} data-compact={compact || undefined} data-reveal>
      <div className="paper-card-top">
        <p className="paper-publication">
          {[paper.venue, paper.year].filter(Boolean).join(" · ") ||
            "Publication details unavailable"}
        </p>
        <div className="paper-card-actions">
          {selection}
          <PaperRowActions paper={paper} />
        </div>
      </div>
      <h3>
        <button
          className="paper-title"
          type="button"
          title={paper.title}
          onClick={() => w.open(paper.id)}
          draggable={Boolean(w.client)}
          onDragStart={(e) =>
            e.dataTransfer.setData("application/x-robopaper", paper.id)
          }
        >
          {paper.short_title || paper.title}
        </button>
      </h3>
      <p className="paper-authors">
        {paper.authors.join(", ") || "Authors not set"}
      </p>
      {paper.abstract && <p className="paper-abstract">{paper.abstract}</p>}
      <div className="paper-card-meta">
        <StatusPill status={paper.status} />
        {paper.tag_ids.slice(0, 3).map((id) => {
          const tag = w.library.tags.find((t) => t.id === id);
          return (
            tag && <TagPill key={id} tag={tag} onClick={() => onTag?.(id)} />
          );
        })}
        {paper.tag_ids.length > 3 && (
          <small>+{paper.tag_ids.length - 3} tags</small>
        )}
      </div>
      <div className="paper-card-footer">
        <PaperResources paper={paper} />
        <button
          type="button"
          className="paper-open"
          aria-label={`Read ${paper.title}`}
          onClick={() => w.open(paper.id)}
        >
          <ArrowUpRight />
        </button>
      </div>
    </article>
  );
}
