import { z } from "zod";
import { editableSchema } from "../../../src/services/model";
export const topics = [
  "VLA",
  "Memory",
  "Planning",
  "RL-DexManip",
  "Dexterous Manipulation",
  "Sim2Real",
  "Benchmark",
];
const iso = z.iso.datetime();
const id = z.string().min(1).max(160);
export const localPaperSchema = editableSchema.extend({
  id,
  created_at: iso,
  updated_at: iso,
  last_read_at: iso.nullable(),
  progress: z.object({
    page: z.number().int().min(1),
    zoom: z.union([
      z.number().min(0.1).max(10),
      z.enum(["page-width", "page-fit"]),
    ]),
    pages: z.number().int().min(0),
  }),
  attachment: z
    .object({
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      name: z.string(),
      size: z.number().int().min(1),
    })
    .nullable(),
  publicId: z.string().nullable(),
});
export type LocalPaper = z.infer<typeof localPaperSchema>;
export const collectionSchema = z.object({
  id,
  name: z.string().trim().min(1).max(120),
  parent_id: id.nullable(),
  order: z.number(),
});
export const workspaceSchema = z.object({
  schemaVersion: z.literal(2),
  papers: z.array(localPaperSchema),
  collections: z.array(collectionSchema),
  tags: z.array(
    z.object({
      id,
      name: z.string(),
      color: z.string().regex(/^#[a-f0-9]{6}$/i),
    }),
  ),
  favorites: z.array(id),
  activity: z.array(
    z.object({
      id,
      type: z.enum(["import", "read", "favorite", "complete"]),
      paperId: id.nullable(),
      title: z.string(),
      at: iso,
    }),
  ),
  preferences: z.object({
    aiPanel: z.boolean(),
    view: z.enum(["table", "cards", "compact"]),
    lastBackup: iso.nullable(),
  }),
});
export type Workspace = z.infer<typeof workspaceSchema>;
export const stamp = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export function emptyWorkspace(): Workspace {
  return {
    schemaVersion: 2,
    papers: [],
    collections: topics.map((name, order) => ({
      id: "collection-" + order,
      name,
      parent_id: null,
      order,
    })),
    tags: [],
    favorites: [],
    activity: [],
    preferences: { aiPanel: true, view: "table", lastBackup: null },
  };
}
export function validateWorkspace(value: unknown): Workspace {
  const w = workspaceSchema.parse(value);
  const unique = (a: string[]) => new Set(a).size === a.length;
  if (
    !unique(w.papers.map((p) => p.id)) ||
    !unique(w.collections.map((c) => c.id)) ||
    !unique(w.tags.map((t) => t.id))
  )
    throw Error("Duplicate workspace IDs.");
  const cats = new Map(w.collections.map((c) => [c.id, c])),
    tags = new Set(w.tags.map((t) => t.id));
  for (const c of w.collections) {
    let parent = c.parent_id;
    const seen = new Set([c.id]);
    while (parent) {
      if (seen.has(parent) || !cats.has(parent))
        throw Error("Invalid collection hierarchy.");
      seen.add(parent);
      parent = cats.get(parent)!.parent_id;
    }
  }
  for (const p of w.papers)
    if (
      p.category_ids.some((c) => !cats.has(c)) ||
      p.tag_ids.some((t) => !tags.has(t))
    )
      throw Error("A paper references an unknown collection or tag.");
  return w;
}
export function migrateWorkspace(value: unknown): Workspace {
  if (!value || typeof value !== "object")
    throw Error("Invalid workspace file.");
  const record = value as Record<string, unknown>;
  if (record.schemaVersion === 1)
    return validateWorkspace({
      ...record,
      schemaVersion: 2,
      activity: record.activity ?? [],
      preferences: record.preferences ?? emptyWorkspace().preferences,
    });
  if (record.schemaVersion !== 2)
    throw Error(
      "Unsupported schema version. This backup requires a compatible RoboPaper New Web release.",
    );
  return validateWorkspace(value);
}
export function activity(
  w: Workspace,
  type: Workspace["activity"][number]["type"],
  paper: LocalPaper | null,
  title: string,
) {
  w.activity.unshift({
    id: uid(),
    type,
    paperId: paper?.id ?? null,
    title,
    at: stamp(),
  });
  w.activity = w.activity.slice(0, 300);
}
export type PublicPaper = {
  id: string;
  title: string;
  authors: { id: string; name: string }[];
  year: number;
  venue: string;
  doi: string | null;
  topics: string[];
  references: string[];
  pdfUrl: string | null;
  source: string;
  updatedAt: string;
};
export type Researcher = {
  id: string;
  name: string;
  institutions: string[];
  topics: string[];
  orcid: string | null;
  avatar: string | null;
  works: string[];
  citations: number;
  worksCount: number;
  source: string;
  updatedAt: string;
  selectionReason: string;
};
export type PublicData = {
  schemaVersion: 1;
  updatedAt: string | null;
  papers: PublicPaper[];
  researchers: Researcher[];
  paperEdges: {
    source: string;
    target: string;
    type: "citation";
    provenance: string;
  }[];
  authorEdges: {
    source: string;
    target: string;
    works: string[];
    provenance: string;
  }[];
};
const url = z.url({ protocol: /^https$/ });
const publicPaper = z.object({
  id: z.string().regex(/^https:\/\/openalex.org\/W\d+$/),
  title: z.string().min(1),
  authors: z.array(
    z.object({
      id: z.string().regex(/^https:\/\/openalex.org\/A\d+$/),
      name: z.string(),
    }),
  ),
  year: z.number().int(),
  venue: z.string(),
  doi: url.nullable(),
  topics: z.array(z.string()),
  references: z.array(z.string()),
  pdfUrl: url.nullable(),
  source: url,
  updatedAt: iso,
});
const researcher = z.object({
  id: z.string().regex(/^https:\/\/openalex.org\/A\d+$/),
  name: z.string(),
  institutions: z.array(z.string()),
  topics: z.array(z.string()),
  orcid: url.nullable(),
  avatar: z
    .string()
    .regex(/^\/new-web\/research-data\/portraits\/[\w.-]+$/)
    .nullable(),
  works: z.array(z.string()),
  citations: z.number().int().min(0),
  worksCount: z.number().int().min(0),
  source: url,
  updatedAt: iso,
  selectionReason: z.string(),
});
export const publicDataSchema = z.object({
  schemaVersion: z.literal(1),
  updatedAt: iso.nullable(),
  papers: z.array(publicPaper),
  researchers: z.array(researcher),
  paperEdges: z.array(
    z.object({
      source: z.string(),
      target: z.string(),
      type: z.literal("citation"),
      provenance: url,
    }),
  ),
  authorEdges: z.array(
    z.object({
      source: z.string(),
      target: z.string(),
      works: z.array(z.string()).min(1),
      provenance: url,
    }),
  ),
});
export function validatePublicData(value: unknown): PublicData {
  const d = publicDataSchema.parse(value),
    papers = new Map(d.papers.map((p) => [p.id, p])),
    authors = new Map(d.researchers.map((a) => [a.id, a]));
  if (papers.size !== d.papers.length || authors.size !== d.researchers.length)
    throw Error("Duplicate public records.");
  for (const a of authors.values())
    for (const id of a.works)
      if (!papers.get(id)?.authors.some((x) => x.id === a.id))
        throw Error("Unverified researcher authorship.");
  for (const edge of d.paperEdges)
    if (
      !papers.has(edge.source) ||
      !papers.has(edge.target) ||
      !papers.get(edge.source)!.references.includes(edge.target) ||
      edge.provenance !== edge.source
    )
      throw Error("Unverified citation.");
  for (const edge of d.authorEdges) {
    if (
      !authors.has(edge.source) ||
      !authors.has(edge.target) ||
      edge.source === edge.target ||
      !edge.works.includes(edge.provenance)
    )
      throw Error("Unverified collaboration.");
    for (const id of edge.works) {
      const ids = papers.get(id)?.authors.map((a) => a.id) ?? [];
      if (!ids.includes(edge.source) || !ids.includes(edge.target))
        throw Error("Unverified collaboration.");
    }
  }
  return d;
}
