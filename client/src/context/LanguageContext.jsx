import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CLAVE_IDIOMA, IDIOMA_DEFECTO, esIdiomaValido, traducir } from '../i18n/traducciones';

export const LanguageContext = createContext(null);

const leerIdiomaInicial = () => {
  try {
    const guardado = localStorage.getItem(CLAVE_IDIOMA);
    return esIdiomaValido(guardado) ? guardado : IDIOMA_DEFECTO;
  } catch {
    return IDIOMA_DEFECTO;
  }
};

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(leerIdiomaInicial);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((nuevoLang) => {
    const limpio = esIdiomaValido(nuevoLang) ? nuevoLang : IDIOMA_DEFECTO;
    setLangState(limpio);
    try {
      localStorage.setItem(CLAVE_IDIOMA, limpio);
    } catch {
      // Modo privado o almacenamiento bloqueado
    }
  }, []);

  const t = useCallback((clave, vars) => traducir(lang, clave, vars), [lang]);

  const valor = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={valor}>{children}</LanguageContext.Provider>;
};

const FALLBACK_T = (clave, vars) => traducir(IDIOMA_DEFECTO, clave, vars);
const FALLBACK_CONTEXTO = {
  lang: IDIOMA_DEFECTO,
  setLang: () => {},
  t: FALLBACK_T,
};

export const useIdioma = () => useContext(LanguageContext) || FALLBACK_CONTEXTO;
