import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FileText,
  Globe,
  Lock,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { ToolCard } from '../components/ToolCard';
import heroDeskImg from '../assets/images/hero_document_desk_1795974572490.jpg';
import { PDF_TOOLS, getToolById } from '../data/tools';
import { getFileExtension } from '../lib/pdf/validators';
import type { AppPage, ToolDefinition, ToolId } from '../types/pdf';

interface HomePageProps {
  recentToolIds: ToolId[];
  onNavigate: (page: AppPage) => void;
  onSelectTool: (toolId: ToolId, files?: File[]) => void;
  onSearchAllTools: (query: string) => void;
}

export function HomePage({
  recentToolIds,
  onNavigate,
  onSelectTool,
  onSearchAllTools,
}: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [quickFiles, setQuickFiles] = useState<File[]>([]);
  const [quickError, setQuickError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const popularTools = useMemo(() => PDF_TOOLS.filter((t) => t.popular), []);

  const recentTools = useMemo(() => {
    return recentToolIds
      .map((id) => getToolById(id))
      .filter((t): t is ToolDefinition => Boolean(t))
      .slice(0, 4);
  }, [recentToolIds]);

  const matchingSearchTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return PDF_TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const suggestedToolsForQuickFiles = useMemo<ToolDefinition[]>(() => {
    if (quickFiles.length === 0) return [];
    const exts = quickFiles.map((f) => getFileExtension(f.name));
    if (exts.every((e) => e === '.pdf')) {
      if (quickFiles.length > 1) {
        return [getToolById('merge-pdf')!].filter(Boolean);
      }
      return [
        'pdf-preview',
        'pdf-to-word',
        'compress-pdf',
        'pdf-to-jpg',
        'split-pdf',
        'protect-pdf',
      ]
        .map((id) => getToolById(id as ToolId))
        .filter((t): t is ToolDefinition => Boolean(t));
    }
    if (exts.every((e) => ['.jpg', '.jpeg', '.png', '.webp'].includes(e))) {
      return [getToolById('image-to-pdf')!].filter(Boolean);
    }
    if (exts.length === 1 && exts[0] === '.docx') {
      return [getToolById('word-to-pdf')!].filter(Boolean);
    }
    if (exts.length === 1 && ['.xlsx', '.xls', '.csv'].includes(exts[0])) {
      return [getToolById('excel-to-pdf')!].filter(Boolean);
    }
    return [];
  }, [quickFiles]);

  const handleQuickFileInput = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const emptyFile = incoming.find((f) => f.size === 0);
    if (emptyFile) {
      setQuickError(`"${emptyFile.name}" is empty (0 bytes).`);
      setQuickFiles([]);
      return;
    }

    const exts = incoming.map((f) => getFileExtension(f.name));
    const allPdf = exts.every((e) => e === '.pdf');
    const allImages = exts.every((e) => ['.jpg', '.jpeg', '.png', '.webp'].includes(e));
    const singleDocx = incoming.length === 1 && exts[0] === '.docx';
    const singleSheet =
      incoming.length === 1 && ['.xlsx', '.xls', '.csv'].includes(exts[0]);

    if (allImages) {
      setQuickError(null);
      onSelectTool('image-to-pdf', incoming);
      return;
    }
    if (singleDocx) {
      setQuickError(null);
      onSelectTool('word-to-pdf', incoming);
      return;
    }
    if (singleSheet) {
      setQuickError(null);
      onSelectTool('excel-to-pdf', incoming);
      return;
    }
    if (allPdf && incoming.length > 1) {
      setQuickError(null);
      onSelectTool('merge-pdf', incoming);
      return;
    }
    if (allPdf && incoming.length === 1) {
      setQuickError(null);
      setQuickFiles(incoming);
      return;
    }

    setQuickError(
      'Unsupported file combination. Drop PDF, JPG/PNG/WebP images, Word (.docx), or Excel (.xlsx/.xls/.csv) files.'
    );
    setQuickFiles([]);
  };

  return (
    <div className="space-y-20">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                16 Browser-Based Document Tools
                <span aria-hidden="true"> · </span>
                No Forced Sign-In
                <span aria-hidden="true"> · </span>
                English &amp; Hindi Support
              </p>

              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] max-w-2xl"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                All Your PDF Tools in One Place
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                Convert, edit, organize and manage your PDF files easily. Everything processes locally inside your browser for instant speed and privacy.
              </p>

              {/* Search PDF Tools */}
              <div className="relative max-w-xl">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (matchingSearchTools.length === 1) {
                      onSelectTool(matchingSearchTools[0].id);
                    } else {
                      onSearchAllTools(searchQuery);
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search PDF tools (e.g. Merge, PDF to Word, Compress)..."
                      aria-label="Search PDF tools"
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-12 px-5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Find Tool
                  </button>
                </form>

                {searchQuery.trim() && (
                  <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-30 overflow-hidden">
                    {matchingSearchTools.length === 0 ? (
                      <div className="p-4 text-sm text-slate-600 dark:text-slate-400">
                        No PDF tool matched "{searchQuery}". Try searching for Merge, Split, JPG, Word, or Watermark.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                        {matchingSearchTools.map((tool) => (
                          <li key={tool.id}>
                            <button
                              type="button"
                              onClick={() => onSelectTool(tool.id)}
                              className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3"
                            >
                              <div>
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                  {tool.name}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {tool.shortDesc}
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Hero Drag & Drop Quick Upload */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleQuickFileInput(e.dataTransfer.files);
              }}
              className={`rounded-xl border-2 border-dashed p-5 transition-colors ${
                isDragging
                  ? 'border-red-600 bg-red-50/70 dark:bg-red-950/20'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.xls,.csv"
                onChange={(e) => {
                  if (e.target.files) {
                    handleQuickFileInput(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span className="w-11 h-11 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Quick Drop or Choose File
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      PDF, JPG/PNG/WebP, Word (.docx), or Excel (.xlsx/.csv)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    Choose File
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tools')}
                    className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    All Tools
                  </button>
                </div>
              </div>

              {quickError && (
                <p className="mt-3 text-xs text-red-600 dark:text-red-400">{quickError}</p>
              )}

              {quickFiles.length > 0 && suggestedToolsForQuickFiles.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Open <span className="font-mono">{quickFiles[0].name}</span> with:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedToolsForQuickFiles.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTool(t.id, quickFiles)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-red-500 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Architectural Document Visual */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 overflow-hidden flex items-center justify-center relative min-h-[280px]">
              {!heroImgFailed ? (
                <img
                  src={heroDeskImg}
                  alt="Crisp architectural document sheets, steel ruler, and ink pen on a stone desk"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-8 text-center space-y-3">
                  <FileText className="w-12 h-12 text-red-600 mx-auto" />
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Precision Browser Document Studio
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recently Used Tools (shown when user has used tools) */}
      {recentTools.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Recently Used Tools
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline whitespace-nowrap"
            >
              View All 16 Tools
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onSelect={(id) => onSelectTool(id)} />
            ))}
          </div>
        </section>
      )}

      {/* Popular PDF Tools */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Popular PDF Tools
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Frequently used converters and document utilities ready for immediate browser processing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:underline whitespace-nowrap"
          >
            Browse All 16 Tools
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {popularTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onSelect={(id) => onSelectTool(id)} />
          ))}
        </div>
      </section>

      {/* Architecture & Privacy Guarantees */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <ShieldCheck className="w-6 h-6 text-red-600 dark:text-red-400" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Local Browser Processing
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Your documents stay on your device. PDFs, Word files, spreadsheets, and images are converted directly in browser memory.
            </p>
          </div>

          <div className="space-y-2.5">
            <Globe className="w-6 h-6 text-red-600 dark:text-red-400" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Hindi &amp; English Typography
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Full Unicode support for English and Hindi (Devanagari) across Word to PDF, Excel to PDF, PDF to Word, and watermarks.
            </p>
          </div>

          <div className="space-y-2.5">
            <Lock className="w-6 h-6 text-red-600 dark:text-red-400" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Optional Account History
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Use every tool without logging in, or create a free account to track conversion metadata securely with Row Level Security.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
