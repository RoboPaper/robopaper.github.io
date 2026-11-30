import { localEngine } from '@embedpdf/engine';
import wasmUrl from '@embedpdf/engine-runtime-wasm32/embedpdf.wasm?url';
import { MAX_PDF } from './model';

export const pdfEngineOptions = { wasmUrl };

export async function inspectPDF(file: File) {
  if (file.size === 0 || file.size > MAX_PDF) throw new Error('Choose a PDF up to 25 MiB.');
  const data = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(data.subarray(0, 5)) !== '%PDF-') throw new Error('This file does not begin with a valid PDF signature.');
  const engine = localEngine({ ...pdfEngineOptions, encoderWorker: false });
  try {
    const document = await engine.open({ kind: 'bytes', bytes: data.slice() });
    try {
      const [pageList, metadata] = await Promise.all([document.pages.list(), document.metadata.get()]);
      if (!pageList.pages.length) throw new Error('The PDF contains no pages.');
      return {
        data,
        title: metadata.title?.trim() ?? '',
        authors: metadata.author?.trim() ?? '',
        abstract: metadata.subject?.trim() ?? '',
        year: Number(metadata.createdAt?.slice(0, 4)) || null,
      };
    } finally {
      await document.close().catch(() => undefined);
    }
  } catch {
    throw new Error('EmbedPDF could not open this PDF. Choose a valid, unlocked document.');
  } finally {
    await engine.destroy().catch(() => undefined);
  }
}
