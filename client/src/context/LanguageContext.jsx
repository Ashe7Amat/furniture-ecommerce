import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CLAVE_IDIOMA, IDIOMA_DEFECTO, esIdiomaValido, traducir } from '../i18n/traducciones';

export const LanguageContext = createContext(null);

export const detectarIdiomaNavegador = () => {
  if (typeof navigator === 'undefined') return IDIOMA_DEFECTO;
  const candidatos = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ];
  for (const etiqueta of candidatos) {
    if (typeof etiqueta !== 'string') continue;
    const codigo = etiqueta.trim().toLowerCase().split(/[-_]/)[0];
    if (esIdiomaValido(codigo)) return codigo;
  }
  return IDIOMA_DEFECTO;
};

const leerIdiomaInicial = () => {
  try {
    const guardado = localStorage.getItem(CLAVE_IDIOMA);
    if (esIdiomaValido(guardado)) return guardado;
  } catch {
    // Modo privado o almacenamiento bloqueado
  }
  return detectarIdiomaNavegador();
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
