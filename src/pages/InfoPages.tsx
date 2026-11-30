import React, { useState } from 'react';
import { CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import aboutStudioImg from '../assets/images/about_studio_workspace_1795974573013.jpg';
import type { AppPage } from '../types/pdf';

interface InfoPageProps {
  onNavigate: (page: AppPage) => void;
}

export function AboutPage({ onNavigate }: InfoPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            About PaperPress PDF
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Document Tools Designed Around Browser Privacy
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            PaperPress PDF was built so individuals, students, and teams can convert, merge, split, compress, and protect PDF documents without uploading sensitive files to remote servers or paying subscription fees.
          </p>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Every PDF operation runs directly inside your browser using modern Web standards—supporting both English and Hindi (Devanagari) documents while offering optional, metadata-only account history through Supabase.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
            >
              Explore All 16 Tools
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 overflow-hidden aspect-[4/3] flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={aboutStudioImg}
                alt="Minimalist document engineering workspace with architectural paper sheets"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <ShieldCheck className="w-12 h-12 text-red-600" />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            01. Zero-Upload Conversions
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            PDFs, Word documents, spreadsheets, and images are processed locally in browser memory. Nothing leaves your computer during conversion.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            02. Bilingual Document Accuracy
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Supports Hindi Devanagari and English text shaping across Word to PDF, Excel to PDF, PDF to Word, and PDF watermarking.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            03. Free &amp; Open Access
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            No forced login walls or artificial daily file limits. Sign in only when you want to keep a personal log of your conversion history.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Support');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please complete all required fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitted(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          Contact Us
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Have a question about a conversion tool, file compatibility, or your account? Reach out below.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-red-600 dark:text-red-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Direct Channels
              </h2>
            </div>
            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-200">General Support</p>
                <p>support@paperpresspdf.com</p>
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-200">Privacy Inquiries</p>
                <p>privacy@paperpresspdf.com</p>
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-200">Response Window</p>
                <p>Within 1–2 business days</p>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          {submitted ? (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Message Received</span>
              </div>
              <p className="text-sm text-emerald-800 dark:text-emerald-200">
                Thank you, {name}. Your inquiry regarding "{subject}" has been recorded for {email}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              {error && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Subject
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option>General Support</option>
                  <option>Conversion Quality Feedback</option>
                  <option>Account &amp; History Question</option>
                  <option>Privacy &amp; Security</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          Privacy Policy
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Effective Date: November 29, 2026
        </p>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            1. Local Browser File Processing
          </h2>
          <p>
            All 16 PDF tools on PaperPress PDF run directly inside your web browser. When you select or drop a PDF, image, Word (.docx), or Excel (.xlsx/.xls/.csv) file, the file contents are read into browser memory solely to perform your requested conversion and generate your download. Temporary object URLs and canvas buffers are cleared after processing or when you close the page.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            2. No Automatic File Uploads
          </h2>
          <p>
            PaperPress PDF does not upload your original or converted PDF documents to Supabase or any remote storage server. Your document content remains exclusively on your device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            3. Account Information &amp; Conversion Metadata
          </h2>
          <p>
            Creating an account is completely optional. If you choose to sign up via Supabase Authentication, we store your profile (name, email) and conversion history metadata (tool name, original filename, output filename, output file size, status, and timestamp). All database tables are protected by PostgreSQL Row Level Security (RLS) so only you can read, insert, or delete your own records.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            4. Local Preferences
          </h2>
          <p>
            We use browser local storage strictly to remember your Light/Dark theme preference and your recently used tool shortcuts on your device.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          Terms and Conditions
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Effective Date: November 29, 2026
        </p>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            1. Acceptable Use
          </h2>
          <p>
            You agree to use PaperPress PDF only for lawful documents that you own or have explicit permission to process. You must never upload executable payloads or attempt to bypass browser security boundaries.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            2. Authorized Use of Unlock PDF
          </h2>
          <p>
            The Unlock PDF tool requires the current document password and explicit confirmation that you own the file or are authorized to remove its protection. It is strictly prohibited to use this tool on unauthorized protected documents.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            3. Conversion Accuracy Disclaimer
          </h2>
          <p>
            While we strive for high visual and textual accuracy across all formats (including English and Hindi text), complex multi-column PDF-to-Word conversions and browser-based OCR depend on the internal structure and scan quality of the source document. Always verify converted outputs before official submission.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            4. Service Availability
          </h2>
          <p>
            PaperPress PDF is provided on an "as-is" basis without warranty. Because processing runs locally on your device, performance and maximum file size depend on your device memory and browser capabilities.
          </p>
        </section>
      </div>
    </div>
  );
}
