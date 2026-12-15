// Interruptor de la compra online en la web (VITE_COMPRAS_ACTIVAS). Apagado, que es lo que pasa si
// no se pone, el catálogo enseña los precios pero no se puede comprar: en la ficha y en la vista
// rápida el botón de la cesta se cambia por "Solicitar información", y la cesta no deja pagar. El
// servidor tiene su propio interruptor (COMPRAS_ACTIVAS) y corta el pago aunque alguien llame a la
// ruta directamente. Solo "true" lo enciende. Es una función, y no una constante, para que los
// tests puedan cambiarlo con vi.stubEnv.
export const comprasActivas = () => import.meta.env.VITE_COMPRAS_ACTIVAS === 'true';
