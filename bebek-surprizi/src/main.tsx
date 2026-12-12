import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Yalnızca 2 kalınlık; tarayıcı unicode-range sayesinde sadece latin + latin-ext (ğ, ş, ı, İ) dosyalarını indirir.
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './styles.css';
import App from './App';

const boot = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// Test linki derlemesinde API tarayıcıda taklit edilir; gerçek derlemede bu dal tamamen silinir.
if (import.meta.env.MODE === 'demo' || import.meta.env.MODE === 'static') {
  // Paylaşım linki açıkken adres değişirse (#k=...) sayfayı baştan kur.
  if (import.meta.env.MODE === 'static') window.addEventListener('hashchange', () => window.location.reload());
  import('./lib/demoApi').then((m) => {
    m.installDemoApi();
    boot();
  });
} else {
  boot();
}
