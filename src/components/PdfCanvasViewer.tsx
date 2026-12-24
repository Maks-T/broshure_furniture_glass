import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Cache opened PDFDocumentProxy instances by URL so switching across the 184-page catalog is instant.
const cachedPdfDocs = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();

function getCachedPdfDocument(url: string): Promise<pdfjsLib.PDFDocumentProxy> {
  const existing = cachedPdfDocs.get(url);
  if (existing) return existing;
  const promise = pdfjsLib
    .getDocument({ url })
    .promise.catch((err) => {
      cachedPdfDocs.delete(url);
      throw err;
    });
  cachedPdfDocs.set(url, promise);
  return promise;
}

interface PdfCanvasViewerProps {
  blobUrl?: string;
  pdfUrl?: string;
  startPage?: number;
  endPage?: number;
  title: string;
  compact?: boolean;
}

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export function PdfCanvasViewer({
  blobUrl,
  pdfUrl,
  startPage = 1,
  endPage,
  title,
  compact = false,
}: PdfCanvasViewerProps) {
  const rangeStart = Math.max(1, startPage);
  const rangeEnd = Math.max(rangeStart, endPage ?? rangeStart);
  const isUrlRangeMode = Boolean(pdfUrl && !blobUrl);
  const totalRangePages = rangeEnd - rangeStart + 1;
  const useSinglePagePager = isUrlRangeMode && totalRangePages > 3;

  const [activePage, setActivePage] = useState<number>(rangeStart);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [scale, setScale] = useState<number>(compact ? 1.15 : 1.35);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setActivePage(rangeStart);
  }, [pdfUrl, blobUrl, rangeStart, rangeEnd]);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function renderPdfPages() {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        let pdf: pdfjsLib.PDFDocumentProxy;
        let shouldDestroy = false;

        if (blobUrl) {
          const response = await fetch(blobUrl);
          const arrayBuffer = await response.arrayBuffer();
          const uint8 = new Uint8Array(arrayBuffer);
          loadingTask = pdfjsLib.getDocument({ data: uint8 });
          pdf = await loadingTask.promise;
          shouldDestroy = true;
        } else if (pdfUrl) {
          pdf = await getCachedPdfDocument(pdfUrl);
        } else {
          throw new Error('Источник PDF не задан.');
        }

        if (cancelled) {
          if (shouldDestroy && loadingTask) {
            await pdf.cleanup();
            await loadingTask.destroy();
          }
          return;
        }

        const firstToRender = blobUrl
          ? 1
          : useSinglePagePager
            ? Math.min(Math.max(activePage, rangeStart), Math.min(rangeEnd, pdf.numPages))
            : Math.min(rangeStart, pdf.numPages);
        const lastToRender = blobUrl
          ? Math.min(pdf.numPages, 6)
          : useSinglePagePager
            ? firstToRender
            : Math.min(rangeEnd, pdf.numPages);

        const rendered: RenderedPage[] = [];
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = firstToRender; pageNum <= lastToRender; pageNum += 1) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (!context) continue;

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          context.scale(dpr, dpr);

          await page.render({
            canvasContext: context,
            viewport,
            canvas,
          }).promise;

          rendered.push({
            pageNumber: pageNum,
            dataUrl: canvas.toDataURL('image/jpeg', 0.92),
            width: Math.floor(viewport.width),
            height: Math.floor(viewport.height),
          });
        }

        if (shouldDestroy && loadingTask) {
          await pdf.cleanup();
          await loadingTask.destroy();
        }

        if (!cancelled) {
          setPages(rendered);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Не удалось отрисовать страницы PDF.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void renderPdfPages();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [blobUrl, pdfUrl, rangeStart, rangeEnd, activePage, useSinglePagePager, scale]);

  const zoomPercent = Math.round((scale / 1.35) * 100);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-200/80">
      {/* Compact zoom & page navigation bar */}
      <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
          {isLoading
            ? 'Отрисовка PDF...'
            : useSinglePagePager
              ? `Стр. ${activePage} (диапазон ${rangeStart}–${rangeEnd})`
              : isUrlRangeMode
                ? `PDF стр. ${rangeStart}${rangeEnd > rangeStart ? `–${rangeEnd}` : ''}`
                : `Страниц в фрагменте: ${pages.length}`}
        </span>

        <div className="flex items-center gap-2">
          {useSinglePagePager && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Предыдущая страница PDF"
                disabled={activePage <= rangeStart}
                onClick={() => setActivePage((p) => Math.max(rangeStart, p - 1))}
                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-[11px] px-1.5 text-slate-700">
                {activePage - rangeStart + 1} / {totalRangePages}
              </span>
              <button
                type="button"
                aria-label="Следующая страница PDF"
                disabled={activePage >= rangeEnd}
                onClick={() => setActivePage((p) => Math.min(rangeEnd, p + 1))}
                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Уменьшить масштаб PDF"
              disabled={scale <= 0.85}
              onClick={() =>
                setScale((s) => Math.max(0.85, Number((s - 0.25).toFixed(2))))
              }
              className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums text-[11px] w-11 text-center text-slate-700">
              {zoomPercent}%
            </span>
            <button
              type="button"
              aria-label="Увеличить масштаб PDF"
              disabled={scale >= 2.1}
              onClick={() =>
                setScale((s) => Math.min(2.1, Number((s + 0.25).toFixed(2))))
              }
              className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Rendered PDF pages scroll container */}
      <div className="flex-1 overflow-auto p-3 sm:p-5 flex flex-col items-center gap-4">
        {isLoading && (
          <div className="my-auto py-12 text-center text-xs text-slate-600">
            Загрузка и рендеринг страниц «{title}»...
          </div>
        )}

        {errorMessage && !isLoading && (
          <div className="my-auto p-4 bg-white border border-red-200 rounded-lg text-xs text-red-700 max-w-md text-center">
            {errorMessage}
          </div>
        )}

        {!isLoading &&
          !errorMessage &&
          pages.map((p) => (
            <figure
              key={p.pageNumber}
              className="shrink-0 bg-white border border-slate-300 shadow-sm rounded-xs overflow-hidden max-w-full"
            >
              <img
                src={p.dataUrl}
                alt={`${title} — страница ${p.pageNumber}`}
                width={p.width}
                height={p.height}
                className="block max-w-full h-auto"
              />
              <figcaption className="px-3 py-1 bg-slate-50 border-t border-slate-200 text-[11px] font-mono text-slate-500 text-right tabular-nums">
                Стр. {p.pageNumber} PDF
                {isUrlRangeMode ? ` (каталог стр. ${p.pageNumber + 2})` : ''}
              </figcaption>
            </figure>
          ))}
      </div>
    </div>
  );
}
