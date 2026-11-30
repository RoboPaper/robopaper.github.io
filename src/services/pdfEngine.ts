import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { MAX_PDF } from './model';

GlobalWorkerOptions.workerSrc = worker;

export function loadPDF(data: Uint8Array) {
  return getDocument({
    data: data.slice(), cMapUrl: '/pdf/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdf/standard_fonts/',
    wasmUrl: '/pdf/wasm/', iccUrl: '/pdf/iccs/', enableXfa: false,
  });
}

export async function inspectPDF(file: File) {
  if (file.size === 0 || file.size > MAX_PDF) throw new Error('Choose a PDF up to 25 MiB.');
  const data = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(data.subarray(0, 5)) !== '%PDF-') throw new Error('This file does not begin with a valid PDF signature.');
  const task = loadPDF(data);
  task.onPassword = () => { void task.destroy().catch(() => undefined); };
  try {
    const document = await task.promise;
    if (!document.numPages) throw new Error('The PDF contains no pages.');
    await document.getPage(1);
    const { info, metadata } = await document.getMetadata();
    const fields = info as Record<string, unknown>;
    const read = (value: unknown) => typeof value === 'string' ? value.trim() : '';
    const title = read(metadata?.get('dc:title')) || read(fields.Title);
    const authors = read(metadata?.get('dc:creator')) || read(fields.Author);
    const abstract = read(metadata?.get('dc:description')) || read(fields.Subject);
    const year = Number(read(fields.CreationDate).match(/^D:(\d{4})/)?.[1]) || null;
    return { data, title, authors, abstract, year };
  } catch {
    throw new Error('PDF.js could not open this PDF. Choose a valid, unlocked document.');
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
