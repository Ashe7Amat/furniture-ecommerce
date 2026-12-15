const supabase = require('../data/supabase');
const { uploadToSupabase } = require('../utils/upload');
const stripeUtil = require('../utils/stripe');
const pagos = require('../utils/pagos');
const reservas = require('../utils/reservas');
const { construirMetadataPago } = require('../utils/metadataStripe');
const { ErrorValidacion } = require('../utils/errores');
const {
  leerOcupacionParaCompra,
  cancelarVentasDeLaPieza,
  CODIGO_CLAVE_AJENA
} = require('../utils/calendarioReservas');
const { fechaLegible, sumarDias } = require('../utils/fechasMadrid');
const { insertarMuebleConReferencia } = require('../utils/altaMueble');
const {
  preciosVisibles,
  comprasActivas,
  paraElPublico,
  MENSAJE_COMPRA_CERRADA
} = require('../utils/precios');
const { registrarActividad } = require('../utils/audit');
const { notificarAlertasDisponibilidad } = require('./alertasController');
const { extraerUuid } = require('../utils/slugMueble');

// Migración A (ver docs/tarea3-diseno.md): doble escritura de categoria_id junto a categoria
// (texto) durante la transición. Si no se resuelve ningún id (nombre sin categoría real, typo,
// etc.), se deja en null sin bloquear la creación/edición -- categoria sigue siendo la fuente de
// verdad hasta que se cierre la migración (A4/A5), así que un fallo de resolución aquí no debe
// impedir guardar el mueble.
const resolverCategoriaIdPorNombre = async (nombreCategoria) => {
  if (!nombreCategoria) return null;
  const { data, error } = await supabase
    .from('categorias')
    .select('id')
    .eq('nombre', nombreCategoria)
    .maybeSingle();
  if (error || !data) return null;
  return data.id;
};

// Columnas que devuelven las lecturas públicas de muebles (H26): las que usa la web (el panel lee
// las suyas de GET /api/admin/muebles desde A5). Antes era select('*'): no había nada privado, pero
// cualquier columna nueva (un precio de compra, el proveedor, notas internas...) habría salido al
// público sin que nadie lo decidiera. No van `disponible` (se deriva de `estado`) ni
// `categoria_id` (la web usa `categoria`; cuando cierre la migración A habrá que añadirla aquí).
// `created_at` se incluye en base para ordenar por novedades y mostrar la etiqueta «Nuevo» (<= 14 días).
// `referencia` (NAV-SIL-001) sale también al público desde A6: el catálogo la enseña bajo el nombre.
const COLUMNAS_BASE_MUEBLE =
  'id, nombre, categoria, descripcion, precio_venta, precio_alquiler_dia, imagenes, estado, referencia, created_at';
const COLUMNAS_SIN_TRADUCCIONES = `${COLUMNAS_BASE_MUEBLE}, stock, material, epoca, medidas`;
const COLUMNAS_PUBLICAS_MUEBLE = `${COLUMNAS_SIN_TRADUCCIONES}, traducciones`;

// Columnas de la lectura del panel (GET /api/admin/muebles, solo administradores).
const COLUMNAS_ADMIN_MUEBLE = COLUMNAS_PUBLICAS_MUEBLE;

// Ejecuta una consulta con las columnas completas y reintenta sin las columnas de migración
// reciente (`traducciones`, y si hace falta `stock, material, epoca, medidas`) si la base de datos
// devuelve 42703 (columna aún inexistente en un entorno pendiente de migración).
const ejecutarSelectConFallback = async (construir) => {
  const res = await construir(COLUMNAS_PUBLICAS_MUEBLE);
  if (res.error?.code !== '42703') return res;
  const resSinTrad = await construir(COLUMNAS_SIN_TRADUCCIONES);
  if (resSinTrad.error?.code !== '42703') return resSinTrad;
  return construir(COLUMNAS_BASE_MUEBLE);
};

// 1. Obtener todos los muebles (Catálogo). Admite ?limit=N para pedir solo los N más
// recientes (p. ej. la portada, que solo enseña 4 piezas destacadas y antes se traía
// el catálogo entero de golpe solo para quedarse con los primeros 4).
const obtenerMuebles = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10);
    const { data, error } = await ejecutarSelectConFallback((columnas) => {
      let query = supabase
        .from('muebles')
        .select(columnas)
        .order('created_at', { ascending: false });
      if (Number.isInteger(limit) && limit > 0) {
        query = query.limit(limit);
      }
      return query;
    });
    if (error) throw error;

    // El catálogo casi no cambia entre visitas: se cachea un poco en el navegador y en la CDN de
    // Vercel para no volver a pedirlo en cada carga de página. Tiempos cortos (como mucho unos 2
    // minutos de retraso tras un cambio en el panel; antes podían ser 7): una pieza recién vendida
    // no debe seguir saliendo en la portada como disponible.
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=60');
    // C1: sin MOSTRAR_PRECIOS=true, el público no ve los precios (utils/precios.js).
    res.status(200).json(paraElPublico(data));
  } catch (error) {
    console.error('Error al obtener muebles:', error.message);
    res.status(500).json({ error: 'Error interno al obtener los muebles.' });
  }
};

// 1b. Todos los muebles para el panel (GET /api/admin/muebles, con verificarAdmin; A5). Como
// obtenerMuebles, pero con las columnas del panel y sin ninguna caché: el panel tiene que ver al
// momento lo que acaba de guardar, y son datos de administración.
const obtenerMueblesAdmin = async (req, res) => {
  try {
    const { data, error } = await ejecutarSelectConFallback((columnas) =>
      supabase
        .from('muebles')
        .select(columnas === COLUMNAS_PUBLICAS_MUEBLE ? COLUMNAS_ADMIN_MUEBLE : columnas)
        .order('created_at', { ascending: false })
    );
    if (error) throw error;

    res.set('Cache-Control', 'private, no-store');
    res.status(200).json(data);
  } catch (error) {
    console.error('Error al obtener muebles para el panel:', error.message);
    res.status(500).json({ error: 'Error interno al obtener los muebles.' });
  }
};

// 2. Obtener un solo mueble por su ID (Detalle)
const obtenerMueblePorId = async (req, res) => {
  try {
    const rawId = req.params.id;
    const id = extraerUuid(rawId) || rawId;
    const { data, error } = await ejecutarSelectConFallback((columnas) => {
      let query = supabase.from('muebles').select(columnas);
      if (id === 'm1') {
        query = query.limit(1);
      } else {
        query = query.eq('id', id);
      }
      return query.single();
    });

    if (error || !data) {
      return res.status(404).json({ error: 'Mueble no encontrado.' });
    }
    res.status(200).json(paraElPublico(data));
  } catch (error) {
    console.error('Error al obtener mueble por ID:', error.message);
    res.status(500).json({ error: 'Error al buscar el detalle del mueble.' });
  }
};

// 3. Crear un nuevo mueble con soporte de carga física de imágenes
// nombre/categoria/descripcion/precio_venta/precio_alquiler/estado ya vienen validados y con su
// tipo real (precios como number o null) por schemas/muebles.js -- ver validar() en
// mueblesRoutes.js. `disponible` no se escribe nunca desde aquí: lo calcula la base de datos a
// partir de `estado` (trigger trg_sync_disponible_desde_estado, BEFORE INSERT OR UPDATE), que
// además pisa cualquier valor que se le mande. Si llega en el body, se ignora.
const crearMueble = async (req, res) => {
  try {
    const {
      nombre,
      categoria,
      descripcion,
      precio_venta,
      precio_alquiler,
      estado,
      categoria_id,
      stock,
      material,
      epoca,
      medidas,
      traducciones
    } = req.body;
    let imagenes = [];

    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const url = await uploadToSupabase(file, 'muebles', { conMiniatura: true });
        if (url) imagenes.push(url);
      }
    } else if (req.body.imagenes) {
      if (typeof req.body.imagenes === 'string') {
        try {
          imagenes = JSON.parse(req.body.imagenes);
        } catch (e) {
          imagenes = [req.body.imagenes];
        }
      } else {
        imagenes = Array.isArray(req.body.imagenes) ? req.body.imagenes : [req.body.imagenes];
      }
    }

    // categoria_id: si lo manda el body (front ya actualizado, ver Admin.jsx), se usa tal cual;
    // si no, se resuelve desde el nombre de categoria -- así un cliente/script que todavía no
    // conozca categoria_id sigue funcionando igual que antes de esta migración.
    const categoriaIdFinal = categoria_id ?? (await resolverCategoriaIdPorNombre(categoria));

    // A4: la referencia automática (y el reintento si dos administradores coinciden en el mismo
    // número) la pone insertarMuebleConReferencia, compartida con la importación desde CSV.
    const data = await insertarMuebleConReferencia({
      nombre,
      categoria,
      categoria_id: categoriaIdFinal,
      descripcion,
      precio_venta: precio_venta ?? null,
      precio_alquiler_dia: precio_alquiler ?? null,
      imagenes,
      estado: estado || 'disponible',
      ...(stock !== undefined ? { stock } : {}),
      ...(material !== undefined ? { material } : {}),
      ...(epoca !== undefined ? { epoca } : {}),
      ...(medidas !== undefined ? { medidas } : {}),
      ...(traducciones !== undefined ? { traducciones } : {})
    });

    const muebleCreado = Array.isArray(data) ? data[0] : data;
    try {
      await registrarActividad(req, 'crear', 'muebles', muebleCreado?.id, null, muebleCreado);
    } catch (errAudit) {
      console.error('Error al registrar auditoría al crear mueble:', errAudit.message);
    }

    res.status(201).json({ success: true, message: 'Mueble creado con éxito', data });
  } catch (error) {
    console.error('Error al crear mueble:', error.message);
    res.status(500).json({ error: 'Error al guardar en la base de datos.' });
  }
};

// 4. Editar un mueble (actualización parcial: solo se tocan los campos presentes en el body,
// ya validados y con su tipo real por schemas/muebles.js). `disponible` tampoco se escribe aquí:
// la base de datos lo recalcula desde `estado` en cada actualización (ver crearMueble).
const editarMueble = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombre,
      categoria,
      descripcion,
      precio_venta,
      precio_alquiler,
      estado,
      categoria_id,
      stock,
      material,
      epoca,
      medidas,
      traducciones
    } = req.body;

    const updateData = {};
    if (nombre !== undefined) updateData.nombre = nombre;
    if (categoria !== undefined) updateData.categoria = categoria;
    // categoria_id explícito en el body manda (p. ej. si algún día se edita solo el id sin
    // tocar el nombre); si no viene pero sí cambia categoria (texto), se resuelve desde ahí --
    // igual criterio de doble escritura que en crearMueble. Si no viene ninguno de los dos, no
    // se toca categoria_id en absoluto (actualización parcial real).
    if (categoria_id !== undefined) {
      updateData.categoria_id = categoria_id;
    } else if (categoria !== undefined) {
      updateData.categoria_id = await resolverCategoriaIdPorNombre(categoria);
    }
    if (descripcion !== undefined) updateData.descripcion = descripcion;
    if (precio_venta !== undefined) updateData.precio_venta = precio_venta;
    if (precio_alquiler !== undefined) updateData.precio_alquiler_dia = precio_alquiler;
    if (estado !== undefined) updateData.estado = estado;
    if (stock !== undefined) updateData.stock = stock;
    if (material !== undefined) updateData.material = material;
    if (epoca !== undefined) updateData.epoca = epoca;
    if (medidas !== undefined) updateData.medidas = medidas;
    if (traducciones !== undefined) updateData.traducciones = traducciones;

    let imagenesFinales = [];
    if (req.body.imagenes_existentes !== undefined) {
      if (typeof req.body.imagenes_existentes === 'string') {
        try {
          imagenesFinales = JSON.parse(req.body.imagenes_existentes);
        } catch (e) {
          imagenesFinales = [req.body.imagenes_existentes];
        }
      } else {
        imagenesFinales = Array.isArray(req.body.imagenes_existentes)
          ? req.body.imagenes_existentes
          : [req.body.imagenes_existentes];
      }
    }

    if (req.files && req.files.length > 0) {
      const nuevasUrls = [];
      for (const file of req.files) {
        const url = await uploadToSupabase(file, 'muebles', { conMiniatura: true });
        if (url) nuevasUrls.push(url);
      }
      imagenesFinales = [...imagenesFinales, ...nuevasUrls];
    } else if (req.body.imagenes !== undefined && req.body.imagenes_existentes === undefined) {
      if (typeof req.body.imagenes === 'string') {
        try {
          imagenesFinales = JSON.parse(req.body.imagenes);
        } catch (e) {
          imagenesFinales = [req.body.imagenes];
        }
      } else {
        imagenesFinales = Array.isArray(req.body.imagenes)
          ? req.body.imagenes
          : [req.body.imagenes];
      }
    }

    if (
      imagenesFinales.length > 0 ||
      req.body.imagenes_existentes !== undefined ||
      req.body.imagenes !== undefined
    ) {
      updateData.imagenes = imagenesFinales;
    }

    // Leemos los campos a modificar para cancelar ventas si pasa a disponible y para registrar la auditoría
    const camposALeer =
      Object.keys(updateData).length > 0 ? Object.keys(updateData).join(',') : 'id';
    const { data: dataAntes, error: errorAntes } = await supabase
      .from('muebles')
      .select(camposALeer)
      .eq('id', id)
      .maybeSingle();
    if (errorAntes) throw errorAntes;
    const muebleAntes = dataAntes ? { ...dataAntes } : null;

    if (estado === 'disponible' && muebleAntes?.estado === 'vendido') {
      await cancelarVentasDeLaPieza(id);
    }

    const { data, error } = await supabase.from('muebles').update(updateData).eq('id', id).select();

    if (error) throw error;

    if (estado === 'disponible' && muebleAntes?.estado === 'alquilado') {
      const piezaActualizada = Array.isArray(data) ? data[0] : data;
      await notificarAlertasDisponibilidad(
        piezaActualizada || { id, nombre: nombre ?? muebleAntes?.nombre }
      );
    }

    try {
      await registrarActividad(req, 'editar', 'muebles', id, muebleAntes, updateData);
    } catch (errAudit) {
      console.error('Error al registrar auditoría al editar mueble:', errAudit.message);
    }

    res.status(200).json({ success: true, message: 'Mueble editado con éxito', data });
  } catch (error) {
    console.error('Error al editar mueble:', error.message);
    res.status(500).json({ error: 'Error al editar el mueble.' });
  }
};

// 5. Eliminar un mueble
const eliminarMueble = async (req, res) => {
  try {
    const { id } = req.params;
    const { data: muebleAntes } = await supabase
      .from('muebles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase.from('muebles').delete().eq('id', id);
    // Las filas del calendario (reservas, ventas, bloqueos; también las canceladas) se guardan como
    // historial y no dejan borrar su pieza (ON DELETE RESTRICT, docs/reservas-diseno.md).
    if (error?.code === CODIGO_CLAVE_AJENA) {
      return res.status(409).json({
        error:
          'No se puede borrar: esta pieza tiene ventas o reservas registradas en el calendario, y se guardan como historial.'
      });
    }
    if (error) throw error;

    try {
      await registrarActividad(req, 'eliminar', 'muebles', id, muebleAntes, null);
    } catch (errAudit) {
      console.error('Error al registrar auditoría al eliminar mueble:', errAudit.message);
    }

    res
      .status(200)
      .json({ success: true, message: 'Mueble eliminado con éxito de la base de datos.' });
  } catch (error) {
    console.error('Error al eliminar mueble:', error.message);
    res.status(500).json({ error: 'Error interno del servidor al intentar borrar el mueble.' });
  }
};

// 5b. Duplicar un mueble (POST /api/muebles/:id/duplicar, solo administradores). La copia lleva los
// mismos datos que la original (nombre con " (Copia)", categoría, descripción y los dos precios), en
// `disponible` y sin fotos: las de la original son de esa pieza, y las nuevas se suben al editar la
// copia. La referencia es nueva y la pone insertarMuebleConReferencia, igual que al crear (MAX + 1 de
// la categoría). La original no se toca: solo se lee.
const COLUMNAS_A_DUPLICAR =
  'nombre, categoria, categoria_id, descripcion, precio_venta, precio_alquiler_dia';
const SUFIJO_COPIA = ' (Copia)';

const duplicarMueble = async (req, res) => {
  try {
    const { id } = req.params;
    const { data: original, error: errorLectura } = await supabase
      .from('muebles')
      .select(COLUMNAS_A_DUPLICAR)
      .eq('id', id)
      .maybeSingle();
    if (errorLectura) throw errorLectura;
    if (!original) return res.status(404).json({ error: 'Mueble no encontrado.' });

    const data = await insertarMuebleConReferencia(
      {
        nombre: `${original.nombre}${SUFIJO_COPIA}`,
        categoria: original.categoria,
        // Una pieza antigua sin categoria_id: se resuelve por el nombre, como en crearMueble.
        categoria_id:
          original.categoria_id ?? (await resolverCategoriaIdPorNombre(original.categoria)),
        descripcion: original.descripcion,
        precio_venta: original.precio_venta,
        precio_alquiler_dia: original.precio_alquiler_dia,
        imagenes: [],
        estado: 'disponible'
      },
      { origen: 'duplicarMueble' }
    );

    const muebleDuplicado = Array.isArray(data) ? data[0] : data;
    try {
      await registrarActividad(
        req,
        'duplicar',
        'muebles',
        muebleDuplicado?.id,
        null,
        muebleDuplicado
      );
    } catch (errAudit) {
      console.error('Error al registrar auditoría al duplicar mueble:', errAudit.message);
    }

    res.status(201).json({ success: true, message: 'Mueble duplicado con éxito', data });
  } catch (error) {
    console.error('Error al duplicar mueble:', error.message);
    // 23505 en la referencia con los reintentos agotados: otros administradores estaban dando de
    // alta piezas de la misma categoría a la vez. Se puede volver a intentar.
    if (error.code === '23505' && error.message?.includes('referencia')) {
      return res.status(409).json({
        error:
          'No se pudo dar una referencia nueva a la copia porque se estaban creando otras piezas a la vez. Vuelve a intentarlo.'
      });
    }
    res.status(500).json({ error: 'Error al duplicar el mueble.' });
  }
};

const normalizarTextoBusqueda = (valor) =>
  String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const coincideMuebleConTermino = (mueble, terminoNormalizado) => {
  if (!mueble || !terminoNormalizado) return false;
  const campos = [mueble.nombre, mueble.referencia, mueble.categoria, mueble.descripcion];
  if (mueble.traducciones && typeof mueble.traducciones === 'object') {
    for (const trad of Object.values(mueble.traducciones)) {
      if (trad && typeof trad === 'object') {
        campos.push(trad.nombre, trad.descripcion, trad.material, trad.epoca);
      }
    }
  }
  return campos.some((c) => c && normalizarTextoBusqueda(c).includes(terminoNormalizado));
};

// 6. Buscar muebles por coincidencia de texto (sin tildes, sin distinguir mayúsculas, e
//    incluyendo traducciones, referencia, categoría y descripción). Los caracteres "_", "%" y "*"
//    se buscan de forma literal, nunca como comodines.
const buscarMuebles = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return res.status(200).json([]);
    const termino = normalizarTextoBusqueda(q);
    const { data, error } = await ejecutarSelectConFallback((columnas) =>
      supabase.from('muebles').select(columnas)
    );
    if (error) throw error;
    const filtrados = (data || []).filter((mueble) => coincideMuebleConTermino(mueble, termino));
    res.status(200).json(paraElPublico(filtrados));
  } catch (error) {
    console.error('Error al buscar muebles:', error.message);
    res.status(500).json({ error: 'Error en el motor de búsqueda.' });
  }
};

const COLUMNAS_PIEZA_CARRITO = 'id, nombre, estado, precio_venta, precio_alquiler_dia';
const COLUMNAS_PIEZA_CARRITO_EXT = `${COLUMNAS_PIEZA_CARRITO}, stock`;

const construirLineasDesdeCarrito = async (items) => {
  const ids = [...new Set(items.map((item) => item.productId))];
  let { data, error } = await supabase
    .from('muebles')
    .select(COLUMNAS_PIEZA_CARRITO_EXT)
    .in('id', ids);
  if (error?.code === '42703') {
    ({ data, error } = await supabase.from('muebles').select(COLUMNAS_PIEZA_CARRITO).in('id', ids));
  }
  if (error) throw error;
  const porId = new Map((data || []).map((mueble) => [mueble.id, mueble]));

  // Unidades pedidas de cada pieza sumando todas sus líneas: si la misma pieza llega en dos líneas
  // del carrito, cada una por separado podría caber en el stock y el total no.
  const pedidasPorPieza = new Map();
  for (const item of items) {
    const cantidad = Math.max(1, Number(item.cantidad) || 1);
    pedidasPorPieza.set(item.productId, (pedidasPorPieza.get(item.productId) || 0) + cantidad);
  }

  const lineas = [];
  for (const item of items) {
    const mueble = porId.get(item.productId);
    if (!mueble) {
      throw new ErrorValidacion(`La pieza con ID ${item.productId} no existe en catálogo.`);
    }
    const cantidad = Math.max(1, Number(item.cantidad) || 1);
    const pedidas = pedidasPorPieza.get(item.productId);
    const stockDisponible = mueble.stock == null ? 1 : Number(mueble.stock);
    if (mueble.estado === 'vendido' || stockDisponible <= 0) {
      throw new ErrorValidacion(`Lo sentimos, la pieza "${mueble.nombre}" ya ha sido vendida.`);
    }
    if (mueble.estado === 'alquilado' && item.modalidad === 'compra') {
      throw new ErrorValidacion(
        `Lo sentimos, la pieza "${mueble.nombre}" está alquilada y no se puede comprar.`
      );
    }
    if (pedidas > stockDisponible) {
      throw new ErrorValidacion(
        `Solo quedan ${stockDisponible} ${stockDisponible === 1 ? 'unidad disponible' : 'unidades disponibles'} de "${mueble.nombre}".`
      );
    }

    const precioReal =
      item.modalidad === 'alquiler' ? mueble.precio_alquiler_dia : mueble.precio_venta;
    if (!precioReal) {
      throw new ErrorValidacion(
        `"${mueble.nombre}" no tiene precio disponible para esa modalidad.`
      );
    }

    lineas.push({
      productId: mueble.id,
      nombre: mueble.nombre,
      modalidad: item.modalidad === 'alquiler' ? 'alquiler' : 'compra',
      cantidad,
      precio: precioReal,
      _stockDisponible: stockDisponible
    });
  }
  await comprobarCalendarioDeCompras(lineas);
  return lineas.map(({ _stockDisponible: _s, ...linea }) => linea);
};

// Reservas por fechas (docs/reservas-diseno.md, 6.7): no se cobra la compra de una pieza que tiene
// algo en el calendario de hoy en adelante (un alquiler, un bloqueo o una venta). La ficha ya quita
// el botón de compra, pero la API es pública. Si alguien la reserva entre este momento y el pago, lo
// detecta la confirmación (utils/pagos.js) y avisa al administrador.
const comprobarCalendarioDeCompras = async (lineas) => {
  const compras = lineas.filter(
    (l) =>
      l.modalidad === 'compra' && !(l._stockDisponible != null && l._stockDisponible > l.cantidad)
  );
  if (compras.length === 0) return;
  const ocupacion = await leerOcupacionParaCompra(compras.map((l) => l.productId));
  for (const linea of compras) {
    const ocupada = ocupacion.get(linea.productId);
    if (!ocupada) continue;
    if (ocupada.vendida || ocupada.hasta === null) {
      throw new ErrorValidacion(`Lo sentimos, la pieza "${linea.nombre}" ya ha sido vendida.`);
    }
    // `hasta` es el primer día libre: el último ocupado es el anterior.
    throw new ErrorValidacion(
      `"${linea.nombre}" tiene reservas o está bloqueada hasta el ${fechaLegible(sumarDias(ocupada.hasta, -1))}; no se puede comprar ahora.`
    );
  }
};

// 7. Crear una sesión de pago real con Stripe (modo test o real según la clave configurada)
// La forma del carrito y de los datos del comprador (items no vacío, productId de texto...) ya
// viene validada por schemas/muebles.js (ver validar() en mueblesRoutes.js). Dentro de esta
// función, construirMetadataPago y construirLineasDesdeCarrito pueden lanzar ErrorValidacion por
// motivos que SÍ dependen de la base de datos o de reglas de negocio (un carrito que no cabe en
// la metadata de Stripe, una pieza ya vendida...): el catch de abajo es el único sitio que decide
// qué error se le puede contar tal cual al comprador y cuál no.
const crearSesionPago = async (req, res) => {
  try {
    // C1: con los precios ocultos no se puede comprar. Se corta aquí, en el servidor, y no solo
    // quitando el botón: un carrito guardado de antes o una llamada directa a esta ruta cobraría
    // el precio real, y la página de pago de Stripe lo enseñaría. Lo mismo con la compra online
    // apagada (COMPRAS_ACTIVAS), aunque los precios se vean.
    if (!preciosVisibles() || !comprasActivas()) {
      return res.status(403).json({ error: MENSAJE_COMPRA_CERRADA });
    }

    const stripe = stripeUtil.getStripe();
    if (!stripe) {
      return res
        .status(503)
        .json({ error: 'Los pagos con tarjeta todavía no están configurados en el servidor.' });
    }

    const { items, clienteInfo } = req.body;

    // Se valida antes de tocar la base de datos o Stripe: si un dato del comprador es
    // demasiado largo, o el carrito no cabe en la metadata, se le dice con claridad en lugar de
    // dejar que Stripe rechace la sesión con un error en inglés.
    const metadata = construirMetadataPago({ items, clienteInfo });
    const lineas = await construirLineasDesdeCarrito(items);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      allow_promotion_codes: true,
      line_items: lineas.map((l) => ({
        price_data: {
          currency: 'eur',
          product_data: {
            name: `${l.nombre}${l.modalidad === 'alquiler' ? ' (alquiler / día)' : ''}`
          },
          unit_amount: Math.round(l.precio * 100)
        },
        quantity: l.cantidad
      })),
      customer_email: clienteInfo?.email || undefined,
      success_url: `${process.env.CLIENT_URL}/checkout/exito?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/checkout/cancelado`,
      metadata
    });

    res.status(200).json({ url: session.url });
  } catch (error) {
    // ErrorValidacion: su mensaje está escrito para el comprador (400). Cualquier otro error
    // (Stripe caído, un fallo de red, un bug) no debe filtrar su detalle -- se registra en el
    // log y se responde un mensaje genérico (500). Antes de esto, CUALQUIER error devolvía 400
    // con su .message tal cual, incluidos los internos.
    if (error instanceof ErrorValidacion) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error al crear la sesión de pago:', error.message || error);
    res.status(500).json({ error: 'No se pudo iniciar el proceso de pago.' });
  }
};

const MENSAJES_RESERVA_PAGADA = {
  // La página de éxito pone el título (Reserva confirmada, Esas fechas ya no estaban libres, Pago
  // recibido): el mensaje no lo repite (19 oct).
  confirmada: 'Te hemos enviado los detalles por email.',
  conflicto:
    'Hemos recibido tu pago, pero se ocuparon mientras pagabas. Te devolveremos el importe y te escribiremos por email.',
  procesando: 'Estamos confirmando tu reserva y te llegará un email en cuanto esté.',
  // Pagada, confirmada y cancelada después desde el panel (19 oct): ni conflicto ni otro email.
  cancelada: 'Esta reserva está cancelada. Si tienes cualquier duda, escríbenos.'
};

// 8. Confirmar una sesión de Stripe al volver del pago. Es el respaldo del webhook
// (POST /api/stripe/webhook), que es quien normalmente registra la venta: si el webhook ya
// la registró, o llega mientras tanto, procesarSesionPagada lo detecta y no repite nada.
const confirmarSesion = async (req, res) => {
  try {
    const stripe = stripeUtil.getStripe();
    if (!stripe) {
      return res
        .status(503)
        .json({ error: 'Los pagos con tarjeta todavía no están configurados en el servidor.' });
    }

    const { session_id } = req.query;
    if (!session_id || typeof session_id !== 'string') {
      return res.status(400).json({ error: 'Falta el identificador de la sesión de pago.' });
    }

    const session = await stripe.checkout.sessions.retrieve(session_id);

    if (session.payment_status !== 'paid') {
      return res.status(400).json({ error: 'El pago todavía no se ha completado.' });
    }

    // El pago ya está verificado con Stripe: aunque no se pueda guardar ahora (p. ej. la
    // base de datos falla un momento), al comprador no se le dice que su pago ha fallado.
    // Si hay webhook configurado, Stripe volverá a intentarlo solo; si no lo hay, nadie lo
    // reintentará, así que se avisa por email al administrador para que lo registre a mano.
    const esReserva = session.metadata?.tipo === 'reserva';
    let resultado = null;
    try {
      resultado = esReserva
        ? await reservas.procesarReservaPagada(session)
        : await pagos.procesarSesionPagada(session);
    } catch (error) {
      console.error(
        `No se pudo registrar el pedido de la sesión ${session.id} al confirmarla:`,
        error.message || error
      );
      if (!process.env.STRIPE_WEBHOOK_SECRET) {
        await pagos.avisarPagoSinRegistrar(session, error);
      }
    }

    const total = (session.amount_total || 0) / 100;
    if (esReserva) {
      // Reservas por fechas (6.4): la página de éxito necesita saber si las fechas son suyas, si
      // el pago llegó cuando ya eran de otra persona (se le devolverá) o si ya se canceló.
      const estado = ['confirmada', 'conflicto', 'cancelada'].includes(resultado?.estado)
        ? resultado.estado
        : 'procesando';
      return res.status(200).json({
        success: true,
        tipo: 'reserva',
        estado,
        message: MENSAJES_RESERVA_PAGADA[estado],
        total
      });
    }

    res.status(200).json({
      success: true,
      message: 'Pago confirmado. El catálogo ha sido actualizado.',
      total
    });
  } catch (error) {
    console.error('Error al confirmar la sesión de pago:', error.message);
    res.status(500).json({ error: 'No se pudo confirmar el pago.' });
  }
};

module.exports = {
  obtenerMuebles,
  obtenerMueblesAdmin,
  obtenerMueblePorId,
  crearMueble,
  editarMueble,
  eliminarMueble,
  duplicarMueble,
  buscarMuebles,
  crearSesionPago,
  confirmarSesion
};
