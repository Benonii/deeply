export async function loadPDFLibrary() {
  const library = await import('pdfjs-dist');
  library.GlobalWorkerOptions.workerPort ??= new Worker(new URL('./pdfWorker.ts', import.meta.url), {
    type: 'module'
  });
  return library;
}

export async function openPDFBytes(bytes: Uint8Array<ArrayBuffer>) {
  const { getDocument, version } = await loadPDFLibrary();
  const assetsURL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${version}`;
  return getDocument({
    data: bytes,
    cMapUrl: `${assetsURL}/cmaps/`,
    standardFontDataUrl: `${assetsURL}/standard_fonts/`,
    wasmUrl: `${assetsURL}/wasm/`,
    verbosity: 0
  }).promise;
}
