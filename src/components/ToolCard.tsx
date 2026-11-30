import React from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  Minimize2,
  RotateCw,
  Scissors,
  Stamp,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ToolDefinition, ToolId } from '../types/pdf';

const TOOL_ICON_MAP: Record<ToolId, React.ComponentType<{ className?: string }>> = {
  'image-to-pdf': FileImage,
  'pdf-to-jpg': FileImage,
  'pdf-to-png': FileImage,
  'word-to-pdf': FileText,
  'pdf-to-word': FileText,
  'excel-to-pdf': FileSpreadsheet,
  'merge-pdf': Layers,
  'split-pdf': Scissors,
  'rotate-pdf': RotateCw,
  'delete-pages': Trash2,
  'reorder-pages': ArrowUpDown,
  'compress-pdf': Minimize2,
  'pdf-preview': Eye,
  'protect-pdf': Lock,
  'unlock-pdf': Unlock,
  'add-watermark': Stamp,
};

interface ToolCardProps {
  tool: ToolDefinition;
  onSelect: (toolId: ToolId) => void;
}

export function ToolCard({ tool, onSelect }: ToolCardProps) {
  const Icon = TOOL_ICON_MAP[tool.id] ?? FileText;

  return (
    <button
      type="button"
      onClick={() => onSelect(tool.id)}
      className="group text-left w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-red-500/60 dark:hover:border-red-500/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 flex flex-col justify-between gap-4"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </span>
          <ArrowRight
            className="w-4 h-4 text-slate-400 group-hover:text-red-600 dark:group-hover:text-red-400 group-hover:translate-x-0.5 transition-transform"
            aria-hidden="true"
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span>{tool.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{tool.outputFormat}</span>
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {tool.name}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {tool.shortDesc}
          </p>
        </div>
      </div>
    </button>
  );
}
