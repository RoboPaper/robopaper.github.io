/**
 * Compatibility boundary for the current private library schema, which still
 * requires a SHA-256 value for every stored PDF. Reader caches and revision
 * checks do not use this value. Remove this module when the private schema and
 * import workflow accept an opaque attachment revision instead.
 */
export async function legacyPdfSha256(data: Uint8Array): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data.slice().buffer));
  return Array.from(hash, value => value.toString(16).padStart(2, '0')).join('');
}
