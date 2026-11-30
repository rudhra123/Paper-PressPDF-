import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ToolCard } from '../components/ToolCard';
import { PDF_TOOLS, TOOL_CATEGORIES } from '../data/tools';
import type { ToolCategory, ToolId } from '../types/pdf';

interface AllToolsPageProps {
  initialSearch?: string;
  onSelectTool: (toolId: ToolId) => void;
}

export function AllToolsPage({ initialSearch = '', onSelectTool }: AllToolsPageProps) {
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<'all' | ToolCategory>('all');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PDF_TOOLS.filter((tool) => {
      const catMatch = category === 'all' || tool.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.shortDesc.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.categoryLabel.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [search, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          All PDF Tools
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Choose from 16 client-side tools across conversion, organization, optimization, and security.
        </p>
      </div>

      {/* Search & Category Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Tool categories"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        >
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools..."
            aria-label="Filter PDF tools"
            className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results Count */}
      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
        Showing {filteredTools.length} of {PDF_TOOLS.length} tools
      </p>

      {/* Grid or Empty State */}
      {filteredTools.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No matching PDF tool found
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No tools matched "{search}" in the selected category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('all');
            }}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onSelect={onSelectTool} />
          ))}
        </div>
      )}
    </div>
  );
}
