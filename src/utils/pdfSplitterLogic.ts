import { PDFDocument } from 'pdf-lib';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type {
  PdfSectionDefinition,
  PdfSplitterConfigJson,
  SplitPdfSlice,
} from '../types/pdfSplitter';
import { CATEGORY_LABELS, HARDWARE_CATALOG } from '../data/hardwareCatalog';
import { createPdfBytes } from './pdfMakeClient';

export function sanitizePdfFileName(raw: string): string {
  return raw.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'section';
}

export function cleanSectionDisplayTitle(rawName: string): string {
  return rawName
    .replace(/_/g, ' ')
    .replace(/^\d{2,}\s*\(\d+-\d+\)\s*/, '')
    .trim();
}

export const DEMO_CATALOG_SECTIONS: PdfSectionDefinition[] = [
  {
    id: 'sec-01',
    name: '01_(01-01)_Титульный_лист_и_содержание',
    title: 'Титульный лист и содержание каталога',
    start: 1,
    end: 1,
    categoryHint: 'Общее',
  },
  {
    id: 'sec-02',
    name: '02_(02-03)_Петли_стена_стекло_90_SH-90W_SH-90W-HD',
    title: 'Петли стена–стекло 90° (SH-90W, SH-90W-HD, SH-LIFT-90)',
    start: 2,
    end: 3,
    linkedSku: 'SH-90W',
    categoryHint: 'Петли душевые',
  },
  {
    id: 'sec-03',
    name: '03_(04-05)_Петли_стекло_стекло_180_135_90_SH-180G_SH-135G',
    title: 'Петли стекло–стекло 180° / 135° / 90° (SH-180G, SH-135G, SH-90G)',
    start: 4,
    end: 5,
    linkedSku: 'SH-180G',
    categoryHint: 'Петли душевые',
  },
  {
    id: 'sec-04',
    name: '04_(06-07)_Коннекторы_стена_пол_стекло_CL-90W_CL-FL90',
    title: 'Коннекторы и зажимы (CL-90W, CL-90W-H, CL-FL90, CL-90G, CL-180G)',
    start: 6,
    end: 7,
    linkedSku: 'CL-90W',
    categoryHint: 'Коннекторы и зажимы',
  },
  {
    id: 'sec-05',
    name: '05_(08-09)_Штанги_жесткости_ST-BAR-1000_ST-SQ-1200',
    title: 'Штанги жёсткости и стабилизаторы (ST-BAR-1000, ST-SQ-1200, ST-ANG-450)',
    start: 8,
    end: 9,
    linkedSku: 'ST-BAR-1000',
    categoryHint: 'Штанги жёсткости',
  },
  {
    id: 'sec-06',
    name: '06_(10-10)_Ручки_и_кнобы_HD-TUB-300_HD-KNB-32',
    title: 'Ручки-скобы и кнобы (HD-TUB-300, HD-TWL-450, HD-KNB-32)',
    start: 10,
    end: 10,
    linkedSku: 'HD-TUB-300',
    categoryHint: 'Ручки и кнобы',
  },
  {
    id: 'sec-07',
    name: '07_(11-12)_Раздвижные_системы_SL-RL-80_SL-TRK-2000',
    title: 'Раздвижные системы SlideTube 25 (SL-RL-80, SL-TRK-2000, SL-GUIDE-FL)',
    start: 11,
    end: 12,
    linkedSku: 'SL-RL-80',
    categoryHint: 'Раздвижные системы',
  },
  {
    id: 'sec-08',
    name: '08_(13-14)_Уплотнители_порожки_и_профили_SEAL-MAG-90_PR-U-2200',
    title: 'Уплотнители магнитные, порожки и П-профили (SEAL-MAG-90, PR-U-2200)',
    start: 13,
    end: 14,
    linkedSku: 'SEAL-MAG-90',
    categoryHint: 'Уплотнители и профили',
  },
];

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

  const offset = typeof cfg.offset === 'number' && Number.isFinite(cfg.offset) ? cfg.offset : 0;

  const sections: PdfSectionDefinition[] = cfg.sections.map((sec, idx) => {
    const start = Number(sec.start);
    const end = Number(sec.end);
    const rawName = String(sec.name ?? `Section_${idx + 1}`).trim();
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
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
  const baseSlug = sanitizePdfFileName(fileName.replace(/\.pdf$/i, '')) || 'catalog';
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
  return slices.filter((slice) => {
    const pageRange = `${slice.bookStart}-${slice.bookEnd}`;
    const pdfRange = `${slice.pdfStart}-${slice.pdfEnd}`;
    return (
      slice.title.toLowerCase().includes(q) ||
      slice.rawName.toLowerCase().includes(q) ||
      (slice.linkedSku ?? '').toLowerCase().includes(q) ||
      (slice.categoryHint ?? '').toLowerCase().includes(q) ||
      pageRange.includes(q) ||
      pdfRange.includes(q)
    );
  });
}

/**
 * Generates a real 14-page Russian technical hardware PDF catalog in-browser
 * so the engineer can test PDF splitting & chunk browsing immediately.
 */
export async function generateDemoHardwareCatalogPdf(): Promise<Uint8Array> {
  const groups: Array<{
    pageTitle: string;
    subtitle: string;
    skus: string[];
  }> = [
    {
      pageTitle: 'Раздел 1. Петли стена–стекло 90° (стр. 2)',
      subtitle: 'Серии ProLine 90 / HeavyDuty 12 / LiftClose — вырезы и допуски',
      skus: ['SH-90W', 'SH-90W-HD'],
    },
    {
      pageTitle: 'Раздел 1. Петли подъёмные стена–стекло (стр. 3)',
      subtitle: 'Серия LiftClose — кулачковый подъём +4 мм',
      skus: ['SH-LIFT-90'],
    },
    {
      pageTitle: 'Раздел 2. Петли стекло–стекло 180° (стр. 4)',
      subtitle: 'Соединение створки и глухого полотна в одной плоскости',
      skus: ['SH-180G'],
    },
    {
      pageTitle: 'Раздел 2. Петли стекло–стекло 135° и 90° (стр. 5)',
      subtitle: 'Трапециевидные и угловые душевые конструкции',
      skus: ['SH-135G', 'SH-90G'],
    },
    {
      pageTitle: 'Раздел 3. Коннекторы стена–стекло и пол–стекло (стр. 6)',
      subtitle: 'Квадратные коннекторы CubeFix / HoleFix',
      skus: ['CL-90W', 'CL-90W-H', 'CL-FL90'],
    },
    {
      pageTitle: 'Раздел 3. Коннекторы стекло–стекло 90° / 180° / 135° (стр. 7)',
      subtitle: 'Соединение неподвижных стеклянных экранов',
      skus: ['CL-90G', 'CL-180G', 'CL-135G'],
    },
    {
      pageTitle: 'Раздел 4. Штанги жёсткости горизонтальные (стр. 8)',
      subtitle: 'Труба Ø19 и квадрат 15×15 мм, подрезка по месту',
      skus: ['ST-BAR-1000', 'ST-SQ-1200'],
    },
    {
      pageTitle: 'Раздел 4. Штанги угловые 45° и потолочные (стр. 9)',
      subtitle: 'Стабилизация узких полотен и экранов Walk-In',
      skus: ['ST-ANG-450', 'ST-CEIL-800'],
    },
    {
      pageTitle: 'Раздел 5. Ручки-скобы и кнобы (стр. 10)',
      subtitle: 'Сверление отверстий Ø12 мм, межосевые 300 / 450 мм',
      skus: ['HD-TUB-300', 'HD-TWL-450', 'HD-KNB-32'],
    },
    {
      pageTitle: 'Раздел 6. Раздвижные каретки SlideTube 25 (стр. 11)',
      subtitle: 'Открытые ролики Ø55 до 80 кг, сверление Ø24 мм',
      skus: ['SL-RL-80'],
    },
    {
      pageTitle: 'Раздел 6. Направляющая труба и нижний проводник (стр. 12)',
      subtitle: 'Трек Ø25×2000 мм и напольный стабилизатор',
      skus: ['SL-TRK-2000', 'SL-GUIDE-FL'],
    },
    {
      pageTitle: 'Раздел 7. Магнитные уплотнители 90° / 135° и каплеотвод (стр. 13)',
      subtitle: 'Расчётные технологические зазоры в 3D-модели: 10–12 мм',
      skus: ['SEAL-MAG-90', 'SEAL-MAG-135', 'SEAL-DRIP-810'],
    },
    {
      pageTitle: 'Раздел 7. Порожки и П-образные профили (стр. 14)',
      subtitle: 'Компенсация завала стен до 8 мм, водобарьеры',
      skus: ['TH-ALU-1000', 'PR-U-2200'],
    },
  ];

  const bySku = new Map(HARDWARE_CATALOG.map((item) => [item.sku, item]));

  const content: Content[] = [
    // Page 1: Cover & Table of Contents
    { text: 'ГЛАСССПЕЦ · ТЕХНИЧЕСКИЙ КАТАЛОГ ФУРНИТУРЫ', style: 'coverKicker' },
    {
      text: 'Фурнитура для душевых кабин и стеклянных перегородок',
      style: 'coverTitle',
    },
    {
      text: 'Демонстрационный многостраничный PDF-каталог (14 страниц) для тестирования нарезки по разделам, просмотра вырезов в стекле и привязки к артикулам.',
      style: 'coverSub',
    },
    {
      table: {
        headerRows: 1,
        widths: [50, '*', 75],
        body: [
          [
            { text: 'Стр.', style: 'th' },
            { text: 'Раздел каталога', style: 'th' },
            { text: 'Базовый SKU', style: 'th' },
          ],
          ...DEMO_CATALOG_SECTIONS.map((s) => [
            { text: `${s.start}${s.end > s.start ? `–${s.end}` : ''}`, style: 'tdMono' },
            { text: s.title, style: 'td' },
            { text: s.linkedSku ?? '—', style: 'tdMono' },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 12, 0, 0],
    },
  ];

  groups.forEach((group) => {
    const items = group.skus
      .map((sku) => bySku.get(sku))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    content.push({ text: '', pageBreak: 'before' });
    content.push({ text: group.pageTitle, style: 'pageTitle' });
    content.push({ text: group.subtitle, style: 'pageSub' });

    items.forEach((item) => {
      content.push({
        table: {
          widths: [115, '*'],
          body: [
            [
              { text: `АРТИКУЛ: ${item.sku}`, style: 'skuHead' },
              {
                text: `${item.name} (${CATEGORY_LABELS[item.category]})`,
                style: 'itemHead',
              },
            ],
            [
              { text: 'Толщина стекла / Зазор', style: 'lbl' },
              {
                text: `${item.glassThicknessMin}–${item.glassThicknessMax} мм · Технологический зазор: ${item.clearanceMm} мм`,
                style: 'val',
              },
            ],
            [
              { text: 'Габариты (Ш×В×Г)', style: 'lbl' },
              {
                text: `${item.dimensions.widthMm} × ${item.dimensions.heightMm} × ${item.dimensions.depthMm} мм${
                  item.maxLoadKg ? ` · Нагрузка до ${item.maxLoadKg} кг` : ''
                }`,
                style: 'val',
              },
            ],
            [
              { text: 'Вырез в стекле', style: 'lbl' },
              {
                text: `[${item.cutoutSpec.code}] ${item.cutoutSpec.label} — ${item.cutoutSpec.note}`,
                style: 'valBold',
              },
            ],
            [
              { text: 'Монтажные указания', style: 'lbl' },
              { text: `${item.material}. ${item.mountingNotes}`, style: 'val' },
            ],
          ],
        },
        layout: {
          hLineColor: () => '#CBD5E1',
          vLineColor: () => '#CBD5E1',
          fillColor: (r: number) => (r === 0 ? '#EFF6FF' : null),
          paddingTop: () => 5,
          paddingBottom: () => 5,
        },
        margin: [0, 0, 0, 12],
      });
    });
  });

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [34, 34, 34, 36],
    defaultStyle: { font: 'Roboto', fontSize: 9.5, color: '#0F172A' },
    content,
    footer: (page: number, pages: number) => ({
      text: `ГлассСпец Каталог PDF · Страница ${page} из ${pages}`,
      alignment: 'right',
      fontSize: 8,
      color: '#64748B',
      margin: [0, 0, 34, 0],
    }),
    styles: {
      coverKicker: { fontSize: 9, bold: true, color: '#1D4ED8', margin: [0, 0, 0, 6] },
      coverTitle: { fontSize: 20, bold: true, color: '#0F172A', margin: [0, 0, 0, 8] },
      coverSub: { fontSize: 10, color: '#475569', margin: [0, 0, 0, 10] },
      pageTitle: { fontSize: 14, bold: true, color: '#0F172A', margin: [0, 0, 0, 4] },
      pageSub: { fontSize: 9.5, color: '#475569', margin: [0, 0, 0, 14] },
      th: { fontSize: 8.5, bold: true, color: '#0F172A', fillColor: '#F1F5F9' },
      td: { fontSize: 8.5, color: '#1E293B' },
      tdMono: { fontSize: 8.5, bold: true, color: '#1D4ED8' },
      skuHead: { fontSize: 10, bold: true, color: '#1D4ED8' },
      itemHead: { fontSize: 10, bold: true, color: '#0F172A' },
      lbl: { fontSize: 8.5, bold: true, color: '#475569' },
      val: { fontSize: 8.5, color: '#0F172A' },
      valBold: { fontSize: 8.5, bold: true, color: '#0F172A' },
    },
  };

  return createPdfBytes(docDefinition);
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
      const rows = ITEMS.filter(x => (x.title + ' ' + x.sku + ' ' + x.start + '-' + x.end).toLowerCase().includes(v));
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
