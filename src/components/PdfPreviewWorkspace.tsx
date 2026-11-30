import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  disposePdfJsDocument,
  extractPdfMetadata,
  loadPdfJsDocument,
  type PdfDocumentMetadata,
} from '../lib/pdf/pdfjs';
import { formatBytes, normalizePdfError } from '../lib/pdf/validators';

interface PdfPreviewWorkspaceProps {
  file: File;
}

export function PdfPreviewWorkspace({ file }: PdfPreviewWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [metadata, setMetadata] = useState<PdfDocumentMetadata | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [viewRotation, setViewRotation] = useState(0);
  const [pageText, setPageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    setLoading(true);
    setError(null);
    setPageNumber(1);
    setViewRotation(0);

    (async () => {
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const [doc, meta] = await Promise.all([
          loadPdfJsDocument(buf),
          extractPdfMetadata(buf),
        ]);
        if (!active) {
          await disposePdfJsDocument(doc);
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setMetadata(meta);
      } catch (err) {
        if (active) {
          setError(normalizePdfError(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (loadedDoc) {
        void disposePdfJsDocument(loadedDoc);
      }
    };
  }, [file]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({
          scale: zoom,
          rotation: (page.rotate + viewRotation) % 360,
        });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const textContent = await page.getTextContent();
        if (!cancelled) {
          const text = textContent.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          setPageText(text);
        }
        page.cleanup();
      } catch (err) {
        if (!cancelled) {
          setError(normalizePdfError(err));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, zoom, viewRotation]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-600 dark:text-slate-400">
        Loading PDF preview...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-5 flex items-start gap-3 text-sm text-red-800 dark:text-red-300"
      >
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Unable to preview PDF</p>
          <p className="mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const totalPages = metadata?.pageCount ?? 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Viewer Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-slate-700 dark:text-slate-300 px-2">
              Page {pageNumber} / {totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
              aria-label="Zoom out"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-slate-700 dark:text-slate-300 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
              aria-label="Zoom in"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewRotation((r) => (r + 90) % 360)}
              aria-label="Rotate preview 90 degrees"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 bg-slate-100 dark:bg-slate-950 overflow-auto max-h-[680px] flex justify-center">
          <canvas
            ref={canvasRef}
            className="shadow-md border border-slate-200 dark:border-slate-800 bg-white max-w-full h-auto"
          />
        </div>
      </div>

      {/* Metadata & Extracted Page Text */}
      <div className="lg:col-span-4 space-y-5">
        {metadata && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Document Metadata
            </h3>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Title</dt>
                <dd className="text-slate-900 dark:text-slate-100 font-medium text-right truncate max-w-[180px]">
                  {metadata.title}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Author</dt>
                <dd className="text-slate-900 dark:text-slate-100 text-right truncate max-w-[180px]">
                  {metadata.author}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Pages</dt>
                <dd className="text-slate-900 dark:text-slate-100 font-mono">{metadata.pageCount}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">File Size</dt>
                <dd className="text-slate-900 dark:text-slate-100 font-mono">
                  {formatBytes(file.size)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">PDF Version</dt>
                <dd className="text-slate-900 dark:text-slate-100 font-mono">{metadata.pdfVersion}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Creator</dt>
                <dd className="text-slate-900 dark:text-slate-100 text-right truncate max-w-[180px]">
                  {metadata.creator}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Extracted Text (Page {pageNumber})
            </h3>
            <button
              type="button"
              disabled={!pageText}
              onClick={async () => {
                await navigator.clipboard.writeText(pageText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            {pageText || 'No selectable text detected on this page (it may be a scanned image).'}
          </div>
        </div>
      </div>
    </div>
  );
}
