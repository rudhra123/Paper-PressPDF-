import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPagePreview {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  rotation: number;
}

export interface PdfDocumentMetadata {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  creator: string;
  producer: string;
  pdfVersion: string;
}

export async function loadPdfJsDocument(
  bytes: Uint8Array,
  password?: string
): Promise<pdfjsLib.PDFDocumentProxy> {
  // Always clone bytes before passing to PDF.js worker so original buffer isn't detached
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    password: password || undefined,
    useSystemFonts: true,
  });

  try {
    return await loadingTask.promise;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err) {
      const pdfErr = err as { name?: string; code?: number; message?: string };
      if (pdfErr.name === 'PasswordException') {
        if (pdfErr.code === 2) {
          throw new Error('Incorrect PDF password. Please check and try again.');
        }
        throw new Error('This PDF is password-protected.');
      }
      if (pdfErr.name === 'InvalidPDFException') {
        throw new Error('Corrupted or invalid PDF file.');
      }
    }
    throw err;
  }
}

export async function renderPdfPageToCanvas(
  page: pdfjsLib.PDFPageProxy,
  scale: number,
  backgroundColor = '#ffffff'
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Browser could not allocate a 2D canvas context.');
  }

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  return canvas;
}

export async function renderPdfThumbnails(
  bytes: Uint8Array,
  options?: {
    maxPages?: number;
    scale?: number;
    onProgress?: (pct: number) => void;
  }
): Promise<{ thumbnails: PdfPagePreview[]; totalPages: number }> {
  const doc = await loadPdfJsDocument(bytes);
  try {
    const totalPages = doc.numPages;
    const limit = options?.maxPages ? Math.min(totalPages, options.maxPages) : totalPages;
    const scale = options?.scale ?? 0.42;
    const thumbnails: PdfPagePreview[] = [];

    for (let p = 1; p <= limit; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale });
      const canvas = await renderPdfPageToCanvas(page, scale, '#ffffff');
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

      // Release canvas backing store promptly
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      thumbnails.push({
        pageNumber: p,
        dataUrl,
        width: viewport.width,
        height: viewport.height,
        rotation: page.rotate || 0,
      });

      options?.onProgress?.(Math.round((p / limit) * 100));
    }

    return { thumbnails, totalPages };
  } finally {
    await disposePdfJsDocument(doc);
  }
}

export async function disposePdfJsDocument(doc: pdfjsLib.PDFDocumentProxy): Promise<void> {
  try {
    await doc.cleanup();
    await doc.loadingTask.destroy();
  } catch {
    // Ignore cleanup errors
  }
}

export async function extractPdfMetadata(bytes: Uint8Array): Promise<PdfDocumentMetadata> {
  const doc = await loadPdfJsDocument(bytes);
  try {
    const meta = await doc.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as Record<string, unknown>;
    return {
      pageCount: doc.numPages,
      title: typeof info.Title === 'string' && info.Title.trim() ? info.Title.trim() : 'Untitled',
      author: typeof info.Author === 'string' && info.Author.trim() ? info.Author.trim() : '—',
      subject: typeof info.Subject === 'string' && info.Subject.trim() ? info.Subject.trim() : '—',
      creator: typeof info.Creator === 'string' && info.Creator.trim() ? info.Creator.trim() : '—',
      producer:
        typeof info.Producer === 'string' && info.Producer.trim() ? info.Producer.trim() : '—',
      pdfVersion:
        typeof info.PDFFormatVersion === 'string' && info.PDFFormatVersion.trim()
          ? info.PDFFormatVersion.trim()
          : '1.x',
    };
  } finally {
    await disposePdfJsDocument(doc);
  }
}
