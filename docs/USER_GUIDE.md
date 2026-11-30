# RoboPaper user guide

## Connect your library

1. Open Settings and create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
2. Choose **RoboPaper** as the resource owner and select only **paper-library**. Give **Contents** and **Actions** Read and write access. **Metadata** is automatically Read. Complete any organization approval shown by GitHub.
3. Leave the Settings repository fields at `RoboPaper / paper-library / main`. Paste the token in Settings. **Test connection** checks read access and validates the indexes. **Connect** opens the library in this browser tab. The token is kept in tab-scoped session storage, so refreshing the tab reconnects automatically. Enable **Remember this device** before connecting if the connection should survive closing the browser. Remembered tokens are stored in this browser and are readable by scripts on this site; use this only on a trusted device.
4. Use **Disconnect** to clear the in-memory library, credential and PDF cache, and to forget a remembered token. The disconnected workspace shows an original read-only sample library by default. Turn it off under Appearance.

## Add and organize papers

Choose **Add paper → Upload PDF**, select or drop a file up to 25 MiB, confirm the embedded metadata, and add a title if the PDF has none. Use **Preview** to inspect the local PDF and **Save paper** to commit it. One paper can belong to multiple categories. Fill **New root category** or **New tags** to create and assign them in the same commit. PDFs are committed as `pdfs/<primary category>/<paper title>.pdf`; duplicate names get a numeric suffix. Renaming a category or paper title, or changing its primary category, moves the PDF in the same commit.

Choose **Add paper → Import arXiv** and enter an abstract URL, PDF URL, identifier or versioned identifier. Select **Fetch metadata**, edit the resolved fields, then **Confirm import**. GitHub Actions downloads the confirmed version and commits the PDF and indexes. For a newer version of an existing paper, RoboPaper keeps its identifier, rating, reading status, notes, reading position and assigned categories/tags.

The left sidebar is shared by Overview and Reader. **Workspace** switches pages, **Library** selects the virtual views, **Categories** filters the hierarchy (expanded by default), **Tags** filters by tag, and **Papers** lists the matching papers. Click a category, tag or paper in any of those groups to filter or open it; the list is available on both pages. In Overview, combine filters or use the folder view. Select several rows to batch-add a category or tag and optionally set reading status. Edit metadata or replace its PDF via **Edit paper**. **Move paper** changes its categories. Drag a paper to a category to move it, or hold Shift to add that category alongside existing assignments. Choose **Delete paper** to confirm removal and optionally delete the PDF from the current branch.

Use the folder icon next to **Categories** to create a category. Use a category’s context menu to rename or edit it, remove it, or add a child. Press Enter to rename a focused category or drag folders to move or reorder them. Removing a category keeps its papers. Use **Manage tags** to create, rename, recolor, merge or remove tags across the library. In Reader, use the Tags plus button to find or create a tag and the adjacent remove button to detach one.

## Read and export

Use Cmd+K or Ctrl+K for global search. Search by title, author, tag, category, arXiv ID or DOI. The Reader toolbar provides navigation, outline, thumbnails, zoom, text search, rotation and original PDF download. Use **Auto**, **Original**, **Night** or **Sepia** for PDF page colors. Select and copy text with standard browser shortcuts. Drag the document/details divider or use its arrow keys to resize the Inspector. Double-click the divider to restore the default 78% / 22% split. Use the maximize button to focus on the PDF and the Inspector button to open details in a drawer on a narrow screen. The Inspector provides a plain Markdown editor with an explicit Save button.

A compact status indicator appears in the header only while a library operation is running, including category-folder renames and PDF moves. Reader syncs an idle position after 20 seconds. Use **Sync now** before closing the tab to save an unsynced position immediately. Use Settings to refresh changed indexes or export a JSON snapshot or BibTeX. See the deployment guide for backing up attachments and history.
