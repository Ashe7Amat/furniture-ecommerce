import { useContext } from 'react';
import { ToastContext } from '../../../context/ToastContext';
import { createMueble } from '../../../services/api';
import SelectorCategoria from '../SelectorCategoria';
import { idDeCategoria } from '../categorias';
import useEstadoEnvio from '../hooks/useEstadoEnvio';
import TraduccionesMuebleFields from '../TraduccionesMuebleFields';
import { limpiarTraducciones } from '../traduccionesMueble';
import { prepararFotos, textoOptimizando, textoDemasiadoPeso } from '../../../utils/imagen';
import { BRAND } from '../../../theme/brand.config';

// Pestaña "Añadir Mueble". El formulario (formData, files) vive en el contenedor, así que lo escrito
// se conserva al cambiar de pestaña (H13). El estado del envío es solo de este formulario (H14,
// ver hooks/useEstadoEnvio.js): no se conserva al cambiar de pestaña.
const CrearMuebleTab = ({ categorias, formData, setFormData, files, setFiles, recargarMuebles, irA }) => {
  const { showToast } = useContext(ToastContext);
  const envio = useEstadoEnvio();

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (envio.enviando) return; // ya hay un envío en curso (p. ej. un doble clic o Intro)
    envio.empezar('Guardando producto...');

    // Las fotos se reducen antes de subirlas (H24, ver utils/imagen.js): todas van en la misma
    // petición, y Vercel rechaza las de más de 4,5 MB. Si ni así caben, no se manda nada.
    let fotos = files;
    if (files.length > 0) {
      const preparadas = await prepararFotos(files, { alProgreso: (n, total) => envio.empezar(textoOptimizando(n, total)) });
      if (!preparadas.caben) {
        envio.acabarMal(textoDemasiadoPeso(preparadas.peso, files.length));
        showToast('Las fotos pesan demasiado', 'error');
        return;
      }
      fotos = preparadas.fotos;
      envio.empezar('Guardando producto...');
    }

    const formDataToSend = new FormData();
    formDataToSend.append('nombre', formData.nombre);
    formDataToSend.append('categoria', formData.categoria);
    const categoriaId = idDeCategoria(categorias, formData.categoria);
    if (categoriaId !== undefined) formDataToSend.append('categoria_id', categoriaId);
    formDataToSend.append('descripcion', formData.descripcion);
    if (formData.precio_venta) formDataToSend.append('precio_venta', formData.precio_venta);
    if (formData.precio_alquiler) formDataToSend.append('precio_alquiler', formData.precio_alquiler);
    if (formData.stock !== undefined && formData.stock !== '') formDataToSend.append('stock', formData.stock);
    if (formData.medidas) formDataToSend.append('medidas', formData.medidas);
    if (formData.material) formDataToSend.append('material', formData.material);
    if (formData.epoca) formDataToSend.append('epoca', formData.epoca);
    const traduccionesLimpias = limpiarTraducciones(formData.traducciones);
    if (Object.keys(traduccionesLimpias).length > 0) {
      formDataToSend.append('traducciones', JSON.stringify(traduccionesLimpias));
    }
    formDataToSend.append('estado', formData.estado);

    for (const foto of fotos) {
      formDataToSend.append('imagenes', foto);
    }

    const res = await createMueble(formDataToSend);
    if (res) {
      envio.acabarBien();
      showToast('Producto añadido con éxito al catálogo', 'success');
      setFormData({
        nombre: '',
        categoria: '',
        descripcion: '',
        precio_venta: '',
        precio_alquiler: '',
        stock: '1',
        medidas: '',
        material: '',
        epoca: '',
        traducciones: {},
        estado: 'disponible'
      });
      setFiles([]);
      const fileInput = document.getElementById('mueble-file-input');
      if (fileInput) fileInput.value = '';
      recargarMuebles();
      irA('inventario');
    } else {
      envio.acabarMal('Error al guardar en base de datos.');
      showToast('Error al guardar producto', 'error');
    }
  };

  return (
    <div className="admin-view fade-in">
      <div className="admin-view-head"><h2 className="admin-title-h2">Añadir Nuevo Producto</h2></div>
      <form onSubmit={handleSubmit} className="admin-form">
        <input className="admin-input" name="nombre" placeholder="Nombre del mueble" value={formData.nombre} onChange={handleInputChange} required />
        <SelectorCategoria categorias={categorias} name="categoria" value={formData.categoria} onChange={handleInputChange} />
        {/* A5: la referencia la pone siempre el servidor, con el código de la categoría elegida
            (utils/referencia.js); aquí solo se avisa. No se puede escribir a mano. */}
        <div className="field-group">
          <span className="field-label admin-label">Referencia:</span>
          <p className="field-ref-auto">{`Se generará automáticamente (${BRAND.prefijoSku}-XXX-000)`}</p>
        </div>
        <textarea className="admin-input" name="descripcion" placeholder="Descripción detallada" value={formData.descripcion} onChange={handleInputChange} required />
        <div className="admin-form-row">
          <input className="admin-input" name="precio_venta" type="number" placeholder="Precio Venta (€)" value={formData.precio_venta} onChange={handleInputChange} />
          <input className="admin-input" name="precio_alquiler" type="number" placeholder="Precio Alquiler (€/día)" value={formData.precio_alquiler} onChange={handleInputChange} />
        </div>

        <div className="admin-form-row">
          <input className="admin-input" name="stock" type="number" min="0" max="9999" placeholder="Stock (unidades)" aria-label="Stock (unidades)" value={formData.stock ?? '1'} onChange={handleInputChange} />
          <input className="admin-input" name="medidas" type="text" placeholder="Medidas (ej. 140 x 50 x 80 cm)" aria-label="Medidas" value={formData.medidas || ''} onChange={handleInputChange} />
        </div>

        <div className="admin-form-row">
          <input className="admin-input" name="material" type="text" placeholder="Material (ej. Roble macizo)" aria-label="Material" value={formData.material || ''} onChange={handleInputChange} />
          <input className="admin-input" name="epoca" type="text" placeholder="Año / Época (ej. Años 60)" aria-label="Año o época" value={formData.epoca || ''} onChange={handleInputChange} />
        </div>

        <select className="admin-select" name="estado" aria-label="Estado del mueble" value={formData.estado} onChange={handleInputChange}>
          <option value="disponible">Disponible</option>
          <option value="vendido">Vendido</option>
          <option value="alquilado">Alquilado</option>
        </select>

        <TraduccionesMuebleFields
          traducciones={formData.traducciones || {}}
          onChange={(traducciones) => setFormData({ ...formData, traducciones })}
        />

        <div className="file-input-wrapper">
          <label className="admin-label" htmlFor="mueble-file-input">Imágenes (Selecciona varias):</label>
          <input type="file" id="mueble-file-input" multiple accept="image/*" onChange={handleFileChange} aria-label="Imágenes del mueble" required />
        </div>

        <button type="submit" className="admin-btn admin-btn-primary" disabled={envio.enviando}>Guardar Producto</button>
      </form>
      {envio.mensaje && <p className="admin-status">{envio.mensaje}</p>}
    </div>
  );
};

export default CrearMuebleTab;
