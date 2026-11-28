import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {AuthGate} from './components/AuthGate.tsx';
import {BackgroundHosts} from './components/BackgroundHosts.tsx';
import {EmbedView, getEmbedMapCode} from './components/EmbedView.tsx';
import {TermsView} from './components/TermsView.tsx';
import './index.css';

// public/404.html stores the path it was asked for, so deep links such as
// /embed/CAG-ABC123 or /terms survive static hosting (GitHub Pages) with no server rewrites.
try {
  const saved = sessionStorage.getItem('cubio_spa_redirect');
  if (saved && saved.startsWith('/')) {
    sessionStorage.removeItem('cubio_spa_redirect');
    window.history.replaceState(null, '', saved);
  }
} catch {}

function isFramed(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent: we ARE framed
  }
}

const path = window.location.pathname;
const embedCode = getEmbedMapCode(path);
const isTerms = /^\/terms\/?$/i.test(path);

registerSW({
  immediate: true,
});

const root = createRoot(document.getElementById('root')!);

if (embedCode) {
  // /embed/{map code} is the ONLY page allowed inside someone else's site.
  root.render(<EmbedView code={embedCode} />);
} else if (isFramed()) {
  root.render(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f172a',
        color: '#fff',
        fontFamily: 'system-ui, sans-serif',
        textAlign: 'center',
        padding: 24,
      }}
    >
      <div>
        <div style={{fontSize: 18, fontWeight: 800, marginBottom: 8}}>Cubio can't be embedded here</div>
        <div style={{fontSize: 14, opacity: 0.8, marginBottom: 12}}>
          Only maps can be embedded, using their /embed/ link.
        </div>
        <a
          href="https://cubioplay.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{color: '#7dd3fc', fontWeight: 700}}
        >
          Open cubioplay.com
        </a>
      </div>
    </div>
  );
} else if (isTerms) {
  root.render(
    <TermsView
      onBack={() => {
        window.location.href = '/';
      }}
    />
  );
} else {
  root.render(
    <AuthGate>
      <App />
      <BackgroundHosts />
    </AuthGate>
  );
}
