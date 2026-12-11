import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImageLightbox from './ImageLightbox';

describe('ImageLightbox', () => {
  it('no renderiza nada cerrado o sin imágenes', () => {
    const { container: c1 } = render(<ImageLightbox abierto={false} imagenes={['a.jpg']} onCerrar={vi.fn()} />);
    expect(c1).toBeEmptyDOMElement();

    const { container: c2 } = render(<ImageLightbox abierto={true} imagenes={[]} onCerrar={vi.fn()} />);
    expect(c2).toBeEmptyDOMElement();
  });

  it('navega por botones, teclado y swipe, alterna zoom y cierra con Escape o botón', async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();

    render(
      <ImageLightbox
        abierto={true}
        imagenes={['https://img.test/1.jpg', 'https://img.test/2.jpg']}
        indiceInicial={0}
        nombre="Sofá Chester"
        onCerrar={onCerrar}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByAltText('Sofá Chester (1 de 2)')).toHaveAttribute('src', 'https://img.test/1.jpg');

    await user.click(screen.getByRole('button', { name: 'Siguiente imagen' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Imagen anterior' }));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    const zoomBtn = screen.getByRole('button', { name: 'Ampliar zoom' });
    await user.click(zoomBtn);
    expect(screen.getByRole('button', { name: 'Reducir zoom' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByAltText('Sofá Chester (1 de 2)'));
    expect(screen.getByRole('button', { name: 'Ampliar zoom' })).toBeInTheDocument();

    const stage = document.querySelector('.lightbox-stage');
    fireEvent.touchStart(stage, { touches: [{ clientX: 200 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 100 }] });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    fireEvent.touchStart(stage, { touches: [{ clientX: 100 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 200 }] });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCerrar).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cerrar visor' }));
    expect(onCerrar).toHaveBeenCalledTimes(2);
  });

  it('con una sola imagen no muestra flechas ni contador y cierra al pulsar el fondo', async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();

    render(
      <ImageLightbox
        abierto={true}
        imagenes={['https://img.test/unica.jpg']}
        nombre="Lámpara"
        onCerrar={onCerrar}
      />
    );

    expect(screen.queryByRole('button', { name: 'Siguiente imagen' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Miniaturas de la galería' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('dialog'));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('muestra tira de miniaturas con múltiples imágenes, marca la activa y navega al pulsarla', async () => {
    const user = userEvent.setup();

    render(
      <ImageLightbox
        abierto={true}
        imagenes={['https://img.test/1.jpg', 'https://img.test/2.jpg', 'https://img.test/3.jpg']}
        indiceInicial={0}
        nombre="Aparador"
        onCerrar={vi.fn()}
      />
    );

    const tira = screen.getByRole('region', { name: 'Miniaturas de la galería' });
    expect(tira).toBeInTheDocument();

    const thumb1 = screen.getByRole('button', { name: 'Ver imagen 1' });
    const thumb3 = screen.getByRole('button', { name: 'Ver imagen 3' });
    expect(thumb1).toHaveAttribute('aria-current', 'true');
    expect(thumb1).toHaveClass('is-active');
    expect(thumb3).not.toHaveAttribute('aria-current');

    // Al hacer zoom y pulsar una miniatura, cambia a esa foto y resetea el zoom
    await user.click(screen.getByRole('button', { name: 'Ampliar zoom' }));
    expect(screen.getByRole('button', { name: 'Reducir zoom' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(thumb3);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByAltText('Aparador (3 de 3)')).toHaveAttribute('src', 'https://img.test/3.jpg');
    expect(thumb3).toHaveAttribute('aria-current', 'true');
    expect(thumb3).toHaveClass('is-active');
    expect(screen.getByRole('button', { name: 'Ampliar zoom' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('cierra con swipe-down en móvil (una o varias fotos) y no cierra con zoom activo o arrastre corto', async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();

    const { rerender } = render(
      <ImageLightbox
        abierto={true}
        imagenes={['https://img.test/unica.jpg']}
        nombre="Lámpara"
        onCerrar={onCerrar}
      />
    );

    const stage = document.querySelector('.lightbox-stage');

    // Arrastre corto (< 80px) no cierra y vuelve a su posición
    fireEvent.touchStart(stage, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchMove(stage, { touches: [{ clientX: 155, clientY: 145 }] });
    expect(document.querySelector('.lightbox-img-wrap')).toHaveClass('is-dragging');
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 155, clientY: 145 }] });
    expect(onCerrar).not.toHaveBeenCalled();

    // Arrastre hacia abajo >= 80px cierra el visor incluso con 1 sola foto
    fireEvent.touchStart(stage, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchMove(stage, { touches: [{ clientX: 155, clientY: 210 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 155, clientY: 210 }] });
    expect(onCerrar).toHaveBeenCalledTimes(1);

    // Con zoom activo, el swipe-down NO cierra
    rerender(
      <ImageLightbox
        abierto={true}
        imagenes={['https://img.test/1.jpg', 'https://img.test/2.jpg']}
        nombre="Sofá"
        onCerrar={onCerrar}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Ampliar zoom' }));
    const stage2 = document.querySelector('.lightbox-stage');
    fireEvent.touchStart(stage2, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchMove(stage2, { touches: [{ clientX: 150, clientY: 240 }] });
    fireEvent.touchEnd(stage2, { changedTouches: [{ clientX: 150, clientY: 240 }] });
    expect(onCerrar).toHaveBeenCalledTimes(1);

    // Sin zoom en galería multi-foto, swipe-down >= 80px sí cierra
    await user.click(screen.getByRole('button', { name: 'Reducir zoom' }));
    fireEvent.touchStart(stage2, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchEnd(stage2, { changedTouches: [{ clientX: 155, clientY: 200 }] });
    expect(onCerrar).toHaveBeenCalledTimes(2);
  });
});
