import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Yalnızca 2 kalınlık; tarayıcı unicode-range sayesinde sadece latin + latin-ext (ğ, ş, ı, İ) dosyalarını indirir.
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
