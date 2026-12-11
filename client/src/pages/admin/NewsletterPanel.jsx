import { useCallback, useContext, useEffect, useState } from 'react';
import { ToastContext } from '../../context/ToastContext';
import { getAdminNewsletter, exportarNewsletterCsv } from '../../services/api';
import { descargarArchivo } from '../../utils/descargarArchivo';
import { fechaMensaje } from './mensajes';

// Subvista de suscriptores de la newsletter dentro de la pestaña Mensajes.
const NewsletterPanel = () => {
  const { showToast } = useContext(ToastContext);
  const [suscriptores, setSuscriptores] = useState([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [exportando, setExportando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(false);
    const res = await getAdminNewsletter();
    if (!res) {
      setError(true);
      setCargando(false);
      return;
    }
    const lista = Array.isArray(res.suscriptores) ? res.suscriptores : [];
    setSuscriptores(lista);
    setTotal(typeof res.total === 'number' ? res.total : lista.length);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleExportar = async () => {
    setExportando(true);
    const resultado = await exportarNewsletterCsv();
    setExportando(false);
    if (!resultado) {
      showToast('No se pudieron exportar los suscriptores', 'error');
      return;
    }
    descargarArchivo(resultado.blob, resultado.nombreArchivo);
    showToast('Suscriptores exportados', 'success');
  };

  return (
    <section className="newsletter-panel" aria-label="Suscriptores de la newsletter">
      <div className="newsletter-panel-head">
        <p className="newsletter-panel-count">
          {cargando
            ? 'Cargando suscriptores…'
            : `${total} suscriptor${total === 1 ? '' : 'es'}`}
        </p>
        <button
          type="button"
          className="admin-btn-ghost"
          onClick={handleExportar}
          disabled={exportando}
        >
          {exportando ? 'Exportando…' : 'Exportar newsletter (CSV)'}
        </button>
      </div>

      {error ? (
        <div className="mensajes-error" role="alert">
          <p>No se pudieron cargar los suscriptores.</p>
          <button type="button" className="admin-btn-ghost" onClick={cargar}>
            Reintentar
          </button>
        </div>
      ) : !cargando && suscriptores.length === 0 ? (
        <p className="inventory-empty">Todavía no hay suscriptores en la newsletter.</p>
      ) : !cargando ? (
        <div className="admin-table-container">
          <table className="mensajes-tabla admin-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Fecha de alta</th>
              </tr>
            </thead>
            <tbody>
              {suscriptores.map((s) => (
                <tr key={s.id || s.email}>
                  <td>{s.email}</td>
                  <td>{s.created_at ? fechaMensaje(s.created_at) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
};

export default NewsletterPanel;
