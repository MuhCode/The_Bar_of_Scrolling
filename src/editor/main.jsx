import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './editor.css';
import './components.css';
import './richText.css';
import './modals.css';
import { App } from './App.jsx';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
