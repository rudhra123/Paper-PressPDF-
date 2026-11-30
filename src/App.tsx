import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { getToolById } from './data/tools';
import { DashboardPage, HistoryPage, ProfilePage } from './pages/AccountPages';
import { AllToolsPage } from './pages/AllToolsPage';
import { ForgotPasswordPage, LoginPage, SignupPage } from './pages/AuthPages';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, PrivacyPolicyPage, TermsPage } from './pages/InfoPages';
import type { AppPage, ToolId } from './types/pdf';

const ToolWorkspacePage = lazy(() =>
  import('./pages/ToolWorkspacePage').then((mod) => ({ default: mod.ToolWorkspacePage }))
);

const RECENT_TOOLS_KEY = 'paperpress-recent-tools';

function parseHashRoute(): { page: AppPage; toolId: ToolId } {
  if (typeof window === 'undefined') return { page: 'home', toolId: 'image-to-pdf' };
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw || raw === 'home') return { page: 'home', toolId: 'image-to-pdf' };

  if (raw.startsWith('tool/')) {
    const maybeId = raw.slice(5) as ToolId;
    if (getToolById(maybeId)) {
      return { page: 'tool', toolId: maybeId };
    }
    return { page: 'tools', toolId: 'image-to-pdf' };
  }

  const validPages: AppPage[] = [
    'home',
    'tools',
    'login',
    'signup',
    'forgot-password',
    'dashboard',
    'history',
    'profile',
    'about',
    'contact',
    'privacy',
    'terms',
  ];

  if (validPages.includes(raw as AppPage)) {
    return { page: raw as AppPage, toolId: 'image-to-pdf' };
  }

  return { page: 'home', toolId: 'image-to-pdf' };
}

function AppShell() {
  const { user, isRecoveryMode } = useAuth();
  const initialRoute = parseHashRoute();

  const [currentPage, setCurrentPage] = useState<AppPage>(initialRoute.page);
  const [selectedToolId, setSelectedToolId] = useState<ToolId>(initialRoute.toolId);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [toolsSearchQuery, setToolsSearchQuery] = useState('');
  const [recentToolIds, setRecentToolIds] = useState<ToolId[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(RECENT_TOOLS_KEY) || '[]');
      return Array.isArray(parsed) ? (parsed as ToolId[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setCurrentPage(next.page);
      if (next.page === 'tool') {
        setSelectedToolId(next.toolId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (isRecoveryMode) {
      setCurrentPage('forgot-password');
    } else if (user && (currentPage === 'login' || currentPage === 'signup')) {
      setCurrentPage('dashboard');
      window.location.hash = '#/dashboard';
    }
  }, [isRecoveryMode, user, currentPage]);

  const navigate = useCallback((page: AppPage) => {
    setCurrentPage(page);
    setQueuedFiles([]);
    if (page !== 'tools') {
      setToolsSearchQuery('');
    }
    window.location.hash = page === 'home' ? '' : `#/${page}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectTool = useCallback((toolId: ToolId, files: File[] = []) => {
    setSelectedToolId(toolId);
    setQueuedFiles(files);
    setCurrentPage('tool');
    window.location.hash = `#/tool/${toolId}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToolUsed = useCallback((toolId: ToolId) => {
    setRecentToolIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const handleSearchAllTools = useCallback((query: string) => {
    setToolsSearchQuery(query);
    setCurrentPage('tools');
    window.location.hash = '#/tools';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar currentPage={currentPage} onNavigate={navigate} />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            recentToolIds={recentToolIds}
            onNavigate={navigate}
            onSelectTool={selectTool}
            onSearchAllTools={handleSearchAllTools}
          />
        )}

        {currentPage === 'tools' && (
          <AllToolsPage
            initialSearch={toolsSearchQuery}
            onSelectTool={(id) => selectTool(id)}
          />
        )}

        {currentPage === 'tool' && (
          <Suspense
            fallback={
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-slate-600 dark:text-slate-400">
                Loading PDF tool workspace...
              </div>
            }
          >
            <ToolWorkspacePage
              toolId={selectedToolId}
              initialFiles={queuedFiles}
              onBackToTools={() => navigate('tools')}
              onToolUsed={handleToolUsed}
            />
          </Suspense>
        )}

        {currentPage === 'login' && <LoginPage onNavigate={navigate} />}
        {currentPage === 'signup' && <SignupPage onNavigate={navigate} />}
        {currentPage === 'forgot-password' && <ForgotPasswordPage onNavigate={navigate} />}

        {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} />}
        {currentPage === 'history' && <HistoryPage onNavigate={navigate} />}
        {currentPage === 'profile' && <ProfilePage onNavigate={navigate} />}

        {currentPage === 'about' && <AboutPage onNavigate={navigate} />}
        {currentPage === 'contact' && <ContactPage />}
        {currentPage === 'privacy' && <PrivacyPolicyPage />}
        {currentPage === 'terms' && <TermsPage />}
      </main>

      <Footer onNavigate={navigate} onSelectTool={(id) => selectTool(id)} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
