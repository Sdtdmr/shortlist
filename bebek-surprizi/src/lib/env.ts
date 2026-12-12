/** "npm run build:demo" ile üretilen, sunucusuz test/önizleme derlemesi mi? */
export const DEMO_BUILD = import.meta.env.MODE === 'demo';
/** "npm run build:static": GitHub Pages için tek dosyalık sürüm (cinsiyet şifreli olarak linkte). */
export const STATIC_BUILD = import.meta.env.MODE === 'static';
/** Sunucu yok: API tarayıcıda yanıtlanır, ebeveyn paneli kapalı. */
export const NO_SERVER = DEMO_BUILD || STATIC_BUILD;
