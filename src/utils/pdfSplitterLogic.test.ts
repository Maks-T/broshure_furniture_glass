import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  cleanSectionDisplayTitle,
  exportSplitterConfigJson,
  filterPdfSlices,
  parseSplitterConfigJson,
  splitPdfIntoSlices,
} from './pdfSplitterLogic';

test('parseSplitterConfigJson parses pdf-book-splitter format accurately', () => {
  const raw = JSON.stringify({
    input: './books/shower_catalog.pdf',
    output: './output/shower_catalog',
    offset: 1,
    sections: [
      { name: '01_(02-03)_Петли_стена_стекло_90', start: 2, end: 3, sku: 'SH-90W' },
      { name: '02_(04-06)_Коннекторы_CL-90W', start: 4, end: 6 },
    ],
  });

  const parsed = parseSplitterConfigJson(raw);
  assert.equal(parsed.offset, 1);
  assert.equal(parsed.sections.length, 2);
  assert.equal(parsed.sections[0].linkedSku, 'SH-90W');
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
      { id: 'a', name: '01_(01-02)_Петли', title: 'Петли', start: 1, end: 2, linkedSku: 'SH-90W' },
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

  const filtered = filterPdfSlices(slices, 'SH-90W');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'a');

  const exportedJson = exportSplitterConfigJson('shower_catalog.pdf', 0, [
    { id: 'a', name: '01_(01-02)_Петли', title: 'Петли', start: 1, end: 2, linkedSku: 'SH-90W' },
  ]);
  assert.ok(exportedJson.includes('"sku": "SH-90W"'));
});
