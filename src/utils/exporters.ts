import * as XLSX from 'xlsx';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import type {
  CompiledSpecification,
  ConstructionTemplate,
  ProjectState,
} from '../types/hardware';
import {
  CATEGORY_LABELS,
  FINISH_LABELS,
  FINISH_SHORT_LABELS,
} from '../data/hardwareCatalog';
import { formatCurrencyRub } from './catalogLogic';
import { createPdfBytes, triggerBlobDownload } from './pdfMakeClient';

function sanitizeFileSlug(name: string): string {
  return (
    name
      .trim()
      .replace(/[/\\?%*:|"<>]/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 64) || 'specification'
  );
}

/**
 * Generates a 2-sheet Excel (.xlsx) workbook:
 * Sheet 1: «Спецификация фурнитуры» (Project Stamp + BOM + Totals)
 * Sheet 2: «Вырезы в стекле» (Glass-factory machining checklist)
 */
export function exportSpecificationToExcel(
  project: ProjectState,
  template: ConstructionTemplate,
  spec: CompiledSpecification,
): string {
  const workbook = XLSX.utils.book_new();

  // --- Sheet 1: BOM Specification ---
  const bomData: Array<Array<string | number>> = [
    ['СПЕЦИФИКАЦИЯ ФУРНИТУРЫ ДЛЯ ДУШЕВОЙ КОНСТРУКЦИИ'],
    ['Проект:', project.name, '', 'Дата:', project.dateIso],
    ['Объект:', project.objectAddress || '—', '', 'Инженер:', project.engineer || '—'],
    [
      'Тип конструкции:',
      template.name,
      '',
      'Габариты (Ш×В×Г):',
      `${project.widthMm} × ${project.heightMm} × ${project.depthMm} мм`,
    ],
    [
      'Толщина стекла:',
      `${project.glassThicknessMm} мм`,
      '',
      'Базовое покрытие:',
      FINISH_LABELS[project.defaultFinish],
    ],
    [],
    [
      '№',
      'Узлы чертежа',
      'Артикул',
      'Наименование фурнитуры',
      'Категория',
      'Покрытие',
      'Стекло (мм)',
      'Зазор (мм)',
      'Вырез / обработка',
      'Кол-во',
      'Ед.',
      'Цена, ₽',
      'Сумма, ₽',
      'Примечание для 3D / монтажа',
    ],
  ];

  spec.rows.forEach((row, index) => {
    bomData.push([
      index + 1,
      row.nodeCodes.length > 0 ? row.nodeCodes.join(', ') : 'Доп.',
      row.hardware.sku,
      row.hardware.name,
      CATEGORY_LABELS[row.hardware.category],
      FINISH_SHORT_LABELS[row.finish],
      `${row.hardware.glassThicknessMin}–${row.hardware.glassThicknessMax}`,
      row.hardware.clearanceMm,
      `${row.hardware.cutoutSpec.code}: ${row.hardware.cutoutSpec.label}`,
      row.quantity,
      row.hardware.unit,
      row.hardware.priceRub,
      row.lineTotalRub,
      row.notes.join('; ') || '—',
    ]);
  });

  bomData.push([]);
  bomData.push([
    '',
    '',
    '',
    'ИТОГО ПО СПЕЦИФИКАЦИИ:',
    `Позиций: ${spec.totalPositions}`,
    '',
    '',
    '',
    '',
    spec.totalUnits,
    'ед.',
    '',
    spec.totalCostRub,
    spec.issues.length > 0
      ? `Предупреждений проверки: ${spec.issues.length}`
      : 'Проверка узлов пройдена',
  ]);

  const bomSheet = XLSX.utils.aoa_to_sheet(bomData);
  bomSheet['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 15 },
    { wch: 42 },
    { wch: 20 },
    { wch: 14 },
    { wch: 12 },
    { wch: 11 },
    { wch: 34 },
    { wch: 9 },
    { wch: 8 },
    { wch: 12 },
    { wch: 13 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, bomSheet, 'Спецификация');

  // --- Sheet 2: Glass Machining Cutouts ---
  const cutoutData: Array<Array<string | number>> = [
    ['КАРТА ВЫРЕЗОВ И СВЕРЛЕНИЙ В СТЕКЛЕ (ДЛЯ ЦЕХА РЕЗКИ И 3D)'],
    [
      'Проект:',
      project.name,
      'Стекло:',
      `${project.glassThicknessMm} мм (закалённое)`,
    ],
    [],
    [
      '№',
      'Код выреза',
      'Артикул',
      'Фурнитура',
      'Узлы',
      'Кол-во узлов',
      'Размеры выреза / отверстий',
      'Зазор под фурнитуру (мм)',
      'Технические требования',
    ],
  ];

  spec.machining.forEach((m, index) => {
    cutoutData.push([
      index + 1,
      m.cutoutCode,
      m.sku,
      m.hardwareName,
      m.nodeCodes.join(', ') || 'Доп.',
      m.count,
      m.dimensionsSummary,
      m.clearanceMm,
      m.note,
    ]);
  });

  if (spec.machining.length === 0) {
    cutoutData.push(['', '—', '—', 'Вырезы в стекле не требуются', '', 0, '—', 0, '—']);
  }

  const cutoutSheet = XLSX.utils.aoa_to_sheet(cutoutData);
  cutoutSheet['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 15 },
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
    { wch: 32 },
    { wch: 22 },
    { wch: 46 },
  ];
  XLSX.utils.book_append_sheet(workbook, cutoutSheet, 'Вырезы в стекле');

  const fileName = `Спецификация_${sanitizeFileSlug(project.name)}.xlsx`;
  const wbOut = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbOut], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, fileName);
  return fileName;
}

/**
 * Generates a crisp Cyrillic PDF engineering specification document via pdfmake.
 */
export async function exportSpecificationToPdf(
  project: ProjectState,
  template: ConstructionTemplate,
  spec: CompiledSpecification,
): Promise<string> {
  const bomTableBody: TableCell[][] = [
    [
      { text: '№', style: 'th', alignment: 'center' },
      { text: 'Узлы', style: 'th' },
      { text: 'Артикул', style: 'th' },
      { text: 'Наименование и вырез', style: 'th' },
      { text: 'Покрытие', style: 'th' },
      { text: 'Зазор', style: 'th', alignment: 'right' },
      { text: 'Кол-во', style: 'th', alignment: 'right' },
      { text: 'Сумма', style: 'th', alignment: 'right' },
    ],
  ];

  spec.rows.forEach((row, index) => {
    bomTableBody.push([
      { text: String(index + 1), style: 'td', alignment: 'center' },
      {
        text: row.nodeCodes.length > 0 ? row.nodeCodes.join(', ') : 'Доп.',
        style: 'tdBold',
      },
      { text: row.hardware.sku, style: 'tdMono' },
      {
        stack: [
          { text: row.hardware.name, style: 'tdBold' },
          {
            text: `${row.hardware.cutoutSpec.code} — ${row.hardware.cutoutSpec.label}`,
            style: 'tdSub',
          },
          ...(row.notes.length > 0
            ? [{ text: `Прим.: ${row.notes.join('; ')}`, style: 'tdNote' }]
            : []),
        ],
      },
      { text: FINISH_SHORT_LABELS[row.finish], style: 'td' },
      { text: `${row.hardware.clearanceMm} мм`, style: 'td', alignment: 'right' },
      {
        text: `${row.quantity} ${row.hardware.unit}`,
        style: 'tdBold',
        alignment: 'right',
      },
      {
        text: formatCurrencyRub(row.lineTotalRub),
        style: 'td',
        alignment: 'right',
      },
    ]);
  });

  const machiningTableBody: TableCell[][] = [
    [
      { text: 'Код', style: 'th' },
      { text: 'Артикул', style: 'th' },
      { text: 'Узлы', style: 'th' },
      { text: 'Параметры выреза / отверстий', style: 'th' },
      { text: 'Зазор', style: 'th', alignment: 'right' },
      { text: 'Кол-во', style: 'th', alignment: 'right' },
    ],
  ];

  spec.machining.forEach((m) => {
    machiningTableBody.push([
      { text: m.cutoutCode, style: 'tdMono' },
      { text: m.sku, style: 'tdMono' },
      { text: m.nodeCodes.join(', ') || 'Доп.', style: 'td' },
      {
        stack: [
          { text: m.dimensionsSummary, style: 'tdBold' },
          { text: m.note, style: 'tdSub' },
        ],
      },
      { text: `${m.clearanceMm} мм`, style: 'td', alignment: 'right' },
      { text: String(m.count), style: 'tdBold', alignment: 'right' },
    ]);
  });

  const content: Content[] = [
    {
      columns: [
        {
          stack: [
            { text: 'ГЛАСССПЕЦ · ИНЖЕНЕРНАЯ СПЕЦИФИКАЦИЯ ФУРНИТУРЫ', style: 'kicker' },
            { text: project.name, style: 'title' },
            {
              text: `${template.name} · Объект: ${project.objectAddress || 'Не указан'}`,
              style: 'subtitle',
            },
          ],
        },
        {
          width: 210,
          table: {
            widths: ['*', 'auto'],
            body: [
              [
                { text: 'Дата:', style: 'metaLabel' },
                { text: project.dateIso, style: 'metaValue' },
              ],
              [
                { text: 'Инженер:', style: 'metaLabel' },
                { text: project.engineer || '—', style: 'metaValue' },
              ],
              [
                { text: 'Габариты Ш×В×Г:', style: 'metaLabel' },
                {
                  text: `${project.widthMm}×${project.heightMm}×${project.depthMm} мм`,
                  style: 'metaValue',
                },
              ],
              [
                { text: 'Стекло / Покрытие:', style: 'metaLabel' },
                {
                  text: `${project.glassThicknessMm} мм · ${FINISH_SHORT_LABELS[project.defaultFinish]}`,
                  style: 'metaValue',
                },
              ],
            ],
          },
          layout: 'lightHorizontalLines',
        },
      ],
      margin: [0, 0, 0, 14],
    },

    { text: '1. Ведомость фурнитуры и комплектующих', style: 'sectionHeader' },
    {
      table: {
        headerRows: 1,
        widths: [20, 44, 72, '*', 64, 40, 52, 68],
        body: bomTableBody,
      },
      layout: {
        fillColor: (rowIndex: number) =>
          rowIndex === 0 ? '#0F172A' : rowIndex % 2 === 0 ? '#F8FAFC' : null,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#E2E8F0',
        paddingTop: () => 5,
        paddingBottom: () => 5,
      },
    },

    {
      columns: [
        {
          text: `Всего позиций: ${spec.totalPositions} · Всего единиц: ${spec.totalUnits}`,
          style: 'totalLeft',
        },
        {
          text: `Ориентировочная стоимость комплекта: ${formatCurrencyRub(spec.totalCostRub)}`,
          style: 'totalRight',
          alignment: 'right',
        },
      ],
      margin: [0, 8, 0, 16],
    },
  ];

  if (spec.machining.length > 0) {
    content.push(
      {
        text: '2. Карта вырезов и сверлений в закалённом стекле (для ЧПУ / 3D)',
        style: 'sectionHeader',
      },
      {
        table: {
          headerRows: 1,
          widths: [58, 72, 46, '*', 44, 44],
          body: machiningTableBody,
        },
        layout: {
          fillColor: (rowIndex: number) =>
            rowIndex === 0 ? '#1E293B' : rowIndex % 2 === 0 ? '#F8FAFC' : null,
          hLineColor: () => '#CBD5E1',
          vLineColor: () => '#E2E8F0',
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
    );
  }

  if (spec.issues.length > 0) {
    content.push(
      {
        text: '3. Замечания автоматической инженерной проверки',
        style: 'sectionHeader',
        margin: [0, 14, 0, 4],
      },
      {
        ul: spec.issues.map(
          (i) =>
            `[${i.severity === 'error' ? 'ОШИБКА' : 'ПРОВЕРИТЬ'}] ${i.title}: ${i.detail}`,
        ),
        style: 'issueList',
      },
    );
  }

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [28, 28, 28, 32],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9,
      color: '#0F172A',
    },
    content,
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `Сформировано в ГлассСпец · Проект: ${project.name}`,
          fontSize: 7.5,
          color: '#64748B',
          margin: [28, 0, 0, 0],
        },
        {
          text: `Стр. ${currentPage} из ${pageCount}`,
          fontSize: 7.5,
          color: '#64748B',
          alignment: 'right',
          margin: [0, 0, 28, 0],
        },
      ],
    }),
    styles: {
      kicker: { fontSize: 8, bold: true, color: '#1D4ED8', margin: [0, 0, 0, 3] },
      title: { fontSize: 16, bold: true, color: '#0F172A', margin: [0, 0, 0, 3] },
      subtitle: { fontSize: 9.5, color: '#475569' },
      metaLabel: { fontSize: 8, color: '#64748B' },
      metaValue: { fontSize: 8.5, bold: true, color: '#0F172A', alignment: 'right' },
      sectionHeader: {
        fontSize: 11,
        bold: true,
        color: '#0F172A',
        margin: [0, 4, 0, 6],
      },
      th: { fontSize: 8, bold: true, color: '#FFFFFF' },
      td: { fontSize: 8.5, color: '#1E293B' },
      tdBold: { fontSize: 8.5, bold: true, color: '#0F172A' },
      tdMono: { fontSize: 8.5, bold: true, color: '#1D4ED8' },
      tdSub: { fontSize: 7.5, color: '#475569', margin: [0, 1, 0, 0] },
      tdNote: { fontSize: 7.5, italics: true, color: '#64748B', margin: [0, 1, 0, 0] },
      totalLeft: { fontSize: 9, color: '#475569' },
      totalRight: { fontSize: 10, bold: true, color: '#0F172A' },
      issueList: { fontSize: 8, color: '#B45309' },
    },
  };

  const bytes = await createPdfBytes(docDefinition);
  const fileName = `Спецификация_${sanitizeFileSlug(project.name)}.pdf`;
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  triggerBlobDownload(blob, fileName);
  return fileName;
}
