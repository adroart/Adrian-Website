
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
// Version 2 display capitals (thin, widely spaced). Only downloaded where a .v2 room uses it.
import '@fontsource/jost/300.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// Lazy so production visitors never fetch the walkthrough chunk; the module is
// only requested when the dev-only branch below actually renders it.
const DevWalkthrough = React.lazy(() => import('./components/walkthrough/Walkthrough'));
import { MOUNT, routePath, withMount } from './utils/v2/mount';
import './src/index.css';
import App from './App';
import { captureInvitationFragment } from './components/collector/invitationLink';
import { captureKeepArrival } from './components/collector/keepIt/arrival';
import { captureInvitationFromAddressBar } from './utils/invitationLink';
import { LAUNCH_FLAGS } from './launchFlags';
import { isMissingPageFile, recoverFromPublish } from './utils/publishRecovery';

// Version 2 marks the page so the older screens it still shows (not found, sign in, invoice)
// keep its 12px floor for small words (master.css, html[data-v2]). The live site is unchanged.
if (LAUNCH_FLAGS.artExperience) document.documentElement.dataset.v2 = '';

// An invitation link carries its secret after the #. Take it off the address bar
// before anything else runs. It is held in memory for this page, and kept for
// this tab (so it survives signing in) only when the journey is on.
const arrivedAt = { hash: window.location.hash, search: window.location.search, pathname: window.location.pathname };
captureInvitationFromAddressBar(arrivedAt, window.history, { keep: LAUNCH_FLAGS.livingLegacy });
captureInvitationFragment(arrivedAt, window.history);
// So does the scanned underside of a piece, and a link sent to a backup email.
captureKeepArrival(arrivedAt, window.history);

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
      const inAdmin = routePath(window.location.pathname).startsWith('/admin');
      return (
        <div className="bg-surface-page text-wood-900 font-body min-h-screen p-10 flex flex-col items-center justify-center text-center">
          <h1 className="font-display mb-5" style={{ fontSize: 'var(--text-title)' }}>Something went wrong</h1>
          <p className="mb-5">This part of the studio could not open.</p>
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary mt-5">
            Try again
          </button>
          <a href={withMount(inAdmin ? '/admin' : '/')} className="font-label text-xs uppercase tracking-[0.2em] underline underline-offset-4 mt-6">
            {inAdmin ? 'Return to Admin' : 'Back to the opening'}
          </a>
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
                    : <BrowserRouter basename={MOUNT || undefined}><App /></BrowserRouter>}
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
