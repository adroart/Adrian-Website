
// Self-hosted fonts — eliminates Google Fonts external request
import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/karla/300.css';
import '@fontsource/karla/400.css';
import '@fontsource/karla/500.css';
import '@fontsource/karla/600.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/600.css';
import '@fontsource/lora/400-italic.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// Lazy so production visitors never fetch the walkthrough chunk; the module is
// only requested when the dev-only branch below actually renders it.
const DevWalkthrough = React.lazy(() => import('./components/walkthrough/Walkthrough'));
import './src/index.css';
import App from './App';
import { captureInvitationFromAddressBar } from './utils/invitationLink';
import { LAUNCH_FLAGS } from './launchFlags';
import { isMissingPageFile, recoverFromPublish } from './utils/publishRecovery';

// An invitation link carries its token in the fragment. Take it off the address
// bar before anything else runs; keep it for this tab only when the journey is on.
captureInvitationFromAddressBar(window.location, window.history, { keep: LAUNCH_FLAGS.livingLegacy });

const statusEl = document.getElementById('loader-status');
if (statusEl) statusEl.innerText = "Loading Modules...";


interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  recovering: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, recovering: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, recovering: isMissingPageFile(error) };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("React Error Boundary Caught:", error, errorInfo);
    if (isMissingPageFile(error)) {
      void recoverFromPublish(error).then(reloading => {
        if (!reloading) this.setState({ recovering: false });
      });
    }
  }

  render() {
    if (this.state.hasError && this.state.recovering) {
      return (
        <p role="status" style={{ minHeight: '100vh', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          One moment…
        </p>
      );
    }

    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', fontFamily: 'monospace', color: '#7f1d1d', background: '#fef2f2', height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h1 style={{ fontSize: 'var(--text-title)', marginBottom: '20px' }}>Something went wrong</h1>
          <p style={{marginBottom: '20px'}}>This part of the studio could not open.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: '20px', padding: '10px 20px', background: '#262321', color: '#f5f4f0', border: 'none', cursor: 'pointer', fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: '2px' }}
          >
            Try again
          </button>
          <a href="/admin" style={{ marginTop: '18px', color: '#7f1d1d' }}>Return to Admin</a>
        </div>
      );
    }

    return this.props.children;
  }
}

const mountApp = () => {
    if (statusEl) statusEl.innerText = "Mounting Interface...";
    const rootElement = document.getElementById('root');

    if (!rootElement) {
        console.error("Fatal: No root element found.");
        return;
    }

    try {
        rootElement.innerHTML = '';

        const root = createRoot(rootElement);
        // Dev builds only: /dev/walkthrough mounts the guided walkthrough rail
        // standalone, outside the site router. The ceremony chapters carry their
        // own MemoryRouter, and a Router cannot render inside another Router, so
        // the walkthrough must never mount under BrowserRouter.
        const devWalkthrough = typeof import.meta !== 'undefined'
            && Boolean(import.meta.env?.DEV)
            && window.location.pathname.startsWith('/dev/walkthrough');
        root.render(
            <ErrorBoundary>
                {devWalkthrough
                    ? <React.Suspense fallback={null}><DevWalkthrough /></React.Suspense>
                    : <BrowserRouter><App /></BrowserRouter>}
            </ErrorBoundary>
        );
    } catch (e) {
        console.error("Fatal: React failed to mount.", e);
        rootElement.innerHTML = `<div style="padding:40px; color:red; font-family:monospace;">Fatal: Failed to mount application.<br/><br/>${e}</div>`;
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
} else {
    mountApp();
}
