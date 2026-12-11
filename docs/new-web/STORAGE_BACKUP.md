# New Web local storage and backups

PDF files are optional, up to 100 MiB, checked for a PDF header and addressed by SHA-256. Identical files are stored once even when referenced by multiple papers. Cache records use ArrayBuffer bytes, avoiding WebKit Blob/File persistence failures; previously stored Blob records remain readable. PDFium performs actual parsing when the file opens; a malformed or encrypted document may need replacement or its password. Metadata editing does not duplicate cached bytes. Normal backups never contain PDF bytes.

Startup requests persistent browser storage where available. Settings shows origin usage, quota, cached PDF count and whether persistence was granted. A browser may deny persistence or remove site data; private sessions are especially temporary. Local-only does not mean an automatic backup exists.

## Cleanup

**Clean unused PDFs** removes only asset hashes no longer referenced by current New Web metadata. **Clear PDF cache** requires an explicit confirmation and removes all New Web cached PDFs while preserving metadata and reading positions. Neither action clears original RoboPaper data. Reattach a PDF using Reader → Attach PDF or Library → Edit. Attachment hashes are included in backups so files can be identified on restore.

## JSON and encryption

JSON exports include a schema version, papers, collections, tags, reading progress/status, favorite researchers, preferences and recent activity. Export timestamps update `lastBackup` after a successful download initiation. Keep backups outside browser storage. The limit for backup import/export metadata is 25 MiB.

Encrypted exports contain a ZIP payload with `workspace.json`, encrypted with WebCrypto AES-256-GCM. The envelope is `RPNWENC1\n`, a fresh 16-byte salt, a 12-byte IV and authenticated ciphertext. PBKDF2-SHA-256 uses 310,000 iterations and requires a passphrase of at least 12 characters. The `.zip.enc` file is not a generic password-protected ZIP; restore it in New Web. There is no passphrase recovery.

## Restore

Choose a JSON or `.zip.enc` file, enter the passphrase if necessary, then validate. The decoder caps input/decompressed metadata, authenticates encrypted files, migrates known schemas, checks data shape and validates relational consistency. Only after preview and explicit **Replace workspace** does one IndexedDB write replace the current metadata. A failed validation or wrong passphrase leaves the current workspace unchanged. Existing PDF blobs remain. Missing files must be reattached from their original files.

Per the user's current scope, no notes, bookmarks, highlights or editable PDF annotations are recorded. Original RoboPaper's data format is separate; importing an original repository index as a New Web workspace is not supported. Curated public metadata can be saved into the local library without downloading its PDF.

## Privacy

The app fetches only its same-origin static public catalog. It does not use original-site GitHub credentials. Optional publisher/ORCID/OpenAlex links navigate to external sites in a separate tab. PDFs and personal metadata stay in the local database until the user exports a backup. Browser extensions and other scripts on the same origin remain subject to the browser's normal same-origin model; this app is not an encrypted vault while open.
