import { PDFDocument } from 'pdf-lib';
import type {
  PdfSectionDefinition,
  PdfSplitterConfigJson,
  SplitPdfSlice,
} from '../types/pdfSplitter';
import {
  ARABELLA_PAGE_INDEX,
  ARABELLA_SECTIONS,
  BUNDLED_CATALOG_FILE_NAME,
  BUNDLED_CATALOG_PDF_URL,
  BUNDLED_CATALOG_TOTAL_PAGES,
} from '../data/arabellaCatalogData';

export {
  ARABELLA_PAGE_INDEX,
  ARABELLA_SECTIONS,
  BUNDLED_CATALOG_FILE_NAME,
  BUNDLED_CATALOG_PDF_URL,
  BUNDLED_CATALOG_TOTAL_PAGES,
};

export const DEMO_CATALOG_SECTIONS: PdfSectionDefinition[] = ARABELLA_SECTIONS;

export function sanitizePdfFileName(raw: string): string {
  return raw.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'section';
}

export function cleanSectionDisplayTitle(rawName: string): string {
  return rawName
    .replace(/_/g, ' ')
    .replace(/^\d{2,}\s*\(\d+-\d+\)\s*/, '')
    .trim();
}

/**
 * Generates 184 single-page section definitions covering every page 1..totalPages
 * so engineers can also browse/download individual pages of the catalog.
 */
export function buildPerPageSections(
  totalPages: number = BUNDLED_CATALOG_TOTAL_PAGES,
): PdfSectionDefinition[] {
  const out: PdfSectionDefinition[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    const meta = ARABELLA_PAGE_INDEX[p - 1];
    const pad = String(p).padStart(3, '0');
    const title = meta
      ? `Стр. ${p} — ${meta.heading}`
      : `Страница ${p}`;
    const slug = sanitizePdfFileName(title).replace(/\s+/g, '_').slice(0, 48);
    out.push({
      id: `page-${pad}`,
      name: `${pad}_(${pad}-${pad})_${slug}`,
      title,
      start: p,
      end: p,
      linkedSku: meta?.skus[0],
      categoryHint: meta?.sectionTitle,
      skusOnPages: meta?.skus ?? [],
    });
  }
  return out;
}

/**
 * Creates instant ready-to-browse SplitPdfSlice descriptors backed by a static PDF URL
 * (such as the bundled 184-page Arabella brochure). Individual chunks are rendered
 * lazily via pdfjs-dist and sliced into standalone PDF bytes on demand via pdf-lib.
 */
export function buildUrlBackedSlices(
  sections: PdfSectionDefinition[],
  sourceUrl: string,
  totalPages: number,
  offset = 0,
): SplitPdfSlice[] {
  return sections.map((sec) => {
    const pdfStart = sec.start + offset;
    const pdfEnd = sec.end + offset;
    const cleanName = sanitizePdfFileName(sec.name);
    const fileName = `${cleanName}.pdf`;

    if (pdfStart < 1 || pdfEnd > totalPages || pdfStart > pdfEnd) {
      return {
        id: sec.id,
        rawName: cleanName,
        fileName,
        title: sec.title || cleanSectionDisplayTitle(sec.name),
        bookStart: sec.start,
        bookEnd: sec.end,
        pdfStart,
        pdfEnd,
        pageCount: 0,
        linkedSku: sec.linkedSku,
        categoryHint: sec.categoryHint,
        skusOnPages: sec.skusOnPages,
        status: 'skipped',
        skipReason: `Диапазон PDF ${pdfStart}–${pdfEnd} выходит за пределы документа (1–${totalPages})`,
      };
    }

    return {
      id: sec.id,
      rawName: cleanName,
      fileName,
      title: sec.title || cleanSectionDisplayTitle(sec.name),
      bookStart: sec.start,
      bookEnd: sec.end,
      pdfStart,
      pdfEnd,
      pageCount: pdfEnd - pdfStart + 1,
      linkedSku: sec.linkedSku,
      categoryHint: sec.categoryHint,
      skusOnPages: sec.skusOnPages,
      status: 'ok',
      sourceUrl,
    };
  });
}

/**
 * Parses a pdf-book-splitter compatible JSON config into normalized sections.
 */
export function parseSplitterConfigJson(rawJson: string): {
  offset: number;
  sections: PdfSectionDefinition[];
  inputName?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Некорректный JSON: проверьте синтаксис скобок и кавычек.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON-конфиг должен быть объектом с массивом sections.');
  }

  const cfg = parsed as Partial<PdfSplitterConfigJson>;
  if (!Array.isArray(cfg.sections) || cfg.sections.length === 0) {
    throw new Error('Массив "sections" отсутствует или пуст.');
  }

  const offset =
    typeof cfg.offset === 'number' && Number.isFinite(cfg.offset)
      ? cfg.offset
      : 0;

  const sections: PdfSectionDefinition[] = cfg.sections.map((sec, idx) => {
    const start = Number(sec.start);
    const end = Number(sec.end);
    const rawName = String(sec.name ?? `Section_${idx + 1}`).trim();
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end < start
    ) {
      throw new Error(
        `Некорректный диапазон страниц в разделе "${rawName}" (start: ${sec.start}, end: ${sec.end}).`,
      );
    }
    return {
      id: `cfg-${idx + 1}-${start}-${end}`,
      name: rawName,
      title: cleanSectionDisplayTitle(rawName) || rawName,
      start,
      end,
      linkedSku: sec.sku ? String(sec.sku).trim() : undefined,
      categoryHint: sec.category ? String(sec.category).trim() : undefined,
    };
  });

  return {
    offset,
    sections,
    inputName: typeof cfg.input === 'string' ? cfg.input : undefined,
  };
}

/**
 * Exports current sections back to exact pdf-book-splitter JSON config format.
 */
export function exportSplitterConfigJson(
  fileName: string,
  offset: number,
  sections: PdfSectionDefinition[],
): string {
  const baseSlug =
    sanitizePdfFileName(fileName.replace(/\.pdf$/i, '')) || 'catalog';
  const payload: PdfSplitterConfigJson = {
    input: `./books/${baseSlug}.pdf`,
    output: `./output/${baseSlug}`,
    offset,
    sections: sections.map((sec) => ({
      name: sec.name,
      start: sec.start,
      end: sec.end,
      ...(sec.linkedSku ? { sku: sec.linkedSku } : {}),
      ...(sec.categoryHint ? { category: sec.categoryHint } : {}),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Extracts a single page range (1-based inclusive) into a standalone PDF Uint8Array.
 */
export async function extractPdfRangeBytes(
  pdfBytes: Uint8Array,
  pdfStart: number,
  pdfEnd: number,
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes);
  const totalPages = srcDoc.getPageCount();
  const safeStart = Math.max(1, Math.min(pdfStart, totalPages));
  const safeEnd = Math.max(safeStart, Math.min(pdfEnd, totalPages));

  const newDoc = await PDFDocument.create();
  const indices: number[] = [];
  for (let p = safeStart - 1; p < safeEnd; p += 1) {
    indices.push(p);
  }
  const copiedPages = await newDoc.copyPages(srcDoc, indices);
  copiedPages.forEach((page) => newDoc.addPage(page));
  return newDoc.save();
}

/**
 * Splits a PDF Uint8Array into separate PDF documents using pdf-lib.
 * Exact equivalent of the user's Node pdf-book-splitter script, running in-browser.
 */
export async function splitPdfIntoSlices(
  pdfBytes: Uint8Array,
  sections: PdfSectionDefinition[],
  offset = 0,
): Promise<{ totalPages: number; slices: SplitPdfSlice[] }> {
  const srcDoc = await PDFDocument.load(pdfBytes);
  const totalPages = srcDoc.getPageCount();
  const slices: SplitPdfSlice[] = [];

  for (const sec of sections) {
    const pdfStart = sec.start + offset;
    const pdfEnd = sec.end + offset;
    const cleanName = sanitizePdfFileName(sec.name);
    const fileName = `${cleanName}.pdf`;

    if (pdfStart < 1 || pdfEnd > totalPages || pdfStart > pdfEnd) {
      slices.push({
        id: sec.id,
        rawName: cleanName,
        fileName,
        title: sec.title || cleanSectionDisplayTitle(sec.name),
        bookStart: sec.start,
        bookEnd: sec.end,
        pdfStart,
        pdfEnd,
        pageCount: 0,
        linkedSku: sec.linkedSku,
        categoryHint: sec.categoryHint,
        skusOnPages: sec.skusOnPages,
        status: 'skipped',
        skipReason: `Диапазон PDF ${pdfStart}–${pdfEnd} выходит за пределы документа (1–${totalPages})`,
      });
      continue;
    }

    const newDoc = await PDFDocument.create();
    const indices: number[] = [];
    for (let p = pdfStart - 1; p < pdfEnd; p += 1) {
      indices.push(p);
    }
    const copiedPages = await newDoc.copyPages(srcDoc, indices);
    copiedPages.forEach((page) => newDoc.addPage(page));
    const sliceBytes = await newDoc.save();

    slices.push({
      id: sec.id,
      rawName: cleanName,
      fileName,
      title: sec.title || cleanSectionDisplayTitle(sec.name),
      bookStart: sec.start,
      bookEnd: sec.end,
      pdfStart,
      pdfEnd,
      pageCount: indices.length,
      linkedSku: sec.linkedSku,
      categoryHint: sec.categoryHint,
      skusOnPages: sec.skusOnPages,
      status: 'ok',
      pdfBytes: sliceBytes,
      sizeBytes: sliceBytes.byteLength,
    });
  }

  return { totalPages, slices };
}

export function filterPdfSlices(
  slices: SplitPdfSlice[],
  query: string,
): SplitPdfSlice[] {
  const q = query.trim().toLowerCase();
  if (!q) return slices;
  const numericPage = /^\d{1,3}$/.test(q) ? Number(q) : null;

  return slices.filter((slice) => {
    if (
      numericPage !== null &&
      numericPage >= slice.pdfStart &&
      numericPage <= slice.pdfEnd
    ) {
      return true;
    }
    const pageRange = `${slice.bookStart}-${slice.bookEnd}`;
    const pdfRange = `${slice.pdfStart}-${slice.pdfEnd}`;
    const skuHits = (slice.skusOnPages ?? []).some((s) =>
      s.toLowerCase().includes(q),
    );
    return (
      slice.title.toLowerCase().includes(q) ||
      slice.rawName.toLowerCase().includes(q) ||
      (slice.linkedSku ?? '').toLowerCase().includes(q) ||
      skuHits ||
      (slice.categoryHint ?? '').toLowerCase().includes(q) ||
      pageRange.includes(q) ||
      pdfRange.includes(q)
    );
  });
}

/**
 * Generates a standalone offline HTML catalog index compatible with the user's
 * pdf-book-splitter output/ folder structure.
 */
export function generateStandaloneCatalogHtml(
  docTitle: string,
  folderSlug: string,
  slices: SplitPdfSlice[],
): string {
  const safeSlug = sanitizePdfFileName(folderSlug);
  const okSlices = slices
    .filter((s) => s.status === 'ok')
    .map((s) => ({
      title: s.title,
      start: s.bookStart,
      end: s.bookEnd,
      sku: s.linkedSku ?? '',
      skus: (s.skusOnPages ?? []).join(' '),
      pdfPath: `output/${safeSlug}/${s.fileName}`,
    }));

  const safeJson = JSON.stringify(okSlices).replace(/</g, '\\u003c');
  const safeTitle = docTitle.replace(/[<>&"]/g, '');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — PDF-каталог по разделам</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
    header { background: #fff; border-bottom: 1px solid #e2e8f0; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; gap: 16px; position: sticky; top: 0; }
    input { width: 320px; max-width: 100%; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
    main { max-width: 960px; margin: 24px auto; padding: 0 16px; display: grid; gap: 10px; }
    .row { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .meta { font-size: 12px; color: #475569; font-family: monospace; }
    .actions { display: flex; gap: 8px; }
    button, a.btn { padding: 7px 12px; border-radius: 7px; font-size: 13px; text-decoration: none; cursor: pointer; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; }
    button.primary { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
    #modal { position: fixed; inset: 0; background: rgba(15,23,42,.75); display: none; flex-direction: column; padding: 16px; }
    #modal.open { display: flex; }
    #modal .bar { background: #0f172a; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; border-radius: 10px 10px 0 0; }
    #modal iframe { flex: 1; border: 0; background: #fff; border-radius: 0 0 10px 10px; }
  </style>
</head>
<body>
  <header>
    <strong>${safeTitle}</strong>
    <input id="q" type="text" placeholder="Поиск по разделу, артикулу или страницам..." />
  </header>
  <main id="list"></main>
  <div id="modal">
    <div class="bar">
      <span id="mTitle">PDF</span>
      <button onclick="closePdf()">Закрыть</button>
    </div>
    <iframe id="frame"></iframe>
  </div>
  <script>
    const ITEMS = ${safeJson};
    const list = document.getElementById('list');
    const q = document.getElementById('q');
    function render() {
      const v = q.value.trim().toLowerCase();
      const rows = ITEMS.filter(x => (x.title + ' ' + x.sku + ' ' + x.skus + ' ' + x.start + '-' + x.end).toLowerCase().includes(v));
      list.innerHTML = rows.map(x => '<div class="row"><div><div class="meta">стр. ' + x.start + (x.end !== x.start ? '–' + x.end : '') + (x.sku ? ' · ' + x.sku : '') + '</div><div><strong>' + x.title + '</strong></div></div><div class="actions"><button class="primary" onclick="openPdf(\\'' + x.pdfPath + '\\', \\'' + x.title.replace(/'/g, '') + '\\')">Открыть</button><a class="btn" href="' + x.pdfPath + '" download>Скачать</a></div></div>').join('');
    }
    function openPdf(url, title) {
      document.getElementById('mTitle').textContent = title;
      document.getElementById('frame').src = url;
      document.getElementById('modal').classList.add('open');
    }
    function closePdf() {
      document.getElementById('modal').classList.remove('open');
      document.getElementById('frame').src = '';
    }
    q.addEventListener('input', render);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closePdf(); });
    render();
  </script>
</body>
</html>`;
}
