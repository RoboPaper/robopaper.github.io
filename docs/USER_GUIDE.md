# RoboPaper user guide

## Connect your library

1. Open Settings and create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
2. Choose **RoboPaper** as the resource owner and select only **paper-library**. Give **Contents** and **Actions** Read and write access. **Metadata** is automatically Read. Complete any organization approval shown by GitHub.
3. Leave the Settings repository fields at `RoboPaper / paper-library / main`. Paste the token in Settings. **Test connection** checks read access and validates the indexes. **Connect** opens the library in this browser tab. Refreshing a tab clears its credential.
4. Use **Disconnect** to clear the in-memory library, credential and PDF cache. The disconnected workspace shows an original read-only sample library by default. Turn it off under Appearance.

## Add and organize papers

Choose **Add paper → Upload PDF**, select or drop a file up to 25 MiB, confirm the embedded metadata, and add a title if the PDF has none. Use **Preview** to inspect the local PDF and **Save paper** to commit it. One paper can belong to multiple categories. Fill **New root category** or **New tags** to create and assign them in the same commit.

Choose **Add paper → Import arXiv** and enter an abstract URL, PDF URL, identifier or versioned identifier. Select **Fetch metadata**, edit the resolved fields, then **Confirm import**. GitHub Actions downloads the confirmed version and commits the PDF and indexes. For a newer version of an existing paper, RoboPaper keeps its identifier, rating, reading status, notes, reading position and assigned categories/tags.

In Overview, combine filters or use the folder view. Select several rows to batch-add a category or tag and optionally set reading status. Open an item to read it. Edit metadata or replace its PDF via **Edit paper**. **Move paper** changes its categories. Drag a paper to a category to move it, or hold Shift to add that category alongside existing assignments. Choose **Delete paper** to confirm removal and optionally delete the PDF from the current branch.

Use the folder icon next to **Categories** to create a category. Use a category’s context menu to rename or edit it, remove it, or add a child. Press Enter to rename a focused category or drag folders to move or reorder them. Removing a category keeps its papers. Use **Manage tags** to create, rename, recolor, merge or remove tags across the library. In Reader, use the Tags plus button to find or create a tag and the adjacent remove button to detach one.

## Read and export

Use Cmd+K or Ctrl+K for global search. Search by title, author, tag, category, arXiv ID or DOI. The Reader toolbar provides navigation, outline, thumbnails, zoom, text search, rotation and original PDF download. Use **Auto**, **Original**, **Night** or **Sepia** for PDF page colors. Select and copy text with standard browser shortcuts. Drag a divider or use its arrow keys to resize the side panels. Double-click either divider to restore 18% / 60% / 22%. Use the maximize button to focus on the PDF and use the drawer buttons on a narrow screen. The Inspector provides a plain Markdown editor with an explicit Save button.

Reader syncs an idle position after 20 seconds. Use **Sync now** before closing the tab to save an unsynced position immediately. Use Settings to refresh changed indexes or export a JSON snapshot or BibTeX. See the deployment guide for backing up attachments and history.
