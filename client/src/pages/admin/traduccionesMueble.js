export const IDIOMAS_ADMIN = [
  { codigo: 'ca', etiqueta: 'CA · Català' },
  { codigo: 'en', etiqueta: 'EN · English' },
  { codigo: 'fr', etiqueta: 'FR · Français' },
];

export const limpiarTraducciones = (traducciones) => {
  if (!traducciones || typeof traducciones !== 'object') return {};
  const resultado = {};
  for (const { codigo } of IDIOMAS_ADMIN) {
    const bloque = traducciones[codigo];
    if (!bloque || typeof bloque !== 'object') continue;
    const campos = {};
    for (const campo of ['nombre', 'material', 'epoca', 'descripcion']) {
      const val = typeof bloque[campo] === 'string' ? bloque[campo].trim() : '';
      if (val) campos[campo] = val;
    }
    if (Object.keys(campos).length > 0) resultado[codigo] = campos;
  }
  return resultado;
};
