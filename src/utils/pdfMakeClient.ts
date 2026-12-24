import type { TDocumentDefinitions } from 'pdfmake/interfaces';

interface PdfMakeLike {
  vfs?: Record<string, string>;
  addVirtualFileSystem?: (vfs: Record<string, string>) => void;
  createPdf: (docDefinition: TDocumentDefinitions) => {
    download: (filename?: string) => void;
    getBuffer: () => Promise<Uint8Array>;
    getBlob?: () => Promise<Blob>;
  };
}

let cachedPdfMake: PdfMakeLike | null = null;

export async function loadPdfMake(): Promise<PdfMakeLike> {
  if (cachedPdfMake) return cachedPdfMake;

  const pdfMakeMod = (await import('pdfmake/build/pdfmake')) as unknown as {
    default?: PdfMakeLike;
  } & PdfMakeLike;
  const pdfFontsMod = (await import('pdfmake/build/vfs_fonts')) as unknown as {
    default?: Record<string, unknown>;
    pdfMake?: { vfs?: Record<string, string> };
    vfs?: Record<string, string>;
  } & Record<string, unknown>;

  const pdfMakeInstance: PdfMakeLike = pdfMakeMod.default ?? pdfMakeMod;

  const rawVfs =
    pdfFontsMod.pdfMake?.vfs ??
    pdfFontsMod.vfs ??
    (pdfFontsMod.default as { pdfMake?: { vfs?: Record<string, string> }; vfs?: Record<string, string> } | undefined)?.pdfMake?.vfs ??
    (pdfFontsMod.default as { vfs?: Record<string, string> } | undefined)?.vfs ??
    (pdfFontsMod.default as Record<string, string> | undefined) ??
    (pdfFontsMod as unknown as Record<string, string>);

  if (rawVfs && typeof rawVfs === 'object') {
    if (typeof pdfMakeInstance.addVirtualFileSystem === 'function') {
      pdfMakeInstance.addVirtualFileSystem(rawVfs);
    } else {
      pdfMakeInstance.vfs = rawVfs;
    }
  }

  cachedPdfMake = pdfMakeInstance;
  return pdfMakeInstance;
}

export async function createPdfBytes(
  docDefinition: TDocumentDefinitions,
): Promise<Uint8Array> {
  const pdfMake = await loadPdfMake();
  const pdfDoc = pdfMake.createPdf(docDefinition);

  // Support both pdfmake v0.3 Promise-based getBuffer() and v0.2 callback-based getBuffer(cb)
  return new Promise<Uint8Array>((resolve, reject) => {
    try {
      let settled = false;
      const done = (buf: Uint8Array | ArrayBuffer) => {
        if (settled) return;
        settled = true;
        resolve(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
      };
      const maybePromise = (
        pdfDoc.getBuffer as unknown as (
          cb?: (buffer: Uint8Array) => void,
        ) => Promise<Uint8Array> | void
      )(done);
      if (maybePromise && typeof (maybePromise as Promise<Uint8Array>).then === 'function') {
        (maybePromise as Promise<Uint8Array>).then(done).catch(reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
