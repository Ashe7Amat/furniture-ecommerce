import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useIdioma } from '../context/LanguageContext';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import * as api from '../services/api';
import ProductCard from '../components/ProductCard';
import '../styles/NotFound.css';

const NotFound = () => {
  const { t } = useIdioma();
  const [sugerencias, setSugerencias] = useState([]);
  useDocumentMeta({ title: t('notFound.seoTitle'), noindex: true });

  useEffect(() => {
    let activo = true;
    let obtenerMuebles = null;
    try {
      obtenerMuebles = api?.getMuebles;
    } catch {
      obtenerMuebles = null;
    }
    Promise.resolve(typeof obtenerMuebles === 'function' ? obtenerMuebles({ limit: 8 }) : [])
      .then((data) => {
        if (!activo) return;
        const disponibles = (Array.isArray(data) ? data : [])
          .filter((m) => m && m.estado !== 'vendido' && m.estado !== 'alquilado')
          .slice(0, 3);
        setSugerencias(disponibles);
      })
      .catch(() => {
        if (activo) setSugerencias([]);
      });
    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="not-found-page">
      <div className="not-found-hero">
        <span className="not-found-code font-display">404</span>
        <h1>{t('notFound.titulo')}</h1>
        <p className="not-found-desc">{t('notFound.desc')}</p>
        <div className="not-found-actions">
          <Link to="/" className="not-found-btn">{t('notFound.volverInicio')}</Link>
          <Link to="/catalogo" className="not-found-link">{t('notFound.verCatalogo')}</Link>
        </div>
        {/* H40: si buscaba una pieza concreta que ya no está, que pueda preguntar por ella. */}
        <p className="not-found-contacto">
          {t('notFound.contactoPre')} <Link to="/contacto">{t('notFound.escribenos')}</Link> {t('notFound.contactoPost')}
        </p>
      </div>

      {sugerencias.length > 0 && (
        <section className="not-found-suggestions" aria-labelledby="nf-sugerencias-titulo">
          <div className="not-found-suggestions-head">
            <h2 id="nf-sugerencias-titulo">{t('notFound.sugerenciasTitulo')}</h2>
            <p className="not-found-suggestions-sub">{t('notFound.sugerenciasSub')}</p>
          </div>
          <div className="not-found-suggestions-grid">
            {sugerencias.map((m) => (
              <ProductCard key={m.id} mueble={m} nivelTitulo="h3" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default NotFound;
