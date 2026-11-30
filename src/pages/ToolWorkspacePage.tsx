import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { PdfPreviewWorkspace } from '../components/PdfPreviewWorkspace';
import { PdfThumbnailGrid } from '../components/PdfThumbnailGrid';
import { useAuth } from '../context/AuthContext';
import { getToolById } from '../data/tools';
import {
  processAddWatermark,
  processCompressPdf,
  processDeletePdfPages,
  processExcelToPdf,
  processImageToPdf,
  processMergePdfs,
  processPdfToImages,
  processPdfToWord,
  processProtectPdf,
  processReorderPdfPages,
  processRotatePdf,
  processSplitPdf,
  processUnlockPdf,
  processWordToPdf,
} from '../lib/pdf/processors';
import { formatBytes, normalizePdfError } from '../lib/pdf/validators';
import { logConversionMetadata } from '../lib/supabase';
import type { ConversionResult, ToolId } from '../types/pdf';

interface ToolWorkspacePageProps {
  toolId: ToolId;
  initialFiles?: File[];
  onBackToTools: () => void;
  onToolUsed: (toolId: ToolId) => void;
}

export function ToolWorkspacePage({
  toolId,
  initialFiles = [],
  onBackToTools,
  onToolUsed,
}: ToolWorkspacePageProps) {
  const tool = getToolById(toolId);
  const { user } = useAuth();

  const [files, setFiles] = useState<File[]>(initialFiles);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);

  // Tool-specific options
  const [imgPageSize, setImgPageSize] = useState<'fit' | 'a4' | 'letter'>('fit');
  const [imgOrientation, setImgOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [imgMargin, setImgMargin] = useState<number>(20);

  const [imgScale, setImgScale] = useState<number>(2);
  const [jpgQuality, setJpgQuality] = useState<number>(0.9);
  const [exportRange, setExportRange] = useState<string>('');

  const [docPageSize, setDocPageSize] = useState<'a4' | 'letter'>('a4');
  const [excelOrientation, setExcelOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [excelScope, setExcelScope] = useState<'all' | 'first'>('all');

  const [enableOcr, setEnableOcr] = useState<boolean>(false);
  const [ocrLang, setOcrLang] = useState<'eng' | 'eng+hin'>('eng+hin');

  const [splitMode, setSplitMode] = useState<'ranges' | 'every-n'>('ranges');
  const [splitRange, setSplitRange] = useState<string>('1-1');
  const [splitEveryN, setSplitEveryN] = useState<number>(1);

  const [totalPdfPages, setTotalPdfPages] = useState<number>(0);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [deletedPages, setDeletedPages] = useState<number[]>([]);
  const [pageOrder, setPageOrder] = useState<number[]>([]);

  const [compressLevel, setCompressLevel] = useState<'lossless' | 'medium' | 'strong'>('medium');

  const [protectPassword, setProtectPassword] = useState('');
  const [protectConfirm, setProtectConfirm] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(true);

  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockAuthorized, setUnlockAuthorized] = useState(false);

  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkFontSize, setWatermarkFontSize] = useState(42);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.3);
  const [watermarkRotation, setWatermarkRotation] = useState(-45);
  const [watermarkColor, setWatermarkColor] = useState('#dc2626');
  const [watermarkPosition, setWatermarkPosition] = useState<
    'center' | 'top' | 'bottom' | 'tiled'
  >('center');

  // Cleanup generated preview URLs when result changes or unmounts
  useEffect(() => {
    return () => {
      if (result?.individualFiles) {
        result.individualFiles.forEach((f) => {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        });
      }
    };
  }, [result]);

  useEffect(() => {
    setFiles(initialFiles);
    setResult(null);
    setError(null);
    setProgress(0);
    setRotations({});
    setDeletedPages([]);
    setPageOrder([]);
    setTotalPdfPages(0);
  }, [toolId, initialFiles]);

  const handleFilesChange = (next: File[]) => {
    setFiles(next);
    setResult(null);
    setError(null);
    setProgress(0);
    setRotations({});
    setDeletedPages([]);
    setPageOrder([]);
    setTotalPdfPages(0);
  };

  const handleTotalPagesLoaded = useCallback((total: number) => {
    setTotalPdfPages(total);
    setPageOrder(Array.from({ length: total }, (_, i) => i + 1));
    setSplitRange(total > 1 ? `1-${Math.ceil(total / 2)}, ${Math.ceil(total / 2) + 1}-${total}` : '1');
  }, []);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleConvert = async () => {
    if (!tool || files.length === 0) return;

    setProcessing(true);
    setError(null);
    setResult(null);
    setProgress(2);
    setStageText('Preparing file...');

    const onProgress = (pct: number, stage?: string) => {
      setProgress(pct);
      if (stage) setStageText(stage);
    };

    try {
      let output: ConversionResult;

      switch (tool.id) {
        case 'image-to-pdf':
          output = await processImageToPdf(
            files,
            {
              pageSize: imgPageSize,
              orientation: imgOrientation,
              marginPt: imgMargin,
            },
            onProgress
          );
          break;

        case 'pdf-to-jpg':
          output = await processPdfToImages(
            files[0],
            'jpg',
            { scale: imgScale, quality: jpgQuality, pageRange: exportRange },
            onProgress
          );
          break;

        case 'pdf-to-png':
          output = await processPdfToImages(
            files[0],
            'png',
            { scale: imgScale, quality: 1, pageRange: exportRange },
            onProgress
          );
          break;

        case 'word-to-pdf':
          output = await processWordToPdf(files[0], { pageSize: docPageSize }, onProgress);
          break;

        case 'pdf-to-word':
          output = await processPdfToWord(
            files[0],
            { enableOcr, ocrLang },
            onProgress
          );
          break;

        case 'excel-to-pdf':
          output = await processExcelToPdf(
            files[0],
            {
              pageSize: docPageSize,
              orientation: excelOrientation,
              sheetScope: excelScope,
            },
            onProgress
          );
          break;

        case 'merge-pdf':
          output = await processMergePdfs(files, onProgress);
          break;

        case 'split-pdf':
          output = await processSplitPdf(
            files[0],
            { mode: splitMode, rangeInput: splitRange, everyN: splitEveryN },
            onProgress
          );
          break;

        case 'rotate-pdf':
          output = await processRotatePdf(files[0], rotations, onProgress);
          break;

        case 'delete-pages':
          output = await processDeletePdfPages(files[0], deletedPages, onProgress);
          break;

        case 'reorder-pages':
          output = await processReorderPdfPages(files[0], pageOrder, onProgress);
          break;

        case 'compress-pdf':
          output = await processCompressPdf(files[0], compressLevel, onProgress);
          break;

        case 'protect-pdf':
          if (protectPassword !== protectConfirm) {
            throw new Error('Passwords do not match. Please re-enter your password.');
          }
          output = await processProtectPdf(
            files[0],
            {
              userPassword: protectPassword,
              ownerPassword,
              allowPrint,
              allowCopy,
            },
            onProgress
          );
          break;

        case 'unlock-pdf':
          output = await processUnlockPdf(
            files[0],
            { password: unlockPassword, authorized: unlockAuthorized },
            onProgress
          );
          break;

        case 'add-watermark':
          output = await processAddWatermark(
            files[0],
            {
              text: watermarkText,
              fontSize: watermarkFontSize,
              opacity: watermarkOpacity,
              rotationDeg: watermarkRotation,
              colorHex: watermarkColor,
              position: watermarkPosition,
            },
            onProgress
          );
          break;

        default:
          throw new Error('This tool does not require file conversion.');
      }

      setResult(output);
      onToolUsed(tool.id);

      // Log metadata only to Supabase if authenticated (never upload original file)
      if (user) {
        const origNames =
          files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1} more)`;
        logConversionMetadata({
          user_id: user.id,
          tool_name: tool.name,
          original_filename: origNames,
          output_filename: output.primaryFile.name,
          file_size: output.outputSize,
          status: 'completed',
        }).catch(() => {
          // Non-blocking history sync error
        });
      }
    } catch (err) {
      const msg = normalizePdfError(err);
      setError(msg);
      if (user) {
        logConversionMetadata({
          user_id: user.id,
          tool_name: tool.name,
          original_filename: files[0]?.name ?? 'unknown',
          output_filename: 'failed',
          file_size: files[0]?.size ?? 0,
          status: 'failed',
        }).catch(() => undefined);
      }
    } finally {
      setProcessing(false);
    }
  };

  if (!tool) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-slate-600 dark:text-slate-400">Requested tool was not found.</p>
        <button
          type="button"
          onClick={onBackToTools}
          className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium"
        >
          Browse All Tools
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Breadcrumb & Title */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBackToTools}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          All PDF Tools
        </button>

        <div className="space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{tool.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Output: {tool.outputFormat}</span>
            <span aria-hidden="true">·</span>
            <span>Processed locally in browser</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {tool.name}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 max-w-3xl">
            {tool.description}
          </p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <FileDropzone
        tool={tool}
        files={files}
        onFilesChange={handleFilesChange}
        disabled={processing}
      />

      {/* Interactive PDF Preview Mode */}
      {tool.id === 'pdf-preview' && files.length > 0 && (
        <PdfPreviewWorkspace file={files[0]} />
      )}

      {/* Tool-Specific Configuration Controls */}
      {tool.id !== 'pdf-preview' && files.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Conversion Settings
          </h2>

          {tool.id === 'image-to-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Page Size
                </label>
                <select
                  value={imgPageSize}
                  onChange={(e) => setImgPageSize(e.target.value as 'fit' | 'a4' | 'letter')}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="fit">Fit to Image (Original Size)</option>
                  <option value="a4">A4 (210 × 297 mm)</option>
                  <option value="letter">US Letter (8.5 × 11 in)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Orientation
                </label>
                <select
                  value={imgOrientation}
                  onChange={(e) =>
                    setImgOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="auto">Auto (Match Image)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Page Margin
                </label>
                <select
                  value={imgMargin}
                  onChange={(e) => setImgMargin(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value={0}>No Margin (0 pt)</option>
                  <option value={20}>Small Margin (20 pt)</option>
                  <option value={40}>Medium Margin (40 pt)</option>
                </select>
              </div>
            </div>
          )}

          {(tool.id === 'pdf-to-jpg' || tool.id === 'pdf-to-png') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Output Resolution
                </label>
                <select
                  value={imgScale}
                  onChange={(e) => setImgScale(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value={1}>Standard (72 DPI)</option>
                  <option value={2}>High Quality (144 DPI)</option>
                  <option value={3}>Print Sharp (216 DPI)</option>
                </select>
              </div>
              {tool.id === 'pdf-to-jpg' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    JPEG Quality ({Math.round(jpgQuality * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.7}
                    max={1}
                    step={0.05}
                    value={jpgQuality}
                    onChange={(e) => setJpgQuality(Number(e.target.value))}
                    className="w-full mt-2 accent-red-600"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Page Range (Optional)
                </label>
                <input
                  type="text"
                  value={exportRange}
                  onChange={(e) => setExportRange(e.target.value)}
                  placeholder="All pages (or e.g. 1-3, 5)"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {tool.id === 'word-to-pdf' && (
            <div className="space-y-3">
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  PDF Page Size
                </label>
                <select
                  value={docPageSize}
                  onChange={(e) => setDocPageSize(e.target.value as 'a4' | 'letter')}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="a4">A4 (210 × 297 mm)</option>
                  <option value="letter">US Letter (8.5 × 11 in)</option>
                </select>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports English and Hindi (Devanagari) text, headings, lists, tables, and embedded images.
              </p>
            </div>
          )}

          {tool.id === 'pdf-to-word' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableOcr}
                    onChange={(e) => setEnableOcr(e.target.checked)}
                    className="mt-1 rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  <div>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Enable Browser OCR for Scanned Pages
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      When enabled, pages without selectable text are scanned using Tesseract OCR (requires downloading language data on first run).
                    </p>
                  </div>
                </label>

                {enableOcr && (
                  <select
                    value={ocrLang}
                    onChange={(e) => setOcrLang(e.target.value as 'eng' | 'eng+hin')}
                    className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 shrink-0"
                  >
                    <option value="eng+hin">English + Hindi</option>
                    <option value="eng">English Only</option>
                  </select>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Note: PDF to Word preserves text, headings, and page order accurately. Highly complex multi-column magazine layouts may require minor adjustment in Word.
              </p>
            </div>
          )}

          {tool.id === 'excel-to-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Page Size
                </label>
                <select
                  value={docPageSize}
                  onChange={(e) => setDocPageSize(e.target.value as 'a4' | 'letter')}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="a4">A4</option>
                  <option value="letter">US Letter</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Orientation
                </label>
                <select
                  value={excelOrientation}
                  onChange={(e) =>
                    setExcelOrientation(e.target.value as 'landscape' | 'portrait')
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="landscape">Landscape (Best for Wide Tables)</option>
                  <option value="portrait">Portrait</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Worksheets
                </label>
                <select
                  value={excelScope}
                  onChange={(e) => setExcelScope(e.target.value as 'all' | 'first')}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Worksheets</option>
                  <option value="first">First Worksheet Only</option>
                </select>
              </div>
            </div>
          )}

          {tool.id === 'merge-pdf' && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Use the Up and Down buttons in the file list above to arrange your PDFs in the exact merge sequence ({files.length} file{files.length > 1 ? 's' : ''} queued).
            </p>
          )}

          {tool.id === 'split-pdf' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Split Mode
                  </label>
                  <select
                    value={splitMode}
                    onChange={(e) => setSplitMode(e.target.value as 'ranges' | 'every-n')}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="ranges">Custom Page Ranges</option>
                    <option value="every-n">Split Every N Pages</option>
                  </select>
                </div>

                {splitMode === 'ranges' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Page Ranges (comma-separated, total {totalPdfPages || '?'} pages)
                    </label>
                    <input
                      type="text"
                      value={splitRange}
                      onChange={(e) => setSplitRange(e.target.value)}
                      placeholder="e.g. 1-2, 3-5, 6"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Pages per Output PDF
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, totalPdfPages)}
                      value={splitEveryN}
                      onChange={(e) => setSplitEveryN(Math.max(1, Number(e.target.value)))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              <PdfThumbnailGrid
                file={files[0]}
                mode="view"
                onTotalPagesLoaded={handleTotalPagesLoaded}
              />
            </div>
          )}

          {tool.id === 'rotate-pdf' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<number, number> = {};
                    for (let p = 1; p <= totalPdfPages; p++) {
                      next[p] = ((rotations[p] ?? 0) - 90 + 360) % 360;
                    }
                    setRotations(next);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rotate All Left (-90°)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<number, number> = {};
                    for (let p = 1; p <= totalPdfPages; p++) {
                      next[p] = ((rotations[p] ?? 0) + 90) % 360;
                    }
                    setRotations(next);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Rotate All Right (+90°)
                </button>
                <button
                  type="button"
                  onClick={() => setRotations({})}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                >
                  Reset Rotations
                </button>
              </div>

              <PdfThumbnailGrid
                file={files[0]}
                mode="rotate"
                rotations={rotations}
                onTotalPagesLoaded={handleTotalPagesLoaded}
                onRotatePage={(pNum) =>
                  setRotations((prev) => ({
                    ...prev,
                    [pNum]: ((prev[pNum] ?? 0) + 90) % 360,
                  }))
                }
              />
            </div>
          )}

          {tool.id === 'delete-pages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-400">
                <span>
                  Click pages below to mark them for removal ({deletedPages.length} selected for deletion).
                </span>
                {deletedPages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDeletedPages([])}
                    className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    Clear Selection
                  </button>
                )}
              </div>

              <PdfThumbnailGrid
                file={files[0]}
                mode="delete"
                deletedPages={deletedPages}
                onTotalPagesLoaded={handleTotalPagesLoaded}
                onToggleDeletePage={(pNum) =>
                  setDeletedPages((prev) =>
                    prev.includes(pNum) ? prev.filter((x) => x !== pNum) : [...prev, pNum]
                  )
                }
              />
            </div>
          )}

          {tool.id === 'reorder-pages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPageOrder((prev) => [...prev].reverse())}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Reverse Page Order
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPageOrder(Array.from({ length: totalPdfPages }, (_, i) => i + 1))
                  }
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                >
                  Reset Original Order
                </button>
              </div>

              <PdfThumbnailGrid
                file={files[0]}
                mode="reorder"
                pageOrder={pageOrder}
                onTotalPagesLoaded={handleTotalPagesLoaded}
                onMovePage={(idx, delta) => {
                  const target = idx + delta;
                  if (target < 0 || target >= pageOrder.length) return;
                  const next = [...pageOrder];
                  const [moved] = next.splice(idx, 1);
                  next.splice(target, 0, moved);
                  setPageOrder(next);
                }}
              />
            </div>
          )}

          {tool.id === 'compress-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  id: 'lossless' as const,
                  title: 'Lossless Structure',
                  desc: 'Compresses PDF object streams without changing text or image pixels.',
                },
                {
                  id: 'medium' as const,
                  title: 'Medium (Recommended)',
                  desc: 'Balances sharp readability (~108 DPI) with significant size reduction.',
                },
                {
                  id: 'strong' as const,
                  title: 'Strong Compact',
                  desc: 'Maximum file size reduction (~82 DPI) for fast email sharing.',
                },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCompressLevel(preset.id)}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    compressLevel === preset.id
                      ? 'border-red-600 bg-red-50/60 dark:bg-red-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {preset.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {preset.desc}
                  </p>
                </button>
              ))}
            </div>
          )}

          {tool.id === 'protect-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Open Password (Required)
                </label>
                <input
                  type="password"
                  value={protectPassword}
                  onChange={(e) => setProtectPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Confirm Open Password
                </label>
                <input
                  type="password"
                  value={protectConfirm}
                  onChange={(e) => setProtectConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Owner Password (Optional)
                </label>
                <input
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Defaults to open password"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={allowPrint}
                    onChange={(e) => setAllowPrint(e.target.checked)}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  Allow Printing
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={allowCopy}
                    onChange={(e) => setAllowCopy(e.target.checked)}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  Allow Copying Content
                </label>
              </div>
            </div>
          )}

          {tool.id === 'unlock-pdf' && (
            <div className="space-y-4 max-w-lg">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Current PDF Password
                </label>
                <input
                  type="password"
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter document password"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unlockAuthorized}
                  onChange={(e) => setUnlockAuthorized(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-red-600 focus:ring-red-600"
                />
                <span>
                  I confirm that I own this document or am explicitly authorized to remove its password protection.
                </span>
              </label>
            </div>
          )}

          {tool.id === 'add-watermark' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Watermark Text (English or Hindi)
                  </label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="e.g. CONFIDENTIAL or गोपनीय"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Position
                  </label>
                  <select
                    value={watermarkPosition}
                    onChange={(e) =>
                      setWatermarkPosition(
                        e.target.value as 'center' | 'top' | 'bottom' | 'tiled'
                      )
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top Header</option>
                    <option value="bottom">Bottom Footer</option>
                    <option value="tiled">Tiled Grid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Rotation Angle
                  </label>
                  <select
                    value={watermarkRotation}
                    onChange={(e) => setWatermarkRotation(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value={-45}>Diagonal (-45°)</option>
                    <option value={45}>Diagonal (+45°)</option>
                    <option value={0}>Horizontal (0°)</option>
                    <option value={90}>Vertical (90°)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Font Size ({watermarkFontSize} pt)
                  </label>
                  <input
                    type="range"
                    min={16}
                    max={80}
                    value={watermarkFontSize}
                    onChange={(e) => setWatermarkFontSize(Number(e.target.value))}
                    className="w-full mt-2 accent-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Opacity ({Math.round(watermarkOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full mt-2 accent-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Color
                  </label>
                  <div className="flex items-center gap-2">
                    {['#dc2626', '#334155', '#1d4ed8', '#0f172a'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setWatermarkColor(hex)}
                        aria-label={`Select color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-8 h-8 rounded-full border-2 ${
                          watermarkColor === hex
                            ? 'border-slate-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Stamp Preview */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white p-6 aspect-[3/4] max-h-64 w-full mx-auto flex items-center justify-center overflow-hidden relative">
                <span
                  style={{
                    color: watermarkColor,
                    opacity: watermarkOpacity,
                    transform: `rotate(${-watermarkRotation}deg)`,
                    fontSize: `${Math.min(34, Math.max(14, watermarkFontSize * 0.55))}px`,
                  }}
                  className="font-bold select-none text-center break-words max-w-full"
                >
                  {watermarkText || 'WATERMARK'}
                </span>
              </div>
            </div>
          )}

          {/* Action & Progress Row */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              {processing && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{stageText}</span>
                    <span className="font-mono">{progress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-red-600 transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={handleConvert}
              className="px-6 py-3 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
            >
              {processing ? 'Processing...' : `Convert with ${tool.name}`}
            </button>
          </div>
        </div>
      )}

      {/* Error State with Retry */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-red-900 dark:text-red-200">
                Conversion Failed
              </h3>
              <p className="text-sm text-red-800 dark:text-red-300 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleConvert}
            className="px-4 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950 inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Success & Download Card */}
      {result && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Ready to Download
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300">{result.summary}</p>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono flex flex-wrap items-center gap-2 pt-0.5">
                  <span>{result.primaryFile.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>Output: {formatBytes(result.outputSize)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Input: {formatBytes(result.originalSize)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => triggerDownload(result.primaryFile.blob, result.primaryFile.name)}
              className="px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download {result.primaryFile.mimeType === 'application/zip' ? 'ZIP Archive' : 'File'}
            </button>
          </div>

          {result.warnings && result.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Conversion Notes</span>
              </div>
              {result.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          {result.individualFiles && result.individualFiles.length > 1 && (
            <div className="pt-4 border-t border-emerald-200 dark:border-emerald-900/50 space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Individual Files ({result.individualFiles.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {result.individualFiles.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.previewUrl && (
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="w-10 h-12 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">{formatBytes(item.size)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerDownload(item.blob, item.name)}
                      aria-label={`Download ${item.name}`}
                      className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
