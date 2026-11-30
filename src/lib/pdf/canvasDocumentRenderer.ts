import { jsPDF } from 'jspdf';
import { validatePdfBytes } from './validators';

const FONT_STACK =
  '"Noto Sans", "Noto Sans Devanagari", "DM Sans", system-ui, -apple-system, sans-serif';

interface PageCanvasBundle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const PAGE_DIMS_PT = {
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
};

const DPI_SCALE = 2; // 144 DPI crisp canvas output

function createPageCanvas(widthPt: number, heightPt: number): PageCanvasBundle {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPt * DPI_SCALE);
  canvas.height = Math.round(heightPt * DPI_SCALE);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize canvas for PDF rendering.');
  }
  ctx.scale(DPI_SCALE, DPI_SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPt, heightPt);
  return { canvas, ctx };
}

function buildPdfFromCanvases(
  pages: HTMLCanvasElement[],
  widthPt: number,
  heightPt: number,
  orientation: 'portrait' | 'landscape',
  onProgress?: (pct: number) => void
): Uint8Array {
  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: [widthPt, heightPt],
    compress: true,
  });

  pages.forEach((canvas, idx) => {
    if (idx > 0) {
      pdf.addPage([widthPt, heightPt], orientation);
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, widthPt, heightPt, undefined, 'FAST');
    canvas.width = 0;
    canvas.height = 0;
    onProgress?.(60 + Math.round(((idx + 1) / pages.length) * 38));
  });

  const arrayBuffer = pdf.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  validatePdfBytes(bytes);
  return bytes;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        // Handle single ultra-long word/token
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode embedded image.'));
    img.src = src;
  });
}

async function ensureFontsLoaded() {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failure and use fallback stack
    }
  }
}

export async function renderWordHtmlToPdf(
  html: string,
  options: {
    pageSize?: 'a4' | 'letter';
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  await ensureFontsLoaded();
  const base = PAGE_DIMS_PT[options.pageSize ?? 'a4'];
  const widthPt = base.w;
  const heightPt = base.h;
  const marginX = 48;
  const marginTop = 52;
  const marginBottom = 52;
  const contentWidth = widthPt - marginX * 2;
  const maxY = heightPt - marginBottom;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const pages: HTMLCanvasElement[] = [];
  let current = createPageCanvas(widthPt, heightPt);
  pages.push(current.canvas);
  let y = marginTop;

  const startNewPage = () => {
    current = createPageCanvas(widthPt, heightPt);
    pages.push(current.canvas);
    y = marginTop;
  };

  const drawTextBlock = (
    text: string,
    opts: {
      fontSize: number;
      fontWeight?: string;
      fontStyle?: string;
      color?: string;
      lineHeight?: number;
      indent?: number;
      spaceAfter?: number;
      bullet?: string;
    }
  ) => {
    const {
      fontSize,
      fontWeight = '400',
      fontStyle = 'normal',
      color = '#111827',
      lineHeight = fontSize * 1.48,
      indent = 0,
      spaceAfter = 6,
      bullet,
    } = opts;

    current.ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${FONT_STACK}`;
    current.ctx.fillStyle = color;
    current.ctx.textBaseline = 'top';

    const usableWidth = Math.max(80, contentWidth - indent);
    const lines = wrapTextLines(current.ctx, text, usableWidth);

    lines.forEach((line, idx) => {
      if (y + lineHeight > maxY) {
        startNewPage();
        current.ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${FONT_STACK}`;
        current.ctx.fillStyle = color;
        current.ctx.textBaseline = 'top';
      }
      if (idx === 0 && bullet) {
        current.ctx.fillText(bullet, marginX + Math.max(0, indent - 14), y);
      }
      current.ctx.fillText(line, marginX + indent, y);
      y += lineHeight;
    });

    y += spaceAfter;
  };

  const drawTable = (tableEl: Element) => {
    const rows = Array.from(tableEl.querySelectorAll('tr'));
    if (rows.length === 0) return;

    const maxCols = Math.max(
      1,
      ...rows.map((r) => r.querySelectorAll('th, td').length)
    );
    const colWidth = contentWidth / maxCols;
    const cellPadX = 6;
    const cellPadY = 5;
    const fontSize = 9.5;
    const lineHeight = 13.5;

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const cells = Array.from(rows[rIdx].querySelectorAll('th, td'));
      const isHeader = cells.some((c) => c.tagName.toLowerCase() === 'th') || rIdx === 0;

      current.ctx.font = `${isHeader ? '600' : '400'} ${fontSize}px ${FONT_STACK}`;
      const cellLines = cells.map((cell) =>
        wrapTextLines(current.ctx, (cell.textContent ?? '').trim(), Math.max(24, colWidth - cellPadX * 2))
      );
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowHeight = maxLines * lineHeight + cellPadY * 2;

      if (y + rowHeight > maxY) {
        startNewPage();
      }

      for (let cIdx = 0; cIdx < maxCols; cIdx++) {
        const x = marginX + cIdx * colWidth;
        current.ctx.fillStyle = isHeader ? '#f1f5f9' : rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
        current.ctx.fillRect(x, y, colWidth, rowHeight);

        current.ctx.strokeStyle = '#cbd5e1';
        current.ctx.lineWidth = 0.75;
        current.ctx.strokeRect(x, y, colWidth, rowHeight);

        const lines = cellLines[cIdx] ?? [''];
        current.ctx.font = `${isHeader ? '600' : '400'} ${fontSize}px ${FONT_STACK}`;
        current.ctx.fillStyle = '#0f172a';
        current.ctx.textBaseline = 'top';
        lines.forEach((line, lIdx) => {
          current.ctx.fillText(line, x + cellPadX, y + cellPadY + lIdx * lineHeight);
        });
      }

      y += rowHeight;
    }
    y += 10;
  };

  const processElement = async (el: Element): Promise<void> => {
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1') {
      y += 6;
      drawTextBlock((el.textContent ?? '').trim(), {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
        lineHeight: 24,
        spaceAfter: 8,
      });
      return;
    }
    if (tag === 'h2') {
      y += 5;
      drawTextBlock((el.textContent ?? '').trim(), {
        fontSize: 14.5,
        fontWeight: '700',
        color: '#0f172a',
        lineHeight: 20,
        spaceAfter: 6,
      });
      return;
    }
    if (tag === 'h3' || tag === 'h4') {
      y += 4;
      drawTextBlock((el.textContent ?? '').trim(), {
        fontSize: 12,
        fontWeight: '600',
        color: '#1e293b',
        lineHeight: 17,
        spaceAfter: 5,
      });
      return;
    }
    if (tag === 'table') {
      drawTable(el);
      return;
    }
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li');
      items.forEach((li, idx) => {
        const text = (li.textContent ?? '').trim();
        if (text) {
          drawTextBlock(text, {
            fontSize: 10.5,
            indent: 18,
            bullet: tag === 'ol' ? `${idx + 1}.` : '•',
            spaceAfter: 4,
          });
        }
      });
      y += 4;
      return;
    }
    if (tag === 'img') {
      const src = el.getAttribute('src');
      if (src && src.startsWith('data:image/')) {
        try {
          const img = await loadImageElement(src);
          const ratio = Math.min(1, contentWidth / img.naturalWidth, 320 / img.naturalHeight);
          const drawW = img.naturalWidth * ratio;
          const drawH = img.naturalHeight * ratio;
          if (y + drawH > maxY) {
            startNewPage();
          }
          current.ctx.drawImage(img, marginX, y, drawW, drawH);
          y += drawH + 10;
        } catch {
          // Skip broken inline image safely
        }
      }
      return;
    }
    if (tag === 'hr') {
      if (y + 14 > maxY) startNewPage();
      current.ctx.strokeStyle = '#cbd5e1';
      current.ctx.lineWidth = 0.75;
      current.ctx.beginPath();
      current.ctx.moveTo(marginX, y + 6);
      current.ctx.lineTo(widthPt - marginX, y + 6);
      current.ctx.stroke();
      y += 14;
      return;
    }

    // Paragraph or generic container: inspect for inline images first
    const imgs = Array.from(el.querySelectorAll('img'));
    const text = (el.textContent ?? '').trim();

    if (text) {
      const hasStrong = Boolean(el.querySelector('strong, b')) && el.children.length === 1;
      const hasEm = Boolean(el.querySelector('em, i')) && el.children.length === 1;
      drawTextBlock(text, {
        fontSize: 10.5,
        fontWeight: hasStrong ? '700' : '400',
        fontStyle: hasEm ? 'italic' : 'normal',
        spaceAfter: 6,
      });
    }

    for (const imgEl of imgs) {
      await processElement(imgEl);
    }
  };

  const children = Array.from(doc.body.children);
  if (children.length === 0) {
    const plainText = (doc.body.textContent ?? '').trim();
    if (!plainText) {
      throw new Error('The Word document contains no readable text or images.');
    }
    drawTextBlock(plainText, { fontSize: 10.5 });
  } else {
    for (let i = 0; i < children.length; i++) {
      await processElement(children[i]);
      options.onProgress?.(20 + Math.round(((i + 1) / children.length) * 40));
    }
  }

  // Stamp subtle page numbers in footer
  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = `400 8.5px ${FONT_STACK}`;
      ctx.fillStyle = '#64748b';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Page ${idx + 1} of ${pages.length}`, widthPt - marginX - 52, heightPt - 22);
    }
  });

  const bytes = buildPdfFromCanvases(pages, widthPt, heightPt, 'portrait', options.onProgress);
  return { bytes, pageCount: pages.length };
}

export interface SheetDataInput {
  name: string;
  rows: string[][];
}

export async function renderWorkbookToPdf(
  sheets: SheetDataInput[],
  options: {
    pageSize?: 'a4' | 'letter';
    orientation?: 'portrait' | 'landscape';
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  await ensureFontsLoaded();
  const base = PAGE_DIMS_PT[options.pageSize ?? 'a4'];
  const orientation = options.orientation ?? 'landscape';
  const widthPt = orientation === 'landscape' ? base.h : base.w;
  const heightPt = orientation === 'landscape' ? base.w : base.h;

  const marginX = 36;
  const marginTop = 44;
  const marginBottom = 38;
  const contentWidth = widthPt - marginX * 2;
  const maxY = heightPt - marginBottom;

  const pages: HTMLCanvasElement[] = [];
  let current: PageCanvasBundle | null = null;
  let y = marginTop;

  const startNewPage = (sheetTitle: string) => {
    current = createPageCanvas(widthPt, heightPt);
    pages.push(current.canvas);
    y = marginTop;

    current.ctx.font = `700 12px ${FONT_STACK}`;
    current.ctx.fillStyle = '#0f172a';
    current.ctx.textBaseline = 'top';
    current.ctx.fillText(sheetTitle, marginX, 20);
  };

  for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
    const sheet = sheets[sIdx];
    const nonEmptyRows = sheet.rows.filter((r) => r.some((cell) => cell.trim() !== ''));
    if (nonEmptyRows.length === 0) continue;

    const colCount = Math.max(1, ...nonEmptyRows.map((r) => r.length));
    // Measure natural column widths and scale proportionally to fit page width
    const probeCanvas = document.createElement('canvas');
    const probeCtx = probeCanvas.getContext('2d')!;
    probeCtx.font = `400 8.5px ${FONT_STACK}`;

    const desiredWidths = new Array(colCount).fill(48);
    const sampleLimit = Math.min(nonEmptyRows.length, 60);
    for (let r = 0; r < sampleLimit; r++) {
      for (let c = 0; c < colCount; c++) {
        const val = nonEmptyRows[r][c] ?? '';
        const w = Math.min(220, Math.max(44, probeCtx.measureText(val).width + 14));
        if (w > desiredWidths[c]) desiredWidths[c] = w;
      }
    }
    const totalDesired = desiredWidths.reduce((a, b) => a + b, 0);
    const colWidths = desiredWidths.map((w) => (w / totalDesired) * contentWidth);

    startNewPage(`Sheet: ${sheet.name}`);
    const fontSize = colCount > 10 ? 7.5 : 8.5;
    const lineHeight = fontSize * 1.38;
    const padX = 4;
    const padY = 4;

    const headerRow = nonEmptyRows[0] ?? [];

    const drawRow = (row: string[], isHeader: boolean, zebra: boolean) => {
      if (!current) return;
      const ctx = current.ctx;
      ctx.font = `${isHeader ? '600' : '400'} ${fontSize}px ${FONT_STACK}`;

      const wrappedCells = colWidths.map((cw, cIdx) =>
        wrapTextLines(ctx, row[cIdx] ?? '', Math.max(16, cw - padX * 2))
      );
      const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
      const rowH = maxLines * lineHeight + padY * 2;

      if (y + rowH > maxY) {
        startNewPage(`Sheet: ${sheet.name} (cont.)`);
        if (!isHeader && headerRow.length > 0) {
          drawRow(headerRow, true, false);
        }
      }

      const activeCtx = current!.ctx;
      let cursorX = marginX;
      for (let cIdx = 0; cIdx < colCount; cIdx++) {
        const cw = colWidths[cIdx];
        activeCtx.fillStyle = isHeader ? '#e2e8f0' : zebra ? '#f8fafc' : '#ffffff';
        activeCtx.fillRect(cursorX, y, cw, rowH);

        activeCtx.strokeStyle = '#cbd5e1';
        activeCtx.lineWidth = 0.6;
        activeCtx.strokeRect(cursorX, y, cw, rowH);

        activeCtx.font = `${isHeader ? '600' : '400'} ${fontSize}px ${FONT_STACK}`;
        activeCtx.fillStyle = '#0f172a';
        activeCtx.textBaseline = 'top';
        const lines = wrappedCells[cIdx];
        lines.forEach((line, lIdx) => {
          activeCtx.fillText(line, cursorX + padX, y + padY + lIdx * lineHeight);
        });
        cursorX += cw;
      }

      y += rowH;
    };

    for (let rIdx = 0; rIdx < nonEmptyRows.length; rIdx++) {
      drawRow(nonEmptyRows[rIdx], rIdx === 0, rIdx % 2 === 1);
    }

    options.onProgress?.(15 + Math.round(((sIdx + 1) / sheets.length) * 45));
  }

  if (pages.length === 0) {
    throw new Error('The spreadsheet contains no readable rows or cells.');
  }

  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = `400 8px ${FONT_STACK}`;
      ctx.fillStyle = '#64748b';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Page ${idx + 1} of ${pages.length}`, widthPt - marginX - 50, heightPt - 14);
    }
  });

  const bytes = buildPdfFromCanvases(pages, widthPt, heightPt, orientation, options.onProgress);
  return { bytes, pageCount: pages.length };
}
