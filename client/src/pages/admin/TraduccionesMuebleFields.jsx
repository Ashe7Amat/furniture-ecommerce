import { useId, useState } from 'react';
import { IDIOMAS_ADMIN, limpiarTraducciones } from './traduccionesMueble';

const TraduccionesMuebleFields = ({ traducciones = {}, onChange }) => {
  const [abierto, setAbierto] = useState(false);
  const idBase = useId();

  const actualizarCampo = (lang, campo, valor) => {
    const actual = traducciones && typeof traducciones === 'object' ? traducciones : {};
    const siguiente = {
      ...actual,
      [lang]: {
        ...(actual[lang] || {}),
        [campo]: valor,
      },
    };
    onChange(siguiente);
  };

  const totalRellenas = Object.keys(limpiarTraducciones(traducciones)).length;

  return (
    <div className="admin-traducciones">
      <button
        type="button"
        className="admin-traducciones-toggle"
        aria-expanded={abierto}
        onClick={() => setAbierto((prev) => !prev)}
      >
        <span>
          Traducciones opcionales (CA / EN / FR)
          {totalRellenas > 0 && (
            <span className="admin-traducciones-count"> ({totalRellenas}/3)</span>
          )}
        </span>
        <span aria-hidden="true">{abierto ? '▾' : '▸'}</span>
      </button>

      {abierto && (
        <div className="admin-traducciones-panel">
          {IDIOMAS_ADMIN.map(({ codigo, etiqueta }) => {
            const bloque = traducciones?.[codigo] || {};
            const codeUpper = codigo.toUpperCase();
            return (
              <fieldset key={codigo} className="admin-traducciones-fieldset">
                <legend>{etiqueta}</legend>
                <div className="admin-traducciones-grid">
                  <div className="admin-traducciones-campo">
                    <label htmlFor={`${idBase}-${codigo}-nombre`}>Nombre ({codeUpper})</label>
                    <input
                      id={`${idBase}-${codigo}-nombre`}
                      type="text"
                      className="admin-input"
                      value={bloque.nombre || ''}
                      onChange={(e) => actualizarCampo(codigo, 'nombre', e.target.value)}
                    />
                  </div>
                  <div className="admin-traducciones-campo">
                    <label htmlFor={`${idBase}-${codigo}-material`}>Material ({codeUpper})</label>
                    <input
                      id={`${idBase}-${codigo}-material`}
                      type="text"
                      className="admin-input"
                      value={bloque.material || ''}
                      onChange={(e) => actualizarCampo(codigo, 'material', e.target.value)}
                    />
                  </div>
                  <div className="admin-traducciones-campo">
                    <label htmlFor={`${idBase}-${codigo}-epoca`}>Época ({codeUpper})</label>
                    <input
                      id={`${idBase}-${codigo}-epoca`}
                      type="text"
                      className="admin-input"
                      value={bloque.epoca || ''}
                      onChange={(e) => actualizarCampo(codigo, 'epoca', e.target.value)}
                    />
                  </div>
                  <div className="admin-traducciones-campo admin-traducciones-campo--full">
                    <label htmlFor={`${idBase}-${codigo}-descripcion`}>Descripción ({codeUpper})</label>
                    <textarea
                      id={`${idBase}-${codigo}-descripcion`}
                      className="admin-input"
                      rows={2}
                      value={bloque.descripcion || ''}
                      onChange={(e) => actualizarCampo(codigo, 'descripcion', e.target.value)}
                    />
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TraduccionesMuebleFields;
