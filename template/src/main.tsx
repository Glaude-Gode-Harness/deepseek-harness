import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyThemeTokensToDocument, loadSavedDesignTheme } from './lib/themeEngine';
import { DEFAULT_STYLE_SHEET_CONTROLS } from '../shared/uiShellSpec';

applyThemeTokensToDocument(loadSavedDesignTheme(), DEFAULT_STYLE_SHEET_CONTROLS, 'Desktop');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
