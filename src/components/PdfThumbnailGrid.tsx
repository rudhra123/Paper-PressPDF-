import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCw, Trash2 } from 'lucide-react';
import { renderPdfThumbnails, type PdfPagePreview } from '../lib/pdf/pdfjs';
import { normalizePdfError } from '../lib/pdf/validators';

interface PdfThumbnailGridProps {
  file: File;
  mode: 'view' | 'rotate' | 'delete' | 'reorder';
  rotations?: Record<number, number>;
  deletedPages?: number[];
  pageOrder?: number[];
  onRotatePage?: (pageNum: number) => void;
  onToggleDeletePage?: (pageNum: number) => void;
  onMovePage?: (index: number, delta: -1 | 1) => void;
  onTotalPagesLoaded?: (total: number) => void;
}

export function PdfThumbnailGrid({
  file,
  mode,
  rotations = {},
  deletedPages = [],
  pageOrder,
  onRotatePage,
  onToggleDeletePage,
  onMovePage,
  onTotalPagesLoaded,
}: PdfThumbnailGridProps) {
  const [thumbnails, setThumbnails] = useState<PdfPagePreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setThumbnails([]);

    (async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const res = await renderPdfThumbnails(bytes, { maxPages: 60, scale: 0.35 });
        if (!active) return;
        setThumbnails(res.thumbnails);
        onTotalPagesLoaded?.(res.totalPages);
      } catch (err) {
        if (active) setError(normalizePdfError(err));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [file, onTotalPagesLoaded]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Generating page previews...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-800 dark:text-amber-300">
        {error}
      </div>
    );
  }

  const thumbMap = new Map(thumbnails.map((t) => [t.pageNumber, t]));
  const orderedList =
    mode === 'reorder' && pageOrder && pageOrder.length > 0
      ? pageOrder
          .map((pNum) => thumbMap.get(pNum))
          .filter((item): item is PdfPagePreview => Boolean(item))
      : thumbnails;

  const deletedSet = new Set(deletedPages);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {orderedList.map((thumb, idx) => {
        const isDeleted = deletedSet.has(thumb.pageNumber);
        const rot = rotations[thumb.pageNumber] ?? 0;

        return (
          <div
            key={`${thumb.pageNumber}-${idx}`}
            className={`rounded-xl border p-3 bg-white dark:bg-slate-900 flex flex-col items-center gap-2.5 transition-colors ${
              isDeleted
                ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30 opacity-75'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="w-full aspect-[3/4] bg-slate-100 dark:bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center p-2">
              <img
                src={thumb.dataUrl}
                alt={`Page ${thumb.pageNumber}`}
                style={{ transform: `rotate(${rot}deg)` }}
                className="max-w-full max-h-full object-contain shadow-sm transition-transform duration-150"
              />
            </div>

            <div className="w-full flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-300">
              <span>Page {thumb.pageNumber}</span>
              {rot !== 0 && <span className="text-red-600 dark:text-red-400">+{rot}°</span>}
            </div>

            {mode === 'rotate' && onRotatePage && (
              <button
                type="button"
                onClick={() => onRotatePage(thumb.pageNumber)}
                className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate 90°
              </button>
            )}

            {mode === 'delete' && onToggleDeletePage && (
              <button
                type="button"
                onClick={() => onToggleDeletePage(thumb.pageNumber)}
                className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  isDeleted
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-950/30'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isDeleted ? 'Marked Delete' : 'Remove Page'}
              </button>
            )}

            {mode === 'reorder' && onMovePage && (
              <div className="w-full flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMovePage(idx, -1)}
                  aria-label={`Move page ${thumb.pageNumber} earlier`}
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedList.length - 1}
                  onClick={() => onMovePage(idx, 1)}
                  aria-label={`Move page ${thumb.pageNumber} later`}
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
