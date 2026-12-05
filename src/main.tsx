import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

// GitHub Pages の 404 フォールバックから渡された URL を復元します。
const redirectPath = new URLSearchParams(window.location.search).get('p');
if (redirectPath) {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  const routePath = redirectPath.startsWith('/') ? redirectPath : `/${redirectPath}`;
  window.history.replaceState(null, '', `${basePath}${routePath}`);
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root was not found.');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
