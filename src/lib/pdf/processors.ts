import { Document, HeadingLevel, ImageRun, Packer, PageBreak, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { degrees, PDFDocument } from 'pdf-lib';
import * as XLSX from 'xlsx';
import type { ConversionResult, GeneratedOutputFile } from '../../types/pdf';
import { renderWorkbookToPdf, renderWordHtmlToPdf, type SheetDataInput } from './canvasDocumentRenderer';
import { disposePdfJsDocument, loadPdfJsDocument, renderPdfPageToCanvas } from './pdfjs';
import {
  formatBytes,
  parsePageRangeGroups,
  stripExtension,
  validateDocxBlob,
  validatePdfBytes,
} from './validators';

export type ProgressCallback = (percent: number, stage?: string) => void;

function makePdfBlob(bytes: Uint8Array): Blob {
  validatePdfBytes(bytes);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}

async function fileToUint8Array(file: File): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}

async function convertImageFileToPngOrJpgBytes(
  file: File
): Promise<{ bytes: Uint8Array; kind: 'jpg' | 'png' }> {
  const nameLower = file.name.toLowerCase();
  const raw = await fileToUint8Array(file);

  if (nameLower.endsWith('.jpg') || nameLower.endsWith('.jpeg') || file.type === 'image/jpeg') {
    return { bytes: raw, kind: 'jpg' };
  }
  if (nameLower.endsWith('.png') || file.type === 'image/png') {
    return { bytes: raw, kind: 'png' };
  }

  // Convert WebP (or other browser-decodable image) losslessly to PNG via Canvas2D
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode image "${file.name}".`));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))), 'image/png');
    });
    canvas.width = 0;
    canvas.height = 0;
    return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), kind: 'png' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// 1. IMAGE TO PDF
export async function processImageToPdf(
  files: File[],
  options: {
    pageSize: 'fit' | 'a4' | 'letter';
    orientation: 'auto' | 'portrait' | 'landscape';
    marginPt: number;
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(5, 'Initializing PDF document');
  const pdfDoc = await PDFDocument.create();
  const totalInputSize = files.reduce((acc, f) => acc + f.size, 0);

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(
      10 + Math.round((i / files.length) * 80),
      `Embedding image ${i + 1} of ${files.length}`
    );

    const { bytes, kind } = await convertImageFileToPngOrJpgBytes(file);
    const embedded =
      kind === 'jpg' ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);

    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW = imgW + options.marginPt * 2;
    let pageH = imgH + options.marginPt * 2;

    if (options.pageSize !== 'fit') {
      const baseW = options.pageSize === 'a4' ? 595.28 : 612;
      const baseH = options.pageSize === 'a4' ? 841.89 : 792;
      const isLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? baseH : baseW;
      pageH = isLandscape ? baseW : baseH;
    } else if (options.orientation !== 'auto') {
      const wantLandscape = options.orientation === 'landscape';
      if ((wantLandscape && pageW < pageH) || (!wantLandscape && pageW > pageH)) {
        [pageW, pageH] = [pageH, pageW];
      }
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const availW = Math.max(20, pageW - options.marginPt * 2);
    const availH = Math.max(20, pageH - options.marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
  }

  onProgress?.(94, 'Finalizing PDF');
  const outBytes = await pdfDoc.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);
  const outName =
    files.length === 1 ? `${stripExtension(files[0].name)}.pdf` : 'images-combined.pdf';

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: outName,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Converted ${files.length} image${files.length > 1 ? 's' : ''} into a ${files.length}-page PDF.`,
    originalSize: totalInputSize,
    outputSize: blob.size,
    pageCount: files.length,
  };
}

// 2 & 3. PDF TO JPG / PDF TO PNG
export async function processPdfToImages(
  file: File,
  format: 'jpg' | 'png',
  options: {
    scale: number;
    quality: number;
    pageRange: string;
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(5, 'Opening PDF');
  const bytes = await fileToUint8Array(file);
  const doc = await loadPdfJsDocument(bytes);

  try {
    const totalPages = doc.numPages;
    let targetPages: number[];
    if (options.pageRange.trim()) {
      const groups = parsePageRangeGroups(options.pageRange, totalPages);
      const unique = new Set<number>();
      groups.flat().forEach((p) => unique.add(p));
      targetPages = Array.from(unique).sort((a, b) => a - b);
    } else {
      targetPages = Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const baseName = stripExtension(file.name);
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const outputs: GeneratedOutputFile[] = [];

    for (let idx = 0; idx < targetPages.length; idx++) {
      const pageNum = targetPages[idx];
      onProgress?.(
        10 + Math.round((idx / targetPages.length) * 75),
        `Rendering page ${pageNum} of ${totalPages}`
      );
      const page = await doc.getPage(pageNum);
      const canvas = await renderPdfPageToCanvas(page, options.scale, '#ffffff');
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to encode page ${pageNum}.`))),
          mimeType,
          format === 'jpg' ? options.quality : undefined
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const previewUrl = URL.createObjectURL(blob);
      outputs.push({
        name: `${baseName}_page-${String(pageNum).padStart(2, '0')}.${ext}`,
        blob,
        size: blob.size,
        mimeType,
        previewUrl,
      });
    }

    let primaryFile: GeneratedOutputFile;
    if (outputs.length === 1) {
      primaryFile = outputs[0];
    } else {
      onProgress?.(90, 'Creating ZIP archive');
      const zip = new JSZip();
      for (const item of outputs) {
        zip.file(item.name, item.blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      primaryFile = {
        name: `${baseName}-${ext}-pages.zip`,
        blob: zipBlob,
        size: zipBlob.size,
        mimeType: 'application/zip',
      };
    }

    onProgress?.(100, 'Done');
    return {
      primaryFile,
      individualFiles: outputs,
      summary: `Exported ${outputs.length} ${format.toUpperCase()} image${outputs.length > 1 ? 's' : ''} from ${totalPages} PDF page${totalPages > 1 ? 's' : ''}.`,
      originalSize: file.size,
      outputSize: primaryFile.size,
      pageCount: outputs.length,
    };
  } finally {
    await disposePdfJsDocument(doc);
  }
}

// 4. WORD TO PDF (.docx)
export async function processWordToPdf(
  file: File,
  options: { pageSize: 'a4' | 'letter' },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(8, 'Reading Word document');
  const buffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer });

  if (!result.value || !result.value.trim()) {
    throw new Error('The uploaded .docx file appears to contain no extractable content.');
  }

  onProgress?.(20, 'Laying out pages and typography');
  const { bytes, pageCount } = await renderWordHtmlToPdf(result.value, {
    pageSize: options.pageSize,
    onProgress: (pct) => onProgress?.(pct, 'Rendering pages to PDF'),
  });

  const blob = makePdfBlob(bytes);
  const warnings = result.messages
    .filter((m) => m.type === 'warning')
    .slice(0, 3)
    .map((m) => m.message);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Converted "${file.name}" into a ${pageCount}-page PDF.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

// 5. PDF TO WORD (.docx) with coordinate text grouping + optional OCR for scanned pages
export async function processPdfToWord(
  file: File,
  options: { enableOcr: boolean; ocrLang: 'eng' | 'eng+hin' },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(5, 'Reading PDF structure');
  const bytes = await fileToUint8Array(file);
  const doc = await loadPdfJsDocument(bytes);

  const children: Paragraph[] = [];
  const warnings: string[] = [];
  let scannedPageCount = 0;
  let ocrWorker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | null = null;

  try {
    const totalPages = doc.numPages;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.(
        10 + Math.round(((pageNum - 1) / totalPages) * 75),
        `Extracting text from page ${pageNum} of ${totalPages}`
      );

      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();

      interface PositionedItem {
        str: string;
        x: number;
        y: number;
        fontSize: number;
      }

      const items: PositionedItem[] = [];
      for (const raw of textContent.items) {
        if ('str' in raw && raw.str.trim().length > 0) {
          const transform = raw.transform as number[];
          const fontSize = Math.max(8, Math.hypot(transform[0], transform[1]) || 11);
          items.push({
            str: raw.str,
            x: transform[4] ?? 0,
            y: transform[5] ?? 0,
            fontSize,
          });
        }
      }

      const extractedCharCount = items.reduce((acc, it) => acc + it.str.trim().length, 0);

      if (extractedCharCount < 12) {
        scannedPageCount++;
        if (options.enableOcr) {
          onProgress?.(
            10 + Math.round(((pageNum - 1) / totalPages) * 75),
            `Running OCR on scanned page ${pageNum}...`
          );
          try {
            if (!ocrWorker) {
              const { createWorker } = await import('tesseract.js');
              ocrWorker = await createWorker(options.ocrLang);
            }
            const canvas = await renderPdfPageToCanvas(page, 2.0, '#ffffff');
            const ocrRes = await ocrWorker.recognize(canvas);
            canvas.width = 0;
            canvas.height = 0;

            const ocrLines = ocrRes.data.text
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean);

            if (ocrLines.length > 0) {
              ocrLines.forEach((line) => {
                children.push(
                  new Paragraph({
                    children: [new TextRun({ text: line, size: 22 })],
                    spacing: { after: 120 },
                  })
                );
              });
            } else {
              warnings.push(`Page ${pageNum}: OCR detected no readable text.`);
            }
          } catch {
            // Fallback to embedding page image if OCR fails offline
            const canvas = await renderPdfPageToCanvas(page, 1.5, '#ffffff');
            const pngBlob = await new Promise<Blob>((res, rej) =>
              canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG error'))), 'image/png')
            );
            const imgBuf = new Uint8Array(await pngBlob.arrayBuffer());
            const ratio = Math.min(1, 560 / canvas.width);
            children.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: imgBuf,
                    transformation: {
                      width: Math.round(canvas.width * ratio),
                      height: Math.round(canvas.height * ratio),
                    },
                    type: 'png',
                  }),
                ],
              })
            );
            canvas.width = 0;
            canvas.height = 0;
            warnings.push(
              `Page ${pageNum}: OCR unavailable offline; embedded page image instead.`
            );
          }
        } else {
          // Embed scanned page image cleanly so output isn't empty
          const canvas = await renderPdfPageToCanvas(page, 1.6, '#ffffff');
          const pngBlob = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG error'))), 'image/png')
          );
          const imgBuf = new Uint8Array(await pngBlob.arrayBuffer());
          const ratio = Math.min(1, 560 / canvas.width);
          children.push(
            new Paragraph({
              children: [
                new ImageRun({
                  data: imgBuf,
                  transformation: {
                    width: Math.round(canvas.width * ratio),
                    height: Math.round(canvas.height * ratio),
                  },
                  type: 'png',
                }),
              ],
            })
          );
          canvas.width = 0;
          canvas.height = 0;
        }
      } else {
        // Group items by Y coordinate (top-to-bottom in PDF space = descending Y)
        items.sort((a, b) => b.y - a.y || a.x - b.x);

        const lines: { y: number; fontSize: number; text: string }[] = [];
        for (const item of items) {
          const last = lines[lines.length - 1];
          if (last && Math.abs(last.y - item.y) <= Math.max(4, item.fontSize * 0.45)) {
            last.text += ` ${item.str}`;
            last.fontSize = Math.max(last.fontSize, item.fontSize);
          } else {
            lines.push({ y: item.y, fontSize: item.fontSize, text: item.str });
          }
        }

        const sizes = lines.map((l) => l.fontSize).sort((a, b) => a - b);
        const medianSize = sizes[Math.floor(sizes.length / 2)] || 11;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const text = line.text.replace(/\s+/g, ' ').trim();
          if (!text) continue;

          if (line.fontSize >= medianSize * 1.45 && text.length < 140) {
            children.push(
              new Paragraph({
                text,
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 180, after: 120 },
              })
            );
          } else if (line.fontSize >= medianSize * 1.2 && text.length < 160) {
            children.push(
              new Paragraph({
                text,
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 140, after: 100 },
              })
            );
          } else {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text,
                    size: Math.round(Math.min(28, Math.max(18, line.fontSize * 2))),
                  }),
                ],
                spacing: { after: 110 },
              })
            );
          }
        }
      }

      if (pageNum < totalPages) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      page.cleanup();
    }

    if (scannedPageCount > 0 && !options.enableOcr) {
      warnings.push(
        `${scannedPageCount} scanned/image page${scannedPageCount > 1 ? 's were' : ' was'} embedded as images. Enable OCR mode above to extract editable text from scanned pages.`
      );
    }

    onProgress?.(90, 'Building Word (.docx) document');
    const docxDoc = new Document({
      sections: [
        {
          properties: {},
          children:
            children.length > 0
              ? children
              : [new Paragraph({ text: 'No extractable text found in document.' })],
        },
      ],
    });

    const blob = await Packer.toBlob(docxDoc);
    validateDocxBlob(blob);

    onProgress?.(100, 'Done');
    return {
      primaryFile: {
        name: `${stripExtension(file.name)}.docx`,
        blob,
        size: blob.size,
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
      summary: `Converted ${totalPages} PDF page${totalPages > 1 ? 's' : ''} to Word (.docx). Complex multi-column layouts may require minor adjustments.`,
      originalSize: file.size,
      outputSize: blob.size,
      pageCount: totalPages,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => undefined);
    }
    await disposePdfJsDocument(doc);
  }
}

// 6. EXCEL TO PDF
export async function processExcelToPdf(
  file: File,
  options: {
    pageSize: 'a4' | 'letter';
    orientation: 'portrait' | 'landscape';
    sheetScope: 'all' | 'first';
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(10, 'Parsing spreadsheet');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
  });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('This workbook contains no worksheets.');
  }

  const targetNames =
    options.sheetScope === 'first' ? [workbook.SheetNames[0]] : workbook.SheetNames;

  const sheets: SheetDataInput[] = targetNames.map((name) => {
    const ws = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, {
      header: 1,
      raw: false,
      defval: '',
    });
    return {
      name,
      rows: rows.map((row) => row.map((cell) => (cell == null ? '' : String(cell)))),
    };
  });

  onProgress?.(20, 'Rendering spreadsheet tables');
  const { bytes, pageCount } = await renderWorkbookToPdf(sheets, {
    pageSize: options.pageSize,
    orientation: options.orientation,
    onProgress: (pct) => onProgress?.(pct, 'Generating paginated PDF'),
  });

  const blob = makePdfBlob(bytes);
  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Converted ${sheets.length} worksheet${sheets.length > 1 ? 's' : ''} into a ${pageCount}-page PDF.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount,
  };
}

// 7. MERGE PDF
export async function processMergePdfs(
  files: File[],
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  if (files.length < 2) {
    throw new Error('Please upload at least 2 PDF files to merge.');
  }

  onProgress?.(5, 'Creating merged document');
  const merged = await PDFDocument.create();
  let totalInputSize = 0;
  let totalPages = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    totalInputSize += file.size;
    onProgress?.(
      10 + Math.round((i / files.length) * 80),
      `Merging "${file.name}" (${i + 1}/${files.length})`
    );
    const bytes = await fileToUint8Array(file);
    const srcDoc = await PDFDocument.load(bytes);
    const pageIndices = srcDoc.getPageIndices();
    const copied = await merged.copyPages(srcDoc, pageIndices);
    copied.forEach((p) => merged.addPage(p));
    totalPages += pageIndices.length;
  }

  onProgress?.(94, 'Saving merged PDF');
  const outBytes = await merged.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: 'merged-document.pdf',
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Merged ${files.length} PDF files (${totalPages} total pages) in exact order.`,
    originalSize: totalInputSize,
    outputSize: blob.size,
    pageCount: totalPages,
  };
}

// 8. SPLIT PDF
export async function processSplitPdf(
  file: File,
  options: {
    mode: 'ranges' | 'every-n';
    rangeInput: string;
    everyN: number;
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(10, 'Loading source PDF');
  const bytes = await fileToUint8Array(file);
  const srcDoc = await PDFDocument.load(bytes);
  const totalPages = srcDoc.getPageCount();

  let groups: number[][];
  if (options.mode === 'ranges') {
    groups = parsePageRangeGroups(options.rangeInput, totalPages);
  } else {
    const step = Math.max(1, Math.floor(options.everyN));
    groups = [];
    for (let start = 1; start <= totalPages; start += step) {
      const group: number[] = [];
      for (let p = start; p < start + step && p <= totalPages; p++) {
        group.push(p);
      }
      groups.push(group);
    }
  }

  const baseName = stripExtension(file.name);
  const outputs: GeneratedOutputFile[] = [];

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    onProgress?.(
      15 + Math.round((i / groups.length) * 70),
      `Building split part ${i + 1} of ${groups.length}`
    );
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(
      srcDoc,
      group.map((p) => p - 1)
    );
    copied.forEach((p) => outDoc.addPage(p));
    const partBytes = await outDoc.save({ useObjectStreams: true });
    const partBlob = makePdfBlob(partBytes);

    const label =
      group.length === 1
        ? `page-${group[0]}`
        : `pages-${group[0]}-to-${group[group.length - 1]}`;

    outputs.push({
      name: `${baseName}_${label}.pdf`,
      blob: partBlob,
      size: partBlob.size,
      mimeType: 'application/pdf',
    });
  }

  let primaryFile: GeneratedOutputFile;
  if (outputs.length === 1) {
    primaryFile = outputs[0];
  } else {
    onProgress?.(90, 'Bundling ZIP archive');
    const zip = new JSZip();
    outputs.forEach((f) => zip.file(f.name, f.blob));
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    primaryFile = {
      name: `${baseName}-split.zip`,
      blob: zipBlob,
      size: zipBlob.size,
      mimeType: 'application/zip',
    };
  }

  onProgress?.(100, 'Done');
  return {
    primaryFile,
    individualFiles: outputs,
    summary: `Split ${totalPages}-page PDF into ${outputs.length} PDF file${outputs.length > 1 ? 's' : ''}.`,
    originalSize: file.size,
    outputSize: primaryFile.size,
    pageCount: outputs.length,
  };
}

// 9. ROTATE PDF
export async function processRotatePdf(
  file: File,
  rotationsByPage: Record<number, number>,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(15, 'Loading PDF pages');
  const bytes = await fileToUint8Array(file);
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();

  pages.forEach((page, idx) => {
    const delta = rotationsByPage[idx + 1] ?? 0;
    if (delta !== 0) {
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + delta + 360) % 360));
    }
    onProgress?.(20 + Math.round(((idx + 1) / pages.length) * 65), 'Applying rotations');
  });

  onProgress?.(92, 'Saving rotated PDF');
  const outBytes = await doc.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}-rotated.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Saved ${pages.length}-page PDF with updated page orientations.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount: pages.length,
  };
}

// 10. DELETE PDF PAGES
export async function processDeletePdfPages(
  file: File,
  pagesToDelete: number[],
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(15, 'Loading PDF');
  const bytes = await fileToUint8Array(file);
  const srcDoc = await PDFDocument.load(bytes);
  const totalPages = srcDoc.getPageCount();
  const deleteSet = new Set(pagesToDelete);

  const keepIndices: number[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (!deleteSet.has(p)) keepIndices.push(p - 1);
  }

  if (keepIndices.length === 0) {
    throw new Error('Cannot delete every page. At least 1 page must remain in the output PDF.');
  }
  if (keepIndices.length === totalPages) {
    throw new Error('Select at least 1 page to delete before converting.');
  }

  onProgress?.(55, 'Removing selected pages');
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, keepIndices);
  copied.forEach((p) => outDoc.addPage(p));

  onProgress?.(90, 'Saving trimmed PDF');
  const outBytes = await outDoc.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}-edited.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Removed ${totalPages - keepIndices.length} page${totalPages - keepIndices.length > 1 ? 's' : ''}; ${keepIndices.length} page${keepIndices.length > 1 ? 's' : ''} remaining.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount: keepIndices.length,
  };
}

// 11. REORDER PDF PAGES
export async function processReorderPdfPages(
  file: File,
  newOrderOneBased: number[],
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(15, 'Loading PDF');
  const bytes = await fileToUint8Array(file);
  const srcDoc = await PDFDocument.load(bytes);
  const totalPages = srcDoc.getPageCount();

  if (newOrderOneBased.length !== totalPages) {
    throw new Error('Page order list does not match total page count.');
  }

  onProgress?.(55, 'Reordering pages');
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(
    srcDoc,
    newOrderOneBased.map((p) => p - 1)
  );
  copied.forEach((p) => outDoc.addPage(p));

  onProgress?.(90, 'Saving reordered PDF');
  const outBytes = await outDoc.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}-reordered.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Reorganized ${totalPages} pages into custom order.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount: totalPages,
  };
}

// 12. COMPRESS PDF
export async function processCompressPdf(
  file: File,
  level: 'lossless' | 'medium' | 'strong',
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.(10, 'Analyzing PDF structure');
  const bytes = await fileToUint8Array(file);

  if (level === 'lossless') {
    const doc = await PDFDocument.load(bytes);
    doc.setTitle('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('PaperPress PDF');
    onProgress?.(70, 'Compressing object streams');
    const outBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    const blob = makePdfBlob(outBytes);
    const savedPct = Math.round(((file.size - blob.size) / file.size) * 100);
    const warnings =
      blob.size >= file.size
        ? [
            'This PDF is already compact at the stream level. Try Medium or Strong compression to downsample embedded images.',
          ]
        : undefined;

    onProgress?.(100, 'Done');
    return {
      primaryFile: {
        name: `${stripExtension(file.name)}-compressed.pdf`,
        blob,
        size: blob.size,
        mimeType: 'application/pdf',
      },
      summary:
        savedPct > 0
          ? `Lossless compression reduced size by ${savedPct}% (${formatBytes(file.size)} → ${formatBytes(blob.size)}).`
          : `Lossless optimization completed (${formatBytes(blob.size)}).`,
      originalSize: file.size,
      outputSize: blob.size,
      pageCount: doc.getPageCount(),
      warnings,
    };
  }

  // Medium (1.5x ~ 108 DPI, q=0.76) or Strong (1.15x ~ 82 DPI, q=0.60)
  const scale = level === 'medium' ? 1.5 : 1.15;
  const quality = level === 'medium' ? 0.76 : 0.6;
  const srcPdfJs = await loadPdfJsDocument(bytes);

  try {
    const outDoc = await PDFDocument.create();
    const totalPages = srcPdfJs.numPages;

    for (let p = 1; p <= totalPages; p++) {
      onProgress?.(
        15 + Math.round(((p - 1) / totalPages) * 75),
        `Optimizing page ${p} of ${totalPages}`
      );
      const page = await srcPdfJs.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, scale, '#ffffff');
      const jpegBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to compress page ${p}.`))),
          'image/jpeg',
          quality
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const jpgBytes = new Uint8Array(await jpegBlob.arrayBuffer());
      const embedded = await outDoc.embedJpg(jpgBytes);
      const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height,
      });
    }

    onProgress?.(94, 'Finalizing compressed PDF');
    const outBytes = await outDoc.save({ useObjectStreams: true });
    const blob = makePdfBlob(outBytes);
    const savedPct = Math.round(((file.size - blob.size) / file.size) * 100);
    const warnings =
      blob.size >= file.size
        ? [
            'This text-heavy PDF was already smaller than rasterized page images. Use Lossless mode to keep it compact.',
          ]
        : undefined;

    onProgress?.(100, 'Done');
    return {
      primaryFile: {
        name: `${stripExtension(file.name)}-compressed.pdf`,
        blob,
        size: blob.size,
        mimeType: 'application/pdf',
      },
      summary:
        savedPct > 0
          ? `Reduced file size by ${savedPct}% (${formatBytes(file.size)} → ${formatBytes(blob.size)}).`
          : `Compression completed (${formatBytes(file.size)} → ${formatBytes(blob.size)}).`,
      originalSize: file.size,
      outputSize: blob.size,
      pageCount: totalPages,
      warnings,
    };
  } finally {
    await disposePdfJsDocument(srcPdfJs);
  }
}

// 14. PROTECT PDF WITH PASSWORD
export async function processProtectPdf(
  file: File,
  options: {
    userPassword: string;
    ownerPassword: string;
    allowPrint: boolean;
    allowCopy: boolean;
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  if (!options.userPassword) {
    throw new Error('Please enter a password to protect the PDF.');
  }

  onProgress?.(8, 'Reading PDF pages');
  const bytes = await fileToUint8Array(file);
  const srcPdfJs = await loadPdfJsDocument(bytes);

  try {
    const totalPages = srcPdfJs.numPages;
    const permissions: ('print' | 'modify' | 'copy' | 'annot-forms')[] = [];
    if (options.allowPrint) permissions.push('print');
    if (options.allowCopy) permissions.push('copy');

    let pdf: jsPDF | null = null;

    for (let p = 1; p <= totalPages; p++) {
      onProgress?.(
        12 + Math.round(((p - 1) / totalPages) * 78),
        `Encrypting page ${p} of ${totalPages}`
      );
      const page = await srcPdfJs.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const orientation = baseVp.width > baseVp.height ? 'landscape' : 'portrait';
      const canvas = await renderPdfPageToCanvas(page, 2.0, '#ffffff');
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      if (!pdf) {
        pdf = new jsPDF({
          orientation,
          unit: 'pt',
          format: [baseVp.width, baseVp.height],
          compress: true,
          encryption: {
            userPassword: options.userPassword,
            ownerPassword: options.ownerPassword || options.userPassword,
            userPermissions: permissions,
          },
        });
      } else {
        pdf.addPage([baseVp.width, baseVp.height], orientation);
      }

      pdf.addImage(imgData, 'JPEG', 0, 0, baseVp.width, baseVp.height, undefined, 'FAST');
    }

    if (!pdf) {
      throw new Error('Could not read any pages from this PDF.');
    }

    onProgress?.(94, 'Finalizing encrypted PDF');
    const outBytes = new Uint8Array(pdf.output('arraybuffer'));
    const blob = makePdfBlob(outBytes);

    onProgress?.(100, 'Done');
    return {
      primaryFile: {
        name: `${stripExtension(file.name)}-protected.pdf`,
        blob,
        size: blob.size,
        mimeType: 'application/pdf',
      },
      summary: `Protected ${totalPages}-page PDF with password encryption.`,
      originalSize: file.size,
      outputSize: blob.size,
      pageCount: totalPages,
    };
  } finally {
    await disposePdfJsDocument(srcPdfJs);
  }
}

// 15. UNLOCK PDF (Authorized files only)
export async function processUnlockPdf(
  file: File,
  options: {
    password: string;
    authorized: boolean;
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  if (!options.authorized) {
    throw new Error(
      'Please confirm that you own or are authorized to remove password protection from this PDF.'
    );
  }
  if (!options.password) {
    throw new Error('Please enter the current PDF password to unlock this file.');
  }

  onProgress?.(10, 'Verifying password');
  const bytes = await fileToUint8Array(file);
  const srcPdfJs = await loadPdfJsDocument(bytes, options.password);

  try {
    const totalPages = srcPdfJs.numPages;
    const outDoc = await PDFDocument.create();

    for (let p = 1; p <= totalPages; p++) {
      onProgress?.(
        15 + Math.round(((p - 1) / totalPages) * 75),
        `Exporting unlocked page ${p} of ${totalPages}`
      );
      const page = await srcPdfJs.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, 2.2, '#ffffff');
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to render page ${p}.`))),
          'image/png'
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const embedded = await outDoc.embedPng(pngBytes);
      const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height,
      });
    }

    onProgress?.(94, 'Saving unlocked PDF');
    const outBytes = await outDoc.save({ useObjectStreams: true });
    const blob = makePdfBlob(outBytes);

    onProgress?.(100, 'Done');
    return {
      primaryFile: {
        name: `${stripExtension(file.name)}-unlocked.pdf`,
        blob,
        size: blob.size,
        mimeType: 'application/pdf',
      },
      summary: `Password verified. Exported unlocked ${totalPages}-page PDF.`,
      originalSize: file.size,
      outputSize: blob.size,
      pageCount: totalPages,
    };
  } finally {
    await disposePdfJsDocument(srcPdfJs);
  }
}

// 16. ADD WATERMARK (Supports English + Hindi Devanagari via Canvas PNG stamp)
export async function processAddWatermark(
  file: File,
  options: {
    text: string;
    fontSize: number;
    opacity: number;
    rotationDeg: number;
    colorHex: string;
    position: 'center' | 'top' | 'bottom' | 'tiled';
  },
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  const text = options.text.trim();
  if (!text) {
    throw new Error('Please enter watermark text.');
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready.catch(() => undefined);
  }

  onProgress?.(10, 'Preparing watermark stamp');
  const bytes = await fileToUint8Array(file);
  const doc = await PDFDocument.load(bytes);

  // Render crisp high-DPI transparent PNG stamp so Hindi + English text renders accurately
  const scale = 3;
  const fontPx = Math.max(12, Math.min(120, options.fontSize));
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;
  const fontDecl = `700 ${fontPx * scale}px "Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif`;
  mCtx.font = fontDecl;
  const textWidth = Math.ceil(mCtx.measureText(text).width);
  const textHeight = Math.ceil(fontPx * scale * 1.45);

  const stampCanvas = document.createElement('canvas');
  stampCanvas.width = Math.max(40, textWidth + 32);
  stampCanvas.height = Math.max(40, textHeight + 24);
  const sCtx = stampCanvas.getContext('2d')!;
  sCtx.clearRect(0, 0, stampCanvas.width, stampCanvas.height);
  sCtx.font = fontDecl;
  sCtx.fillStyle = options.colorHex || '#dc2626';
  sCtx.globalAlpha = Math.max(0.05, Math.min(1, options.opacity));
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText(text, stampCanvas.width / 2, stampCanvas.height / 2);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    stampCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to create watermark stamp.'))),
      'image/png'
    );
  });
  stampCanvas.width = 0;
  stampCanvas.height = 0;

  const stampPng = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
  const stampW = stampPng.width / scale;
  const stampH = stampPng.height / scale;

  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const angleRad = (options.rotationDeg * Math.PI) / 180;

    const drawCenteredAt = (cx: number, cy: number) => {
      // Offset bottom-left of rotated rectangle so center lands at (cx, cy)
      const dx = -stampW / 2;
      const dy = -stampH / 2;
      const rotX = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
      const rotY = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);

      page.drawImage(stampPng, {
        x: cx + rotX,
        y: cy + rotY,
        width: stampW,
        height: stampH,
        rotate: degrees(options.rotationDeg),
      });
    };

    if (options.position === 'center') {
      drawCenteredAt(width / 2, height / 2);
    } else if (options.position === 'top') {
      drawCenteredAt(width / 2, height - Math.max(48, stampH));
    } else if (options.position === 'bottom') {
      drawCenteredAt(width / 2, Math.max(48, stampH));
    } else {
      // Tiled 2x3 grid
      const cols = 2;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ((c + 0.5) / cols) * width;
          const cy = ((r + 0.5) / rows) * height;
          drawCenteredAt(cx, cy);
        }
      }
    }

    onProgress?.(20 + Math.round(((idx + 1) / pages.length) * 70), 'Stamping watermark');
  });

  onProgress?.(94, 'Saving watermarked PDF');
  const outBytes = await doc.save({ useObjectStreams: true });
  const blob = makePdfBlob(outBytes);

  onProgress?.(100, 'Done');
  return {
    primaryFile: {
      name: `${stripExtension(file.name)}-watermarked.pdf`,
      blob,
      size: blob.size,
      mimeType: 'application/pdf',
    },
    summary: `Applied watermark "${text}" across ${pages.length} page${pages.length > 1 ? 's' : ''}.`,
    originalSize: file.size,
    outputSize: blob.size,
    pageCount: pages.length,
  };
}
