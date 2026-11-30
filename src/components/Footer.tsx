import React from 'react';
import { FileText } from 'lucide-react';
import type { AppPage, ToolId } from '../types/pdf';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
  onSelectTool: (toolId: ToolId) => void;
}

export function Footer({ onNavigate, onSelectTool }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-md bg-red-600 text-white flex items-center justify-center">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                PaperPress PDF
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Browser-based PDF conversion, editing, and document security suite. Files are processed locally in your browser without forced uploads.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Popular Tools
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectTool('image-to-pdf')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Image to PDF
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectTool('pdf-to-word')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  PDF to Word
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectTool('merge-pdf')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Merge PDF
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectTool('compress-pdf')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Compress PDF
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Website
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tools')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  All 16 PDF Tools
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Contact Information
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>support@paperpresspdf.com</li>
              <li>privacy@paperpresspdf.com</li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="text-red-600 dark:text-red-400 hover:underline font-medium"
                >
                  Send a Support Message
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} PaperPress PDF. All document processing runs client-side in your browser.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              Terms
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
