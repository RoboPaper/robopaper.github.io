# PDF storage and migration

PDFs are stored under the same hierarchy as the primary Collection tree:

```text
Collection Tree
      ↓
Paper Metadata (category_ids; first is primary)
      ↓
PDF Storage Path (pdfs/<root>/<child>/…/<title>.pdf)
      ↓
GitHub Repository
      ↓
PDF URL / Reader
```

## Path rules

- **Collection IDs are authoritative.** `Collection.parent_id` is followed from
  the primary collection to the root; names only provide readable segments.
- **The first collection is the primary.** This is the existing documented
  behavior (`docs/USER_GUIDE.md`); papers may be shown in several collections,
  but they have one physical PDF and therefore one storage collection.
- **Unassigned papers** use `pdfs/Uncategorized/`, matching the existing
  library convention and the previous unattached-paper path.
- **Names are Unicode NFKC slugs.** Spaces and filesystem/GitHub-reserved
  characters become `-`; `..`, path separators and control characters cannot
  enter a path segment. The POSIX `/` separator is always used.
- **Sibling folder collisions** (for example `A B` and `A-B`) receive a stable
  suffix derived from the collection ID, so different collections never share
  a directory. The unassigned folder name is reserved.
- **Paper filename collisions** receive a numeric suffix (`-2`, `-3`, …), never
  overwriting another paper.
- **Any depth** is supported by following the ID chain. Paths are rejected if
  they exceed the library's 500-character path limit.

## Operations

`normalizePdfPaths` runs in every library commit and is the single place that
moves PDFs. It covers uploads, edits, re-uploads, paper moves, collection
renames, parent changes, collection deletion and legacy/flat paths. GitHub
commits use one Git tree + commit and reuse the old blob SHA for moves, so the
PDF is not re-uploaded and file content cannot change. Collection deletion
removes collection assignments only; it never cascades into PDF deletion.
Deleting a paper optionally deletes its one recorded PDF.

The browser and the arXiv Actions importer both call the shared path resolver
(`src/services/pdfPaths.ts` and `scripts/pdf_paths.py`). The Python validator
rejects a stored path that does not match the full collection hierarchy, which
prevents a future flat path from being committed through the import workflow.

## Migration result

The dry run against `RoboPaper/paper-library@8930db1` found 26 PDFs and 26
matched papers. Three PDFs were in a child collection but stored under the
child's own name, without its parent:

| Old path | New path |
|---|---|
| `pdfs/Dexterous-Manipulation/DexJoCo-…pdf` | `pdfs/Benchmark/Dexterous-Manipulation/DexJoCo-…pdf` |
| `pdfs/Dexterous-Manipulation/DextraVerse-…pdf` | `pdfs/Benchmark/Dexterous-Manipulation/DextraVerse-…pdf` |
| `pdfs/Memory/RoboMME-…pdf` | `pdfs/Benchmark/Memory/RoboMME-…pdf` |

The migration reused each existing blob, preserved the original filename and
verified SHA-256 before and after through `scripts/migrate_pdf_paths.py`. The
private repository applied it in commit `50c15fb` after the migration tooling
commit `3fc042c`; the canonical-path validator followed in `2fa279e`. All 26
metadata records now resolve to their physical PDFs. The three moved blobs
retain SHA-256 `a4acfe1c…328e`, `5e8a749e…6dd0` and `03a94c32…4ff`; the
old-path → new-path records are stored in the private repository at
`data/pdf-path-migration.json`.

The earlier repository state was not completely flat: a previous migration had
already created one top-level folder per immediate collection. The remaining
defect was that only the leaf name was used, so three papers in nested
collections were outside their complete parent path. The new resolver and
validator remove that class of defect for future uploads and moves.
