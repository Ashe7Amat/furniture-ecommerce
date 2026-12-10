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
    await user.click(screen.getByRole('dialog'));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
