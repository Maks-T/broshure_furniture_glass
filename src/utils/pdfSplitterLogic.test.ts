import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  ARABELLA_SECTIONS,
  BUNDLED_CATALOG_PDF_URL,
  BUNDLED_CATALOG_TOTAL_PAGES,
  buildPerPageSections,
  buildUrlBackedSlices,
  cleanSectionDisplayTitle,
  exportSplitterConfigJson,
  filterPdfSlices,
  parseSplitterConfigJson,
  splitPdfIntoSlices,
} from './pdfSplitterLogic';

test('ARABELLA_SECTIONS covers all 184 PDF pages continuously with zero gaps', () => {
  assert.equal(BUNDLED_CATALOG_TOTAL_PAGES, 184);
  assert.equal(ARABELLA_SECTIONS.length, 31);

  const coveredPages = new Set<number>();
  for (const sec of ARABELLA_SECTIONS) {
    assert.ok(sec.start >= 1 && sec.end <= 184 && sec.start <= sec.end);
    for (let p = sec.start; p <= sec.end; p += 1) {
      assert.ok(!coveredPages.has(p), `Page ${p} is duplicated across sections`);
      coveredPages.add(p);
    }
  }
  assert.equal(coveredPages.size, 184);
  for (let p = 1; p <= 184; p += 1) {
    assert.ok(coveredPages.has(p), `Page ${p} missing from ARABELLA_SECTIONS`);
  }
});

test('buildPerPageSections creates 184 individual pages and filterPdfSlices matches SKUs and page numbers', () => {
  const perPage = buildPerPageSections(184);
  assert.equal(perPage.length, 184);
  assert.equal(perPage[0].start, 1);
  assert.equal(perPage[183].end, 184);

  const slices = buildUrlBackedSlices(
    perPage,
    BUNDLED_CATALOG_PDF_URL,
    184,
    0,
  );
  assert.equal(slices.length, 184);
  assert.ok(slices.every((s) => s.status === 'ok' && s.sourceUrl === BUNDLED_CATALOG_PDF_URL));

  const p184ByNum = filterPdfSlices(slices, '184');
  assert.ok(p184ByNum.some((s) => s.pdfStart === 184 && s.pdfEnd === 184));

  const p184BySku = filterPdfSlices(slices, 'PZ 20.106.0500');
  assert.equal(p184BySku.length, 1);
  assert.equal(p184BySku[0].pdfStart, 184);
});

test('parseSplitterConfigJson parses pdf-book-splitter format accurately', () => {
  const raw = JSON.stringify({
    input: './books/arabella_catalog.pdf',
    output: './output/arabella_catalog',
    offset: 1,
    sections: [
      { name: '01_(02-03)_Петли_стена_стекло_90', start: 2, end: 3, sku: 'A-301' },
      { name: '02_(04-06)_Коннекторы_A-722', start: 4, end: 6 },
    ],
  });

  const parsed = parseSplitterConfigJson(raw);
  assert.equal(parsed.offset, 1);
  assert.equal(parsed.sections.length, 2);
  assert.equal(parsed.sections[0].linkedSku, 'A-301');
  assert.equal(
    cleanSectionDisplayTitle('01_(02-03)_Петли_стена_стекло_90'),
    'Петли стена стекло 90',
  );
});

test('splitPdfIntoSlices splits a multi-page PDF into valid individual PDF files and flags out-of-range', async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 6; i += 1) {
    doc.addPage([595, 842]);
  }
  const bytes = await doc.save();

  const { totalPages, slices } = await splitPdfIntoSlices(
    bytes,
    [
      { id: 'a', name: '01_(01-02)_Петли', title: 'Петли', start: 1, end: 2, linkedSku: 'A-301' },
      { id: 'b', name: '02_(03-05)_Коннекторы', title: 'Коннекторы', start: 3, end: 5 },
      { id: 'c', name: '03_(08-09)_Вне_диапазона', title: 'Вне диапазона', start: 8, end: 9 },
    ],
    0,
  );

  assert.equal(totalPages, 6);
  assert.equal(slices[0].status, 'ok');
  assert.equal(slices[0].pageCount, 2);
  assert.ok(slices[0].pdfBytes && slices[0].pdfBytes.byteLength > 100);

  const loadedSlice = await PDFDocument.load(slices[0].pdfBytes!);
  assert.equal(loadedSlice.getPageCount(), 2);

  assert.equal(slices[1].status, 'ok');
  assert.equal(slices[1].pageCount, 3);
  assert.equal(slices[2].status, 'skipped');

  const filtered = filterPdfSlices(slices, 'A-301');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'a');

  const exportedJson = exportSplitterConfigJson('arabella_catalog.pdf', 0, [
    { id: 'a', name: '01_(01-02)_Петли', title: 'Петли', start: 1, end: 2, linkedSku: 'A-301' },
  ]);
  assert.ok(exportedJson.includes('"sku": "A-301"'));
});
