import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
// @ts-ignore Vite handles CSS imports during the build.
import './style.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Unable to start TaskFlow: root element was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
