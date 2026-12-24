import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Download,
  Eye,
  FileCode2,
  FileText,
  Plus,
  Scissors,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { HardwareItem } from '../types/hardware';
import type { PdfSectionDefinition, SplitPdfSlice } from '../types/pdfSplitter';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import {
  DEMO_CATALOG_SECTIONS,
  cleanSectionDisplayTitle,
  exportSplitterConfigJson,
  filterPdfSlices,
  generateDemoHardwareCatalogPdf,
  generateStandaloneCatalogHtml,
  parseSplitterConfigJson,
  splitPdfIntoSlices,
} from '../utils/pdfSplitterLogic';
import { triggerBlobDownload } from '../utils/pdfMakeClient';

interface PdfSplitterViewProps {
  catalog: HardwareItem[];
  sourceFileName: string;
  totalPages: number;
  pdfBytes: Uint8Array | null;
  offset: number;
  sections: PdfSectionDefinition[];
  slices: SplitPdfSlice[];
  onLoadPdfSource: (
    fileName: string,
    bytes: Uint8Array,
    totalPages: number,
    nextSections?: PdfSectionDefinition[],
  ) => void;
  onUpdateSections: (sections: PdfSectionDefinition[], offset: number) => void;
  onSetSlices: (slices: SplitPdfSlice[]) => void;
  onOpenHardwareBySku: (sku: string) => void;
}

export function PdfSplitterView({
  catalog,
  sourceFileName,
  totalPages,
  pdfBytes,
  offset,
  sections,
  slices,
  onLoadPdfSource,
  onUpdateSections,
  onSetSlices,
  onOpenHardwareBySku,
}: PdfSplitterViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showJsonEditor, setShowJsonEditor] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [viewerSlice, setViewerSlice] = useState<SplitPdfSlice | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredSlices = useMemo(
    () => filterPdfSlices(slices, searchQuery),
    [slices, searchQuery],
  );

  useEffect(() => {
    if (!viewerSlice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewerSlice(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerSlice]);

  const handleFileUpload = async (file: File) => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Пожалуйста, выберите файл в формате PDF.');
      return;
    }
    setIsWorking(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(bytes);
      const count = doc.getPageCount();

      // Create smart default 2-page sections if user uploads their own PDF
      const autoSections: PdfSectionDefinition[] = [];
      const step = count > 20 ? 4 : 2;
      let idx = 1;
      for (let start = 1; start <= count; start += step) {
        const end = Math.min(count, start + step - 1);
        const pad = String(idx).padStart(2, '0');
        autoSections.push({
          id: `up-${idx}`,
          name: `${pad}_(${String(start).padStart(2, '0')}-${String(end).padStart(2, '0')})_Раздел_${idx}`,
          title: `Раздел ${idx} (стр. ${start}${end > start ? `–${end}` : ''})`,
          start,
          end,
        });
        idx += 1;
      }

      onLoadPdfSource(file.name, bytes, count, autoSections);
      setStatusMessage(
        `Загружен PDF «${file.name}» (${count} стр.). Настройте диапазоны или загрузите JSON-конфиг и нажмите «Разбить PDF».`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Не удалось прочитать PDF: ${err.message}`
          : 'Ошибка чтения PDF-файла.',
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleLoadDemoAndSplit = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsWorking(true);
    try {
      const demoBytes = await generateDemoHardwareCatalogPdf();
      const { totalPages: count, slices: rawSlices } = await splitPdfIntoSlices(
        demoBytes,
        DEMO_CATALOG_SECTIONS,
        0,
      );
      const hydrated = rawSlices.map((s) => {
        if (s.status === 'ok' && s.pdfBytes) {
          const blob = new Blob([s.pdfBytes.buffer as ArrayBuffer], {
            type: 'application/pdf',
          });
          return { ...s, blobUrl: URL.createObjectURL(blob) };
        }
        return s;
      });
      onLoadPdfSource(
        'GlassSpec_Catalog_2026_14p.pdf',
        demoBytes,
        count,
        DEMO_CATALOG_SECTIONS,
      );
      onSetSlices(hydrated);
      setStatusMessage(
        `Сформирован демо PDF-каталог (${count} стр.) и нарезан на ${hydrated.length} фрагментов с привязкой к артикулам.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Ошибка генерации демо PDF: ${err.message}`
          : 'Не удалось создать демо PDF-каталог.',
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleRunSplit = async () => {
    if (!pdfBytes) {
      setErrorMessage('Сначала загрузите свой PDF-каталог или нажмите «Демо PDF-каталог».');
      return;
    }
    setErrorMessage(null);
    setIsWorking(true);
    try {
      const { slices: rawSlices } = await splitPdfIntoSlices(
        pdfBytes,
        sections,
        offset,
      );
      // Revoke old URLs to avoid memory leaks
      slices.forEach((old) => {
        if (old.blobUrl) URL.revokeObjectURL(old.blobUrl);
      });
      const hydrated = rawSlices.map((s) => {
        if (s.status === 'ok' && s.pdfBytes) {
          const blob = new Blob([s.pdfBytes.buffer as ArrayBuffer], {
            type: 'application/pdf',
          });
          return { ...s, blobUrl: URL.createObjectURL(blob) };
        }
        return s;
      });
      onSetSlices(hydrated);
      const okCount = hydrated.filter((s) => s.status === 'ok').length;
      setStatusMessage(
        `Готово: создано ${okCount} отдельных PDF-фрагментов (пропущено: ${hydrated.length - okCount}).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Ошибка разбивки PDF: ${err.message}`
          : 'Не удалось разбить PDF.',
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleOpenJsonEditor = () => {
    setJsonText(
      exportSplitterConfigJson(sourceFileName || 'catalog.pdf', offset, sections),
    );
    setShowJsonEditor(true);
  };

  const handleApplyJsonConfig = () => {
    setErrorMessage(null);
    try {
      const parsed = parseSplitterConfigJson(jsonText);
      onUpdateSections(parsed.sections, parsed.offset);
      setShowJsonEditor(false);
      setStatusMessage(
        `Загружен JSON-конфиг: ${parsed.sections.length} разделов (смещение +${parsed.offset}). Нажмите «Разбить PDF».`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Ошибка разбора JSON-конфига.',
      );
    }
  };

  const handleDownloadJsonConfig = () => {
    const json = exportSplitterConfigJson(
      sourceFileName || 'catalog.pdf',
      offset,
      sections,
    );
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(
      blob,
      `${(sourceFileName || 'catalog').replace(/\.pdf$/i, '')}_config.json`,
    );
  };

  const handleDownloadStandaloneHtml = () => {
    const slug = (sourceFileName || 'catalog').replace(/\.pdf$/i, '');
    const html = generateStandaloneCatalogHtml(
      `Каталог фурнитуры — ${slug}`,
      slug,
      slices,
    );
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(blob, `${slug}_catalog.html`);
  };

  const updateSectionField = (
    id: string,
    patch: Partial<PdfSectionDefinition>,
  ) => {
    const next = sections.map((sec) => {
      if (sec.id !== id) return sec;
      const merged = { ...sec, ...patch };
      if (patch.title !== undefined && patch.name === undefined) {
        const prefix = `${String(sections.indexOf(sec) + 1).padStart(2, '0')}_(${String(merged.start).padStart(2, '0')}-${String(merged.end).padStart(2, '0')})_`;
        merged.name = `${prefix}${patch.title.trim().replace(/\s+/g, '_')}`;
      }
      return merged;
    });
    onUpdateSections(next, offset);
  };

  const addSectionRow = () => {
    const lastEnd = sections.length > 0 ? sections[sections.length - 1].end : 0;
    const nextStart = Math.min(Math.max(1, lastEnd + 1), Math.max(1, totalPages));
    const nextEnd = Math.min(nextStart + 1, Math.max(nextStart, totalPages || nextStart));
    const idx = String(sections.length + 1).padStart(2, '0');
    const newSec: PdfSectionDefinition = {
      id: `sec-${Date.now()}`,
      name: `${idx}_(${String(nextStart).padStart(2, '0')}-${String(nextEnd).padStart(2, '0')})_Новый_раздел`,
      title: `Новый раздел ${sections.length + 1}`,
      start: nextStart,
      end: nextEnd,
    };
    onUpdateSections([...sections, newSec], offset);
  };

  const removeSectionRow = (id: string) => {
    onUpdateSections(
      sections.filter((s) => s.id !== id),
      offset,
    );
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Разбивка PDF-каталога на фрагменты и чертежи
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Загрузите исходный PDF-каталог, разбейте его по разделам (совместимо с JSON-конфигами pdf-book-splitter), открывайте отдельные страницы прямо в браузере и привязывайте к артикулам.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileUpload(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isWorking}
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Загрузить свой PDF
          </button>
          <button
            type="button"
            disabled={isWorking}
            onClick={handleLoadDemoAndSplit}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Scissors className="w-3.5 h-3.5" />
            {isWorking ? 'Обработка...' : 'Демо PDF-каталог (14 стр.)'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          {errorMessage}
        </div>
      )}

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: PDF Source + Section Ranges Configuration */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">
                1. Разметка страниц PDF
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {sourceFileName
                  ? `${sourceFileName} · ${totalPages} стр.`
                  : 'PDF не загружен — нажмите «Загрузить свой PDF» или «Демо PDF-каталог»'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <label
                htmlFor="pdf-offset"
                className="text-[11px] text-slate-500 whitespace-nowrap"
              >
                Offset:
              </label>
              <input
                id="pdf-offset"
                type="number"
                value={offset}
                onChange={(e) =>
                  onUpdateSections(sections, Number(e.target.value) || 0)
                }
                className="w-14 px-2 py-1 text-xs font-mono border border-slate-300 rounded-md text-center"
              />
            </div>
          </div>

          {/* Section List Editor */}
          <div className="space-y-2 max-h-[410px] overflow-y-auto pr-1">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400 w-5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <input
                    type="text"
                    aria-label={`Название раздела ${idx + 1}`}
                    value={sec.title || cleanSectionDisplayTitle(sec.name)}
                    onChange={(e) =>
                      updateSectionField(sec.id, { title: e.target.value })
                    }
                    className="flex-1 min-w-0 px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    aria-label={`Удалить раздел ${sec.title}`}
                    onClick={() => removeSectionRow(sec.id)}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-7">
                  <div className="inline-flex items-center gap-1">
                    <span className="text-[11px] text-slate-500">Стр.</span>
                    <input
                      type="number"
                      aria-label={`Начальная страница раздела ${idx + 1}`}
                      min={1}
                      value={sec.start}
                      onChange={(e) =>
                        updateSectionField(sec.id, {
                          start: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-14 px-1.5 py-1 font-mono bg-white border border-slate-300 rounded text-center"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="number"
                      aria-label={`Конечная страница раздела ${idx + 1}`}
                      min={1}
                      value={sec.end}
                      onChange={(e) =>
                        updateSectionField(sec.id, {
                          end: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-14 px-1.5 py-1 font-mono bg-white border border-slate-300 rounded text-center"
                    />
                  </div>

                  <select
                    aria-label={`Привязать артикул к разделу ${idx + 1}`}
                    value={sec.linkedSku ?? ''}
                    onChange={(e) =>
                      updateSectionField(sec.id, {
                        linkedSku: e.target.value || undefined,
                      })
                    }
                    className="flex-1 min-w-[140px] px-2 py-1 bg-white border border-slate-300 rounded text-[11px] font-mono text-slate-700"
                  >
                    <option value="">Без привязки к SKU</option>
                    {catalog.map((item) => (
                      <option key={item.id} value={item.sku}>
                        {item.sku} — {item.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          {/* Actions under editor */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={addSectionRow}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить раздел
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenJsonEditor}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  JSON-конфиг
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJsonConfig}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  .json
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isWorking || !pdfBytes}
              onClick={handleRunSplit}
              className="w-full px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              <Scissors className="w-4 h-4" />
              Разбить PDF на {sections.length} фрагментов
            </button>
          </div>
        </div>

        {/* Right: Split PDF Slices Explorer & Viewer */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. Исследование и открытие PDF-фрагментов
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {slices.length > 0
                  ? `Готово к просмотру: ${slices.filter((s) => s.status === 'ok').length} отдельных PDF`
                  : 'Нажмите «Демо PDF-каталог» или разбейте загруженный файл'}
              </p>
            </div>

            {slices.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadStandaloneHtml}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Экспорт HTML-оглавления
              </button>
            )}
          </div>

          {/* Search through slices */}
          <div className="relative">
            <label htmlFor="pdf-slice-search" className="sr-only">
              Поиск по разделам PDF, артикулу или страницам
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              id="pdf-slice-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по названию раздела, артикулу (SH-90W) или номерам страниц (2-3)..."
              className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Очистить поиск разделов PDF"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Slices list */}
          {slices.length === 0 ? (
            <div className="py-14 px-6 text-center border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
              <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                Фрагменты PDF ещё не сформированы
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Загрузите PDF-каталог производителя фурнитуры или запустите встроенный 14-страничный демо-каталог, чтобы открыть каждый раздел в один клик.
              </p>
              <button
                type="button"
                disabled={isWorking}
                onClick={handleLoadDemoAndSplit}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Загрузить и разбить демо PDF-каталог
              </button>
            </div>
          ) : filteredSlices.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              По запросу «{searchQuery}» разделы не найдены.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredSlices.map((slice) => (
                <div
                  key={slice.id}
                  className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        стр. {slice.bookStart}
                        {slice.bookEnd !== slice.bookStart ? `–${slice.bookEnd}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {slice.pageCount} стр.
                      </span>
                      {slice.sizeBytes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {Math.max(1, Math.round(slice.sizeBytes / 1024))} КБ
                          </span>
                        </>
                      )}
                      {slice.linkedSku && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenHardwareBySku(slice.linkedSku!)}
                            className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            SKU {slice.linkedSku}
                          </button>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900 leading-snug">
                      {slice.title}
                    </p>
                    {slice.status === 'skipped' && (
                      <p className="text-xs text-red-600">{slice.skipReason}</p>
                    )}
                  </div>

                  {slice.status === 'ok' && slice.blobUrl && (
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => setViewerSlice(slice)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Открыть PDF
                      </button>
                      <a
                        href={slice.blobUrl}
                        download={slice.fileName}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Скачать
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* JSON Config Editor Modal (100% compatible with pdf-book-splitter configs) */}
      {showJsonEditor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="json-config-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowJsonEditor(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h2 id="json-config-title" className="text-base font-bold text-slate-900">
                JSON-конфигурация разбивки (формат pdf-book-splitter)
              </h2>
              <button
                type="button"
                aria-label="Закрыть редактор JSON"
                onClick={() => setShowJsonEditor(false)}
                className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Вставьте конфиг из вашей папки <code className="font-mono">configs/*.json</code> или отредактируйте диапазоны <code className="font-mono">start / end / sku</code> напрямую.
            </p>
            <textarea
              aria-label="JSON-конфиг разделов PDF"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={14}
              className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowJsonEditor(false)}
                className="px-3.5 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleApplyJsonConfig}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Применить конфиг
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Modal PDF Slice Viewer */}
      {viewerSlice && viewerSlice.blobUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-viewer-title"
          className="fixed inset-0 z-50 bg-slate-950/75 p-2 sm:p-5 flex flex-col"
          onClick={() => setViewerSlice(null)}
        >
          <div
            className="bg-white rounded-xl w-full h-full flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 id="pdf-viewer-title" className="text-sm font-semibold truncate">
                  {viewerSlice.title}
                </h3>
                <p className="text-[11px] text-slate-300 font-mono">
                  {viewerSlice.fileName} · стр. {viewerSlice.pdfStart}–{viewerSlice.pdfEnd}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {viewerSlice.linkedSku && (
                  <button
                    type="button"
                    onClick={() => {
                      const sku = viewerSlice.linkedSku!;
                      setViewerSlice(null);
                      onOpenHardwareBySku(sku);
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-md whitespace-nowrap cursor-pointer"
                  >
                    Чертёж {viewerSlice.linkedSku}
                  </button>
                )}
                <a
                  href={viewerSlice.blobUrl}
                  download={viewerSlice.fileName}
                  className="px-3 py-1.5 text-xs font-medium bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Скачать PDF
                </a>
                <button
                  type="button"
                  onClick={() => setViewerSlice(null)}
                  aria-label="Закрыть просмотр PDF"
                  className="w-8 h-8 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <PdfCanvasViewer
              blobUrl={viewerSlice.blobUrl}
              title={viewerSlice.title}
            />
          </div>
        </div>
      )}
    </section>
  );
}
