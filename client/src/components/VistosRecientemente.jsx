import { useEffect, useMemo, useState } from 'react';
import { getMuebles } from '../services/api';
import { obtenerVistosRecientemente } from '../utils/vistosRecientemente';
import { useIdioma } from '../context/LanguageContext';
import ProductCard from './ProductCard';
import '../styles/VistosRecientemente.css';

export default function VistosRecientemente({ excluirId = null, muebles = null }) {
  const [catalogoCargado, setCatalogoCargado] = useState([]);
  const { t } = useIdioma();

  const ids = useMemo(() => {
    const todos = obtenerVistosRecientemente();
    if (!excluirId) return todos;
    return todos.filter((id) => id !== String(excluirId));
  }, [excluirId]);

  useEffect(() => {
    if (Array.isArray(muebles) || ids.length === 0) return undefined;
    let activo = true;
    Promise.resolve(getMuebles())
      .then((lista) => {
        if (!activo || !Array.isArray(lista)) return;
        setCatalogoCargado(lista);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [muebles, ids]);

  const fuente = Array.isArray(muebles) ? muebles : catalogoCargado;

  const piezas = useMemo(() => {
    if (ids.length === 0 || !Array.isArray(fuente) || fuente.length === 0) return [];
    const mapa = new Map(fuente.map((m) => [String(m.id), m]));
    return ids.map((id) => mapa.get(id)).filter(Boolean);
  }, [ids, fuente]);

  if (piezas.length === 0) return null;

  return (
    <section className="vistos-recientemente" aria-labelledby="vistos-recientemente-titulo">
      <h2 id="vistos-recientemente-titulo" className="vistos-recientemente-titulo font-display">
        {t('recent.titulo')}
      </h2>
      <div className="vistos-recientemente-grid">
        {piezas.map((mueble) => (
          <ProductCard key={mueble.id} mueble={mueble} nivelTitulo="h3" />
        ))}
      </div>
    </section>
  );
}
