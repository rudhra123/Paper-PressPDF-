import type { ToolDefinition } from '../../types/pdf';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp === 0 ? 0 : 2)} ${units[exp]}`;
}

export function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

async function readHeadBytes(file: File, length = 1024): Promise<Uint8Array> {
  const slice = file.slice(0, Math.min(file.size, length));
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

function bytesIncludeAscii(bytes: Uint8Array, text: string): boolean {
  const target = Array.from(text).map((ch) => ch.charCodeAt(0));
  outer: for (let i = 0; i <= bytes.length - target.length; i++) {
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) continue outer;
    }
    return true;
  }
  return false;
}

export async function validateSingleFileForTool(
  file: File,
  tool: ToolDefinition
): Promise<string | null> {
  if (!file || typeof file.name !== 'string') {
    return 'Invalid file selection. Please choose a valid file.';
  }

  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes). Please upload a non-empty file.`;
  }

  const maxBytes = tool.maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return `"${file.name}" (${formatBytes(file.size)}) exceeds the ${tool.maxFileSizeMB} MB browser memory limit for ${tool.name}.`;
  }

  const ext = getFileExtension(file.name);
  if (ext === '.doc' && tool.id === 'word-to-pdf') {
    return `"${file.name}" uses the legacy binary .doc format. Please save it as .docx in Word or LibreOffice and try again.`;
  }

  if (!tool.acceptedExtensions.includes(ext)) {
    return `Unsupported file type "${ext || 'unknown'}" for ${tool.name}. Accepted formats: ${tool.acceptedExtensions.join(', ')}.`;
  }

  // Magic-byte signature checks to catch renamed or corrupted files early
  try {
    const head = await readHeadBytes(file, 1024);

    if (ext === '.pdf') {
      if (!bytesIncludeAscii(head, '%PDF-')) {
        return `"${file.name}" does not have a valid PDF header (%PDF-). The file may be corrupted or renamed.`;
      }
    } else if (ext === '.jpg' || ext === '.jpeg') {
      if (!(head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        return `"${file.name}" is not a valid JPEG image.`;
      }
    } else if (ext === '.png') {
      if (
        !(
          head.length >= 4 &&
          head[0] === 0x89 &&
          head[1] === 0x50 &&
          head[2] === 0x4e &&
          head[3] === 0x47
        )
      ) {
        return `"${file.name}" is not a valid PNG image.`;
      }
    } else if (ext === '.webp') {
      if (!bytesIncludeAscii(head.slice(0, 16), 'RIFF') || !bytesIncludeAscii(head.slice(0, 16), 'WEBP')) {
        return `"${file.name}" is not a valid WebP image.`;
      }
    } else if (ext === '.docx' || ext === '.xlsx') {
      if (!(head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b)) {
        return `"${file.name}" is not a valid ${ext.toUpperCase()} archive. The file may be corrupted.`;
      }
    }
  } catch {
    return `Unable to read "${file.name}". Please ensure the file is accessible and not locked.`;
  }

  return null;
}

export async function validateUploadedFiles(
  files: File[],
  tool: ToolDefinition
): Promise<{ valid: File[]; errors: string[] }> {
  const errors: string[] = [];
  const valid: File[] = [];

  if (files.length === 0) {
    errors.push('No files were selected.');
    return { valid, errors };
  }

  const capped = tool.multiple ? files.slice(0, tool.maxFiles) : [files[0]];
  if (tool.multiple && files.length > tool.maxFiles) {
    errors.push(`Maximum ${tool.maxFiles} files allowed at once. Extra files were skipped.`);
  }

  for (const file of capped) {
    const err = await validateSingleFileForTool(file, tool);
    if (err) {
      errors.push(err);
    } else {
      valid.push(file);
    }
  }

  return { valid, errors };
}

export function validatePdfBytes(bytes: Uint8Array): void {
  if (!bytes || bytes.byteLength < 64) {
    throw new Error('Conversion produced an empty or incomplete PDF file.');
  }
  const head = bytes.slice(0, 32);
  if (!bytesIncludeAscii(head, '%PDF-')) {
    throw new Error('Output validation failed: generated file is not a valid PDF.');
  }
}

export function validateDocxBlob(blob: Blob): void {
  if (!blob || blob.size < 100) {
    throw new Error('Conversion produced an empty or incomplete Word (.docx) file.');
  }
}

/**
 * Parses page range expressions like "1-3, 5, 7-9" into 1-based page groups.
 */
export function parsePageRangeGroups(input: string, totalPages: number): number[][] {
  const cleaned = input.trim();
  if (!cleaned) {
    throw new Error('Please enter at least one page number or range (e.g. "1-3, 5").');
  }

  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new Error('Invalid page range expression.');
  }

  const groups: number[][] = [];

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const page = Number.parseInt(part, 10);
      if (page < 1 || page > totalPages) {
        throw new Error(`Page ${page} is out of bounds (document has ${totalPages} pages).`);
      }
      groups.push([page]);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [startStr, endStr] = part.split('-');
      const start = Number.parseInt(startStr.trim(), 10);
      const end = Number.parseInt(endStr.trim(), 10);
      if (start < 1 || end > totalPages || start > end) {
        throw new Error(
          `Invalid range "${part}". Pages must be between 1 and ${totalPages} with start ≤ end.`
        );
      }
      const range: number[] = [];
      for (let p = start; p <= end; p++) {
        range.push(p);
      }
      groups.push(range);
    } else {
      throw new Error(
        `Invalid page token "${part}". Use numbers and hyphens separated by commas (e.g. "1-3, 5").`
      );
    }
  }

  return groups;
}

export function normalizePdfError(err: unknown): string {
  if (!err) return 'An unexpected conversion error occurred.';
  const message = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';
  const lower = message.toLowerCase();

  if (
    name === 'PasswordException' ||
    lower.includes('password') ||
    lower.includes('encrypted')
  ) {
    if (lower.includes('incorrect')) {
      return 'Incorrect PDF password. Please double-check the password and try again.';
    }
    return 'This PDF is password-protected. Please unlock it first using the Unlock PDF tool (if you are authorized to modify it).';
  }

  if (
    name === 'InvalidPDFException' ||
    lower.includes('invalid pdf') ||
    lower.includes('no pdf header') ||
    lower.includes('failed to parse')
  ) {
    return 'The uploaded PDF appears to be corrupted or uses an unsupported internal structure.';
  }

  if (lower.includes('out of memory') || lower.includes('allocation failed')) {
    return 'Your browser ran out of memory while processing this file. Try a smaller file or lower DPI resolution.';
  }

  if (lower.includes('network') || lower.includes('fetch')) {
    return 'A network error interrupted loading a required resource. Please check your connection and retry.';
  }

  return message || 'Conversion failed. Please verify the input file and retry.';
}
