import React, { useState } from 'react';
import {
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { AppPage } from '../types/pdf';

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const handleNav = (page: AppPage) => {
    setMobileOpen(false);
    setAccountOpen(false);
    onNavigate(page);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 ${
      active
        ? 'text-red-600 dark:text-red-400 border-red-600 dark:border-red-400'
        : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
    }`;

  const displayName =
    profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md px-1 py-1"
        >
          <span className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            PaperPress
          </span>
        </button>

        {/* Zone 2: Concise Single-Line Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={navLinkClass(currentPage === 'home')}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('tools')}
            className={navLinkClass(currentPage === 'tools' || currentPage === 'tool')}
          >
            All Tools
          </button>
          <button
            type="button"
            onClick={() => handleNav('about')}
            className={navLinkClass(currentPage === 'about')}
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => handleNav('contact')}
            className={navLinkClass(currentPage === 'contact')}
          >
            Contact Us
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className={navLinkClass(
                currentPage === 'dashboard' ||
                  currentPage === 'history' ||
                  currentPage === 'profile'
              )}
            >
              Dashboard
            </button>
          )}
        </nav>

        {/* Zone 3: Theme Toggle + Auth Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {!user ? (
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleNav('signup')}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
              >
                Sign Up
              </button>
            </div>
          ) : (
            <div className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="w-6 h-6 rounded-md bg-red-600 text-white text-xs font-semibold flex items-center justify-center uppercase">
                  {displayName.charAt(0)}
                </span>
                <span className="max-w-[120px] truncate">{displayName}</span>
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => handleNav('dashboard')}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <LayoutDashboard className="w-4 h-4 text-slate-400" />
                    Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('history')}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <History className="w-4 h-4 text-slate-400" />
                    Conversion History
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('profile')}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    Profile Settings
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      handleNav('home');
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('tools')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            All PDF Tools
          </button>
          <button
            type="button"
            onClick={() => handleNav('about')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => handleNav('contact')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            Contact Us
          </button>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('signup')}
                  className="block w-full text-center px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-red-600 hover:bg-red-700"
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('history')}
                  className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  Conversion History
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  Profile Settings
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    handleNav('home');
                  }}
                  className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
