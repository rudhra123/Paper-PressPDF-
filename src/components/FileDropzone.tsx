import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  File as FileIcon,
  FileImage,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatBytes, validateUploadedFiles } from '../lib/pdf/validators';
import type { ToolDefinition } from '../types/pdf';

interface FileDropzoneProps {
  tool: ToolDefinition;
  files: File[];
  onFilesChange: (nextFiles: File[]) => void;
  disabled?: boolean;
}

export function FileDropzone({
  tool,
  files,
  onFilesChange,
  disabled = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const handleIncomingFiles = async (rawList: FileList | File[]) => {
    const incoming = Array.from(rawList);
    if (incoming.length === 0) return;

    const { valid, errors } = await validateUploadedFiles(incoming, tool);
    setValidationErrors(errors);

    if (valid.length > 0) {
      if (tool.multiple) {
        const merged = [...files, ...valid].slice(0, tool.maxFiles);
        onFilesChange(merged);
      } else {
        onFilesChange([valid[0]]);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    await handleIncomingFiles(e.dataTransfer.files);
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onFilesChange(next);
  };

  const removeFile = (index: number) => {
    const next = files.filter((_, idx) => idx !== index);
    onFilesChange(next);
    setValidationErrors([]);
  };

  const renderFileIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp')) {
      return <FileImage className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />;
    }
    if (lower.endsWith('.pdf')) {
      return <FileText className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />;
    }
    return <FileIcon className="w-4 h-4 text-slate-500 shrink-0" />;
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-red-600 bg-red-50/70 dark:bg-red-950/20'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600'
        } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={tool.acceptAttribute}
          multiple={tool.multiple}
          onChange={async (e) => {
            if (e.target.files) {
              await handleIncomingFiles(e.target.files);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
          <Upload className="w-6 h-6" aria-hidden="true" />
        </div>

        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {tool.multiple ? 'Drag and drop files here' : 'Drag and drop your file here'}
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Accepted formats: <span className="font-mono">{tool.acceptedExtensions.join(', ')}</span>
          <span aria-hidden="true"> · </span>
          Max <span className="font-mono">{tool.maxFileSizeMB} MB</span> per file
        </p>

        <div className="mt-5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
          >
            Choose {tool.multiple ? 'Files' : 'File'}
          </button>
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-red-800 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>File Validation Error</span>
          </div>
          <ul className="text-sm text-red-700 dark:text-red-300 space-y-1 pl-6 list-disc">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {files.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          <div className="px-4 py-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Selected {files.length} file{files.length > 1 ? 's' : ''}
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onFilesChange([]);
                setValidationErrors([]);
              }}
              className="text-red-600 dark:text-red-400 hover:underline font-medium"
            >
              Clear All
            </button>
          </div>

          {files.map((file, idx) => (
            <div
              key={`${file.name}-${file.size}-${idx}`}
              className="px-4 py-3 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                {renderFileIcon(file.name)}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {formatBytes(file.size)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {tool.multiple && files.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={disabled || idx === 0}
                      onClick={() => moveFile(idx, -1)}
                      aria-label={`Move ${file.name} up`}
                      className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || idx === files.length - 1}
                      onClick={() => moveFile(idx, 1)}
                      aria-label={`Move ${file.name} down`}
                      className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeFile(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
