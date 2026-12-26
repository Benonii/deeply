import type { PDFDocumentProxy } from 'pdfjs-dist';

const workersByDocument = new WeakMap<PDFDocumentProxy, Worker>();

const startWorker = () => new Worker(new URL('./pdfWorker.ts', import.meta.url), { type: 'module' });

export async function openPDFBytes(bytes: Uint8Array<ArrayBuffer>): Promise<PDFDocumentProxy> {
  const { getDocument, GlobalWorkerOptions, version } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const assetsURL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${version}`;
  const worker = startWorker();
  GlobalWorkerOptions.workerPort = worker;
  try {
    const document = await getDocument({
      data: bytes,
      cMapUrl: `${assetsURL}/cmaps/`,
      standardFontDataUrl: `${assetsURL}/standard_fonts/`,
      wasmUrl: `${assetsURL}/wasm/`,
      verbosity: 0
    }).promise;
    workersByDocument.set(document, worker);
    return document;
  } catch (error) {
    worker.terminate();
    throw error;
  }
}

export async function closePDF(document: PDFDocumentProxy): Promise<void> {
  await document.loadingTask.destroy();
  workersByDocument.get(document)?.terminate();
}
