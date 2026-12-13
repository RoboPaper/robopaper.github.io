import type { Category, Paper } from "./model";
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});
export const compareNames = (a: string, b: string) =>
  collator.compare(a.trim(), b.trim());
/** Natural display order only; persisted collection order and membership stay unchanged. */
export function sortCollections(categories: Category[]) {
  return categories.toSorted(
    (a, b) => compareNames(a.name, b.name) || a.id.localeCompare(b.id),
  );
}
export function recentPapers(papers: Paper[]) {
  return papers
    .filter((p) => p.last_read_at)
    .toSorted((a, b) => b.last_read_at!.localeCompare(a.last_read_at!));
}
