import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider, useIdioma, detectarIdiomaNavegador } from './LanguageContext';
import { CLAVE_IDIOMA } from '../i18n/traducciones';

const fijarIdiomaNavegador = (language, languages) => {
  Object.defineProperty(navigator, 'language', { value: language, configurable: true });
  Object.defineProperty(navigator, 'languages', { value: languages, configurable: true });
};

const Probe = () => {
  const { lang, setLang, t } = useIdioma();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="texto">{t('cart.titulo', { count: 2 })}</span>
      <button type="button" onClick={() => setLang('en')}>EN</button>
      <button type="button" onClick={() => setLang('ca')}>CA</button>
      <button type="button" onClick={() => setLang('fr')}>FR</button>
      <button type="button" onClick={() => setLang('invalido')}>BAD</button>
    </div>
  );
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'es';
});

afterEach(() => {
  fijarIdiomaNavegador('es-ES', ['es-ES', 'es']);
});

describe('LanguageContext / useIdioma', () => {
  it('fuera de LanguageProvider devuelve español y no rompe componentes aislados', async () => {
    const user = userEvent.setup();
    render(<Probe />);
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
    expect(screen.getByTestId('texto')).toHaveTextContent('Tu Cesta (2)');
    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
  });

  it('arranca en es, cambia a en/ca, guarda en localStorage y actualiza document.documentElement.lang', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('es');
    expect(document.documentElement.lang).toBe('es');

    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(screen.getByTestId('texto')).toHaveTextContent('Your Bag (2)');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('en');
    expect(document.documentElement.lang).toBe('en');

    await user.click(screen.getByRole('button', { name: 'CA' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('ca');
    expect(screen.getByTestId('texto')).toHaveTextContent('La teva cistella (2)');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('ca');
    expect(document.documentElement.lang).toBe('ca');

    await user.click(screen.getByRole('button', { name: 'FR' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('fr');
    expect(screen.getByTestId('texto')).toHaveTextContent('Votre Panier (2)');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');

    await user.click(screen.getByRole('button', { name: 'BAD' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('es');
  });

  it('lee el idioma válido guardado previamente e ignora valores inválidos o errores de localStorage', async () => {
    const user = userEvent.setup();
    localStorage.setItem(CLAVE_IDIOMA, 'ca');
    const { unmount } = render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId('lang')).toHaveTextContent('ca');
    unmount();

    localStorage.setItem(CLAVE_IDIOMA, 'de');
    const { unmount: unmount2 } = render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
    unmount2();

    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const spySet = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    spy.mockRestore();
    spySet.mockRestore();
  });

  it('detecta automáticamente el idioma del navegador en primera visita sin escribir en localStorage', () => {
    fijarIdiomaNavegador('ca-ES', ['ca-ES', 'es']);
    const { unmount: u1 } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('ca');
    expect(document.documentElement.lang).toBe('ca');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
    u1();

    fijarIdiomaNavegador('en-US', ['en-US', 'en']);
    const { unmount: u2 } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
    u2();

    fijarIdiomaNavegador('fr-FR', ['fr-FR']);
    const { unmount: u3 } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('fr');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
    u3();

    // Prioridad en navigator.languages (salta idiomas no soportados y elige el primero válido)
    fijarIdiomaNavegador('de-DE', ['de-DE', 'ca-ES-valencia', 'en-GB']);
    const { unmount: u4 } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('ca');
    u4();

    // Si navigator.languages no es un array, usa navigator.language
    fijarIdiomaNavegador('fr_CA', undefined);
    const { unmount: u5 } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('fr');
    u5();

    // Idioma no soportado cae a español por defecto
    fijarIdiomaNavegador('de-DE', ['de-DE', 'it-IT']);
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('es');
  });

  it('respeta la elección manual en localStorage por encima del idioma del navegador', async () => {
    const user = userEvent.setup();
    fijarIdiomaNavegador('en-US', ['en-US', 'en']);
    localStorage.setItem(CLAVE_IDIOMA, 'fr');

    const { unmount } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('fr');
    unmount();

    // Sin preferencia previa detecta EN, pero al elegir CA manualmente se guarda en localStorage
    localStorage.clear();
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    await user.click(screen.getByRole('button', { name: 'CA' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('ca');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('ca');
  });

  it('detectarIdiomaNavegador maneja navigator ausente o entradas no string', () => {
    fijarIdiomaNavegador(null, [123, null, 'es-419']);
    expect(detectarIdiomaNavegador()).toBe('es');

    vi.stubGlobal('navigator', undefined);
    expect(detectarIdiomaNavegador()).toBe('es');
    vi.unstubAllGlobals();
  });
});
