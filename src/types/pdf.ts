export type ToolId =
  | 'image-to-pdf'
  | 'pdf-to-jpg'
  | 'pdf-to-png'
  | 'word-to-pdf'
  | 'pdf-to-word'
  | 'excel-to-pdf'
  | 'merge-pdf'
  | 'split-pdf'
  | 'rotate-pdf'
  | 'delete-pages'
  | 'reorder-pages'
  | 'compress-pdf'
  | 'pdf-preview'
  | 'protect-pdf'
  | 'unlock-pdf'
  | 'add-watermark';

export type ToolCategory = 'convert' | 'organize' | 'optimize' | 'security';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  shortDesc: string;
  description: string;
  category: ToolCategory;
  categoryLabel: string;
  acceptedExtensions: string[];
  acceptedMimeTypes: string[];
  acceptAttribute: string;
  multiple: boolean;
  maxFiles: number;
  maxFileSizeMB: number;
  popular?: boolean;
  keywords: string[];
  outputFormat: string;
}

export interface GeneratedOutputFile {
  name: string;
  blob: Blob;
  size: number;
  mimeType: string;
  previewUrl?: string;
}

export interface ConversionResult {
  primaryFile: GeneratedOutputFile;
  individualFiles?: GeneratedOutputFile[];
  summary: string;
  details?: string[];
  originalSize: number;
  outputSize: number;
  pageCount?: number;
  warnings?: string[];
}

export interface ConversionHistoryRecord {
  id: string;
  user_id: string;
  tool_name: string;
  original_filename: string;
  output_filename: string;
  file_size: number;
  status: 'completed' | 'failed';
  created_at: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export type AppPage =
  | 'home'
  | 'tools'
  | 'tool'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'dashboard'
  | 'history'
  | 'profile'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms';
