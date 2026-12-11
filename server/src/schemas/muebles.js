const { z } = require('zod');
const { requerido } = require('./comunes');

const ESTADOS_MUEBLE = ['disponible', 'vendido', 'alquilado'];

// crearMueble/editarMueble llegan como multipart/form-data (por las fotos, vía multer): TODOS
// los campos de texto llegan como string, incluso los números y los booleanos ("true"/"false").
// Este validador acepta ese string y lo convierte al tipo real, igual que hacía antes el
// parseFloat()/comparación manual en el controlador -- pero ahora rechaza con un mensaje claro
// un precio que no sea un número, en vez de guardar NaN en la base de datos.
// Una cadena vacía o solo de espacios cuenta como "sin precio": Number('   ') vale 0 en
// JavaScript (no NaN), así que sin el .trim() de esta comprobación un precio pegado con
// espacios de más se guardaría como 0 en vez de quedar vacío o rechazarse.
const esVacio = (valor) =>
  valor === null || valor === undefined || (typeof valor === 'string' && valor.trim() === '');
const precioOpcional = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((valor) => (esVacio(valor) ? null : Number(valor)))
  .refine((valor) => valor === null || Number.isFinite(valor), {
    message: 'El precio debe ser un número.'
  })
  .refine((valor) => valor === null || valor >= 0, { message: 'El precio no puede ser negativo.' });

const booleanDeFormulario = z
  .union([z.boolean(), z.string()])
  .transform((valor) => valor === true || valor === 'true');

// categoria_id: opcional (migración A, ver docs/tarea3-diseno.md -- doble escritura durante la
// transición). Igual que precioOpcional, admite vacío/ausente como "no lo mandaron" (el
// controlador resuelve entonces desde `categoria` por nombre), y rechaza cualquier otra cosa que
// no sea un entero positivo real -- nunca guardar un id inventado o mal tecleado.
const categoriaIdOpcional = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((valor) => (esVacio(valor) ? null : Number(valor)))
  .refine((valor) => valor === null || Number.isInteger(valor), {
    message: 'categoria_id debe ser un número entero.'
  })
  .refine((valor) => valor === null || valor > 0, {
    message: 'categoria_id debe ser un entero positivo.'
  });

const stockOpcional = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((valor) => (esVacio(valor) ? undefined : Number(valor)))
  .refine((valor) => valor === undefined || Number.isInteger(valor), {
    message: 'El stock debe ser un número entero.'
  })
  .refine((valor) => valor === undefined || (valor >= 0 && valor <= 9999), {
    message: 'El stock debe estar entre 0 y 9999 unidades.'
  });

const textoOpcionalCorto = (max, etiqueta) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((valor) => (esVacio(valor) ? null : String(valor).trim()))
    .refine((valor) => valor === null || valor.length <= max, {
      message: `${etiqueta} no puede superar los ${max} caracteres.`
    });

const IDIOMAS_TRADUCCION = ['ca', 'en', 'fr'];
const LIMITES_TRADUCCION = { nombre: 200, descripcion: 5000, material: 200, epoca: 120 };
const SIMBOLO_INVALIDO = Symbol('traducciones_invalido');

const parsearObjetoTraducciones = (valor) => {
  if (valor === undefined) return undefined;
  if (esVacio(valor)) return {};
  let crudo = valor;
  if (typeof valor === 'string') {
    try {
      crudo = JSON.parse(valor);
    } catch {
      return { error: 'El formato de traducciones no es válido.' };
    }
  }
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
    return { error: 'El formato de traducciones no es válido.' };
  }
  const limpio = {};
  for (const lang of IDIOMAS_TRADUCCION) {
    const bloque = crudo[lang];
    if (bloque === undefined || bloque === null) continue;
    if (typeof bloque !== 'object' || Array.isArray(bloque)) {
      return { error: `El bloque de traducción "${lang}" no es válido.` };
    }
    const camposLimpios = {};
    for (const [campo, max] of Object.entries(LIMITES_TRADUCCION)) {
      const texto = bloque[campo];
      if (texto === undefined || texto === null) continue;
      if (typeof texto !== 'string') {
        return { error: `El campo ${campo} en "${lang}" debe ser texto.` };
      }
      const recortado = texto.trim();
      if (!recortado) continue;
      if (recortado.length > max) {
        return {
          error: `La traducción ${campo} (${lang}) no puede superar los ${max} caracteres.`
        };
      }
      camposLimpios[campo] = recortado;
    }
    if (Object.keys(camposLimpios).length > 0) {
      limpio[lang] = camposLimpios;
    }
  }
  return { data: limpio };
};

const traduccionesOpcional = z
  .any()
  .transform((valor, ctx) => {
    if (valor === undefined) return undefined;
    const res = parsearObjetoTraducciones(valor);
    if (res && res.error) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: res.error });
      return SIMBOLO_INVALIDO;
    }
    return res && 'data' in res ? res.data : {};
  })
  .refine((v) => v !== SIMBOLO_INVALIDO);

// .passthrough(): crearMueble/editarMueble manejan aparte, con su propio parseo, los campos
// "imagenes"/"imagenes_existentes" (JSON dentro de un string, o varias entradas repetidas) y los
// archivos subidos (req.files, fuera de req.body). Sin passthrough, Zod los eliminaría de
// req.body por no estar declarados en este esquema, y esa lógica se rompería.
const schemaMuebleCrear = z
  .object({
    nombre: requerido('El nombre del mueble es obligatorio.'),
    categoria: requerido('La categoría es obligatoria.'),
    descripcion: z.string().optional(),
    precio_venta: precioOpcional.optional(),
    precio_alquiler: precioOpcional.optional(),
    // Se sigue aceptando por compatibilidad, pero los controladores ya no lo escriben: la base de
    // datos calcula `disponible` a partir de `estado` (trigger trg_sync_disponible_desde_estado).
    disponible: booleanDeFormulario.optional(),
    estado: z
      .enum(ESTADOS_MUEBLE, { message: `El estado debe ser uno de: ${ESTADOS_MUEBLE.join(', ')}.` })
      .optional(),
    categoria_id: categoriaIdOpcional.optional(),
    stock: stockOpcional.optional(),
    material: textoOpcionalCorto(200, 'El material').optional(),
    epoca: textoOpcionalCorto(120, 'La época').optional(),
    medidas: textoOpcionalCorto(120, 'Las medidas').optional(),
    traducciones: traduccionesOpcional.optional()
  })
  .passthrough();

// Edición: los mismos campos, pero todos opcionales (es una actualización parcial -- solo se
// valida lo que venga en la petición).
const schemaMuebleEditar = schemaMuebleCrear.partial();

// POST /api/muebles/crear-sesion-pago -- valida la FORMA del carrito (que sea una lista no vacía
// de piezas con un id de texto) y de los datos del comprador (que sean texto si vienen). El
// mensaje de "carrito vacío" es el mismo que daba antes el chequeo manual en el controlador (que
// por eso se ha quitado de ahí: esta validación ya lo cubre). Los límites de longitud propios de
// la metadata de Stripe siguen en utils/metadataStripe.js (construirMetadataPago), con sus
// propios mensajes -- son dos comprobaciones distintas sobre el mismo campo.
//
// "modalidad" se deja como texto libre (no un enum estricto): tanto aquí como en
// construirLineasDesdeCarrito y en utils/pagos.js, cualquier valor que no sea "alquiler" se trata
// como "compra" -- si aquí se exigiera un enum, se rechazaría un caso que el resto del código
// tolera a propósito (ver el test "una modalidad desconocida se trata como compra").
const MENSAJE_CARRITO_VACIO = 'El carrito de compras está vacío.';
// H35: una tienda de piezas únicas no necesita carritos de cientos de piezas, y cada pieza es una
// consulta y una línea de Stripe. El cliente (CartContext) aplica el mismo tope.
const MAX_PIEZAS_CARRITO = 20;
const MENSAJE_CARRITO_GRANDE = `Como máximo ${MAX_PIEZAS_CARRITO} piezas por pedido. Si necesitas más, divide el pedido en varios o escríbenos.`;
const schemaCarritoPago = z
  .object({
    items: z
      .array(
        z.object({
          productId: requerido('Falta el identificador de una pieza del carrito.'),
          modalidad: z.string().optional(),
          cantidad: z
            .number({ error: () => 'La cantidad debe ser un número entero.' })
            .int('La cantidad debe ser un número entero.')
            .min(1, 'La cantidad mínima es 1.')
            .max(MAX_PIEZAS_CARRITO, MENSAJE_CARRITO_GRANDE)
            .optional()
        }),
        { error: () => MENSAJE_CARRITO_VACIO }
      )
      .min(1, MENSAJE_CARRITO_VACIO)
      .max(MAX_PIEZAS_CARRITO, MENSAJE_CARRITO_GRANDE),
    clienteInfo: z
      .object({
        nombre: z.string().optional(),
        email: z.string().optional(),
        telefono: z.string().optional(),
        direccion: z.string().optional(),
        notas: z.string().optional()
      })
      .optional()
  })
  .passthrough();

module.exports = {
  schemaMuebleCrear,
  schemaMuebleEditar,
  schemaCarritoPago,
  ESTADOS_MUEBLE,
  MAX_PIEZAS_CARRITO,
  MENSAJE_CARRITO_GRANDE
};
