import qrcode from 'qrcode-generator';

// El QR de un texto como un único trazado SVG: un cuadrado de 1 × 1 por cada módulo oscuro, en una
// rejilla de `tamano` × `tamano`. Corrección de errores M (aguanta un 15 % de etiqueta sucia o rayada);
// el tipo 0 deja que la librería elija el tamaño más pequeño en el que cabe el texto.
export const trazadoQr = (texto) => {
  const qr = qrcode(0, 'M');
  qr.addData(String(texto ?? ''));
  qr.make();
  const tamano = qr.getModuleCount();
  let d = '';
  for (let fila = 0; fila < tamano; fila += 1) {
    for (let col = 0; col < tamano; col += 1) {
      if (qr.isDark(fila, col)) d += `M${col} ${fila}h1v1h-1z`;
    }
  }
  return { tamano, d };
};
