import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __PAPERPRESS_MOUNTED__?: boolean;
  }
}

const rootElement = document.getElementById('root');

if (rootElement) {
  try {
    createRoot(rootElement).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>
    );
    window.__PAPERPRESS_MOUNTED__ = true;
  } catch (err) {
    console.error('Failed to mount application:', err);
    rootElement.innerHTML =
      '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;text-align:center;"><div><h1 style="font-size:20px;margin:0 0 8px;">Unable to load PaperPress PDF</h1><p style="font-size:14px;color:#475569;margin:0 0 16px;">Please refresh the page or check that all site assets loaded properly.</p><button onclick="window.location.reload()" style="padding:10px 18px;border-radius:8px;border:none;background:#dc2626;color:#fff;font-weight:600;cursor:pointer;">Reload Page</button></div></div>';
  }
}
