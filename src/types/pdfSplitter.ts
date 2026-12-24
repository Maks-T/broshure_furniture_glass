export interface PdfSectionDefinition {
  id: string;
  name: string;
  title: string;
  start: number;
  end: number;
  linkedSku?: string;
  categoryHint?: string;
  skusOnPages?: string[];
}

export interface PdfSplitterConfigJson {
  input?: string;
  output?: string;
  offset?: number;
  sections: Array<{
    name: string;
    start: number;
    end: number;
    sku?: string;
    category?: string;
  }>;
}

export interface SplitPdfSlice {
  id: string;
  rawName: string;
  fileName: string;
  title: string;
  bookStart: number;
  bookEnd: number;
  pdfStart: number;
  pdfEnd: number;
  pageCount: number;
  linkedSku?: string;
  categoryHint?: string;
  skusOnPages?: string[];
  status: 'ok' | 'skipped';
  skipReason?: string;
  sourceUrl?: string;
  pdfBytes?: Uint8Array;
  blobUrl?: string;
  sizeBytes?: number;
}
