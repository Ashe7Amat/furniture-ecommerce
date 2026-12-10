import { createContext, useState, useEffect, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { ToastContext } from './ToastContext';
import { PLACEHOLDER_IMG } from '../utils/images';
import { trackEvent } from '../utils/analytics';
import { getMuebleById } from '../services/api';

export const CartContext = createContext();

const LIMITE_UNIDAD = 'Solo se puede añadir 1 unidad por artículo en un pedido online. Si necesitas más, contáctanos.';
const stockDe = (item) => (Number(item?.stock) > 0 ? Math.floor(Number(item.stock)) : 1);
const avisoStock = (stockMax) =>
  stockMax <= 1 ? LIMITE_UNIDAD : `Solo hay ${stockMax} unidades disponibles de este artículo.`;

// Fase C (C4): una línea de la cesta sin precio. Pasa con los precios ocultos (MOSTRAR_PRECIOS):
// una cesta guardada de antes se queda sin precio al comprobarla (validateCart), y no se puede
// pagar hasta quitarla (el servidor también lo rechaza: crear-sesion-pago responde 403).
export const lineaSinPrecio = (item) => !(Number(item.precio) > 0);
export const SIN_PRECIO_EN_CESTA =
  'Hay piezas sin precio en tu cesta. Quítalas para pagar, o pregúntanos por ellas en la página de contacto.';
// H35: el mismo tope que el servidor (MAX_PIEZAS_CARRITO en server/src/schemas/muebles.js), que
// rechaza los pedidos de más piezas.
export const MAX_PIEZAS_CESTA = 20;
export const CESTA_LLENA = `Tu cesta ya tiene ${MAX_PIEZAS_CESTA} piezas, el máximo por pedido. Termina este pedido o quita alguna pieza para añadir otra.`;
const precioDe = (producto, modalidad) => (modalidad === 'compra' ? producto.precio_venta : producto.precio_alquiler_dia);

export const CartProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const storageKey = user ? `kaveCart_${user.email}` : 'kaveCart_guest';

  const [cartItems, setCartItems] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) : [];
  });
  
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    setCartItems(saved ? JSON.parse(saved) : []);
  }, [storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(cartItems));
  }, [cartItems, storageKey]);

  // Qué aviso sale se decide con la cesta de este render, no dentro de la función que se pasa a
  // setCartItems (H25): React no siempre ejecuta esa función al momento, y un aviso decidido ahí
  // dentro salía mal. Añadir por segunda vez una pieza decía "Producto añadido a la cesta." y abría
  // la cesta, y el "+" de una línea no avisaba de nada. La función de setCartItems vuelve a
  // comprobarlo por si llegaran dos clics antes de volver a pintar.
  const addToCart = (product, modality, cantidadSolicitada = 1) => {
    const cantidad = Math.max(1, Math.floor(Number(cantidadSolicitada) || 1));
    const stockMax = stockDe(product);
    const existente = cartItems.find(item => item.productId === product.id && item.modalidad === modality);
    // C4: sin precio para esa modalidad no se añade (no debería llegar aquí: sin precios, la web
    // enseña "Preguntar por esta pieza" en vez del botón de la cesta).
    if (!(Number(precioDe(product, modality)) > 0)) {
      showToast('Esta pieza no tiene precio a la vista. Pregúntanos por ella en la página de contacto.', 'warning');
      return;
    }
    if (existente) {
      const nuevaCantidad = (existente.cantidad || 1) + cantidad;
      if (nuevaCantidad > stockMax) {
        showToast(avisoStock(stockMax), 'warning');
        return;
      }
      setCartItems(prev => prev.map(item =>
        item.id === existente.id
          ? { ...item, cantidad: Math.min(stockMax, (item.cantidad || 1) + cantidad), stock: stockMax }
          : item
      ));
      trackEvent('add_to_cart', { item_id: product.id, item_name: product.nombre, modalidad: modality });
      showToast('Cantidad actualizada en la cesta.', 'success');
      setIsCartOpen(true);
      return;
    }
    if (cartItems.length >= MAX_PIEZAS_CESTA) {
      showToast(CESTA_LLENA, 'warning');
      return;
    }
    if (cantidad > stockMax) {
      showToast(avisoStock(stockMax), 'warning');
      return;
    }

    const newItem = {
      id: `${product.id}-${modality}`,
      productId: product.id,
      nombre: product.nombre,
      imagen: product.imagenes && product.imagenes.length > 0 ? product.imagenes[0] : PLACEHOLDER_IMG,
      precio: precioDe(product, modality),
      modalidad: modality,
      cantidad,
      stock: stockMax
    };
    setCartItems(prev => (
      prev.some(item => item.productId === product.id && item.modalidad === modality) || prev.length >= MAX_PIEZAS_CESTA
        ? prev
        : [...prev, newItem]
    ));
    trackEvent('add_to_cart', { item_id: product.id, item_name: product.nombre, modalidad: modality });
    showToast('Producto añadido a la cesta.', 'success');
    setIsCartOpen(true);
  };

  const removeFromCart = (idToRemove) => {
    setCartItems(prev => prev.filter(item => item.id !== idToRemove));
  };

  // Igual que en addToCart (H25): el aviso de límite por unidad se decide con la cesta de este render.
  const updateQuantity = (id, delta) => {
    const existing = cartItems.find(item => item.id === id);
    if (!existing) return;
    const stockMax = stockDe(existing);
    if (delta > 0 && (existing.cantidad || 1) + delta > stockMax) {
      showToast(avisoStock(stockMax), 'warning');
      return;
    }

    setCartItems(prev => {
      const actual = prev.find(item => item.id === id);
      if (!actual) return prev;
      if ((actual.cantidad || 1) + delta <= 0) {
        return prev.filter(item => item.id !== id);
      }
      return prev.map(item =>
        item.id === id ? { ...item, cantidad: (item.cantidad || 1) + delta } : item
      );
    });
  };

  const emptyCart = () => {
    setCartItems([]);
  };

  const toggleCart = () => {
    setIsCartOpen(!isCartOpen);
  };

  // Comprueba que cada pieza de la cesta sigue existiendo y disponible en el catálogo
  // (puede haberse vendido o eliminado desde que se añadió, sobre todo si la cesta llevaba
  // tiempo guardada en el navegador). Quita en silencio las que ya no valen y avisa con un
  // toast claro, para que el cliente nunca llegue a Stripe con un carrito roto.
  const validateCart = async () => {
    if (cartItems.length === 0) return true;

    try {
      const productos = await Promise.all(
        cartItems.map(item => getMuebleById(item.productId))
      );

      // Se quitan las vendidas y las que ya no existen. Las demás se quedan con el precio que da hoy
      // el catálogo (C4): con los precios ocultos llega null, y la línea pasa a "Consultar precio".
      // Si la respuesta no trae el campo, el precio guardado se deja como estaba.
      const piezasCaidas = [];
      let preciosCambiados = false;
      const itemsValidos = [];
      cartItems.forEach((item, i) => {
        const producto = productos[i];
        if (!producto || producto.estado === 'vendido' || producto.stock === 0) {
          piezasCaidas.push(item.nombre);
          return;
        }
        const actual = precioDe(producto, item.modalidad);
        const stockActual = producto.stock !== undefined ? stockDe(producto) : item.stock;
        const cantidadAjustada =
          stockActual !== undefined && (item.cantidad || 1) > stockActual
            ? stockActual
            : item.cantidad;
        const cambiaPrecio = actual !== undefined && actual !== item.precio;
        const cambiaStock = stockActual !== item.stock || cantidadAjustada !== item.cantidad;
        if (!cambiaPrecio && !cambiaStock) {
          itemsValidos.push(item);
          return;
        }
        preciosCambiados = true;
        itemsValidos.push({
          ...item,
          ...(cambiaPrecio ? { precio: actual } : {}),
          ...(stockActual !== undefined ? { stock: stockActual } : {}),
          ...(cantidadAjustada !== undefined ? { cantidad: cantidadAjustada } : {})
        });
      });

      if (piezasCaidas.length > 0 || preciosCambiados) setCartItems(itemsValidos);

      if (piezasCaidas.length > 0) {
        showToast(
          `Hemos quitado de tu cesta ${piezasCaidas.length === 1 ? 'una pieza que ya' : 'algunas piezas que ya'} no ${piezasCaidas.length === 1 ? 'está disponible' : 'están disponibles'} (${piezasCaidas.join(', ')}).`,
          'warning'
        );
        return false;
      }

      return true;
    } catch (error) {
      // Si falla la comprobación por red, no bloqueamos al cliente: dejamos que el
      // servidor haga su propia validación al crear la sesión de pago.
      console.error('Error validando la cesta:', error);
      return true;
    }
  };

  // C4: las líneas sin precio no suman (antes, un precio null contaba como 0 sin decir nada).
  const cartTotal = cartItems.reduce((acc, item) => acc + (lineaSinPrecio(item) ? 0 : item.precio * (item.cantidad || 1)), 0);
  const hayLineasSinPrecio = cartItems.some(lineaSinPrecio);
  const cestaLlena = cartItems.length >= MAX_PIEZAS_CESTA;

  return (
    <CartContext.Provider value={{
      cartItems, addToCart, removeFromCart, updateQuantity, emptyCart,
      isCartOpen, toggleCart, setIsCartOpen, cartTotal, validateCart, hayLineasSinPrecio, cestaLlena
    }}>
      {children}
    </CartContext.Provider>
  );
};
