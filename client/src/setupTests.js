// Se carga automáticamente antes de cada archivo de test (ver vite.config.js).
// Añade los matchers de jest-dom (toBeInTheDocument, toHaveTextContent, etc.) a expect().
import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 15000 });

// Por defecto en tests jsdom simulamos navegador en español para preservar la caracterización base;
// LanguageContext.test.jsx sobrescribe estas propiedades cuando prueba otros locales.
if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
  Object.defineProperty(navigator, 'language', { value: 'es-ES', configurable: true });
  Object.defineProperty(navigator, 'languages', { value: ['es-ES', 'es'], configurable: true });
}
