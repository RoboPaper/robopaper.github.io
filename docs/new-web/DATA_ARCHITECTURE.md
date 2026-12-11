# New Web data architecture

## Boundaries

`apps/new-web` owns a separate HTML entry, stylesheet, theme namespace and IndexedDB database. It imports only the original editable paper schema, blank metadata/arXiv parser, and PDF engine/layout configuration. It does not import the original GitHub connection, library provider, theme provider or private-repository services. Original frontend source and private backend files remain untouched.

| Layer | Location | Content | Published |
| --- | --- | --- | --- |
| Personal workspace | IndexedDB `robopaper-new-web`, `workspaces/local` | Metadata, collections, tags, progress, researcher favorites, preferences, activity | No |
| PDF cache | Same database, `assets`, key SHA-256 | One local original blob per content hash | No |
| UI preference | localStorage `rpn:theme` | dark / light / system | No |
| Public catalog | `research-data/*.json` → `/new-web/research-data/` | OpenAlex work/author records, source-backed edges, timestamps | Yes |
| Public sync secret | GitHub Actions `OPENALEX_API_KEY` | Optional OpenAlex quota key | No |

The original site shares the browser origin, so the browser's reported origin quota includes both apps, but New Web queries and clears only its own database. This separation is an application boundary, not a separate-origin security boundary.

## Personal model

Workspace schema v2 reuses `editableSchema` (title, authors, venue, year, abstract, arXiv/DOI, collections, tags, status and importance). New fields identify a local attachment, public catalog ID, timestamps and progress. Collection references and tag references must exist; IDs must be unique; collection hierarchies must be acyclic. Transactions read the latest workspace and validate before committing. Dexie live queries propagate updates across tabs.

Per the latest user instruction, notes, highlights, bookmarks and native PDF annotation bundles are not part of New Web. They are neither shown nor exported. Known schema v1 backups migrate into v2; unknown future versions are rejected. Database v1 and workspace schema v2 are separate version numbers.

## Public catalog and provenance

`schema.json` defines the merged catalog. Four independently served JSON documents share one `updatedAt`; the browser rejects mixed timestamps. Both Python validation and browser validation check publication IDs, authorship and graph relations.

- Paper edges exist only when the source work's `referenced_works` contains the target. `provenance` is the source OpenAlex work URL.
- Author edges exist only when both selected author IDs occur on the same indexed work. `works` lists evidence and `provenance` is one of those work URLs.
- All graph nodes are real indexed publications or curated authors. Position is a deterministic layout; visual proximity conveys no scientific relationship.
- Graph filters operate locally, capped at 120 nodes. Source snapshots are bounded to a representative paper plus up to three recent indexed works per author. An empty graph is valid. OpenAlex can index preprints, proceedings and software records; this is not a comprehensive publication list.
- Researcher metrics are source snapshots, not a live count, prediction or quality score. Affiliations may be historical. There are no synthetic portraits, invented metrics or inferred coauthor edges.

Initial candidates cover robot learning, VLA, bimanual and dexterous manipulation. Selection is editorial and grounded in representative works, not claims about researcher age or a ranking. Alexander Khazatsky is currently omitted because exact source attribution did not resolve unambiguously. A Cheng Chi candidate was removed after review found a likely merged profile spanning unrelated affiliations and topics; exact name and one authorship match alone are insufficient evidence of a clean author identity. Review curated identities and future diffs for similar upstream problems.

Sources: [OpenAlex works](https://help.openalex.org/data/works/), [OpenAlex authors](https://help.openalex.org/data/authors/), [OpenAlex authentication](https://help.openalex.org/api/authentication/). Snapshot records carry their individual source URLs and UTC acquisition time. OpenAlex data is [CC0](https://openalex.org/): attribution is retained for traceability.

## AI contract

`ResearchAssistantAdapter` accepts action, paper IDs, question and optional selected text, plus an AbortSignal. Results require answer and page-cited sources. The shipped adapter has `configured: false` and throws a clear configuration error. No browser API key field, model request, fake response or silent PDF upload exists. A future server-side adapter must add explicit provider configuration, consent and source validation before enabling its send action. The current static deployment has no AI backend.
