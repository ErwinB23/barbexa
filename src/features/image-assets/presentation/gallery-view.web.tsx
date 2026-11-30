import { UiIcon } from '../../../shared/ui/ui-icon.web';
import { useEffect, useRef, useState } from 'react';
import type { ImageGateway } from '../application/image-gateway';
import { useGalleryImages } from './gallery-images.web';
import { galleryStyles } from './gallery-styles.web';
export function GalleryIcon({
  name,
}: {
  name: 'previous' | 'next' | 'pause' | 'play' | 'close' | 'trash' | 'image';
}) {
  return <UiIcon name={name} />;
}
export function GalleryViewWeb({
  gateway,
  shopId,
  name,
}: {
  gateway: ImageGateway;
  shopId: string;
  name: string;
}) {
  const [refresh, setRefresh] = useState(0),
    [selected, setSelected] = useState<number | null>(null),
    [closing, setClosing] = useState(false);

  const state = useGalleryImages(gateway, shopId, 'catalog', refresh);
  const strip = useRef<HTMLDivElement>(null),
    group = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLElement | null>(null),
    closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interaction = useRef({
    focus: false,
    pointer: false,
    touch: false,
    manual: -Infinity,
  });
  const drag = useRef<{ id: number; x: number; scroll: number } | null>(null),
    moved = useRef(false);
  function release() {
    interaction.current.pointer = false;
    interaction.current.touch = false;
    interaction.current.manual = -Infinity;
    drag.current = null;
    if (strip.current) delete strip.current.dataset.dragging;
  }
  useEffect(() => {
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, []);
  const images = state.config?.images ?? [];
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (images.length < 2 || reduced || selected !== null) return;
    let frame = 0,
      last = 0,
      position = strip.current?.scrollLeft ?? 0,
      written = position;
    const tick = (time: number) => {
      const element = strip.current,
        unit = group.current
          ? group.current.getBoundingClientRect().width + 12
          : 0;
      if (
        last &&
        element &&
        unit &&
        !document.hidden &&
        !interaction.current.focus &&
        !interaction.current.pointer &&
        !interaction.current.touch &&
        time - interaction.current.manual > 2500
      ) {
        if (Math.abs(element.scrollLeft - written) > 1)
          position = element.scrollLeft;
        position += Math.min(time - last, 50) * 0.026;
        if (position >= unit) position -= unit;
        element.scrollLeft = position;
      } else if (element) position = element.scrollLeft;
      if (element) written = element.scrollLeft;
      last = time;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [images.length, reduced, selected]);
  useEffect(() => {
    if (selected !== null && dialog.current && !dialog.current.open)
      dialog.current.showModal();
  }, [selected]);
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );
  const close = () => {
    if (closing) return;
    setClosing(true);
    closeTimer.current = setTimeout(
      () => {
        dialog.current?.close();
        setSelected(null);
        setClosing(false);
        if (trigger.current?.isConnected)
          trigger.current.focus({ preventScroll: true });
      },
      reduced ? 0 : 180,
    );
  };
  const navigate = (delta: number) =>
    setSelected((index) =>
      index === null ? null : (index + delta + images.length) % images.length,
    );
  const step = (delta: number) => {
    interaction.current.manual = performance.now();
    if (
      delta < 0 &&
      strip.current &&
      strip.current.scrollLeft < 1 &&
      group.current
    )
      strip.current.scrollLeft =
        group.current.getBoundingClientRect().width + 12;
    strip.current?.scrollBy({
      left: delta * 240,
      behavior: reduced ? 'auto' : 'smooth',
    });
  };
  if (state.phase === 'error')
    return (
      <div className="bx-gallery-notice" role="status">
        No se pudo consultar la galería.{' '}
        <button type="button" onClick={() => setRefresh((v) => v + 1)}>
          Reintentar
        </button>
      </div>
    );
  if (!images.length) return null;
  return (
    <section
      className="bx-sd-card bx-gallery"
      aria-label={`Galería de ${name}`}
    >
      <style>{galleryStyles}</style>
      <div className="bx-gallery-head">
        <div>
          <h2>Galería</h2>
          <p>Conoce nuestro espacio y nuestros trabajos.</p>
        </div>
      </div>
      <div
        ref={strip}
        className="bx-gallery-strip"
        tabIndex={0}
        aria-label="Fotografías de la barbería; desplaza para ver más"
        onDragStart={(event) => event.preventDefault()}
        onFocusCapture={(event) => {
          interaction.current.focus = (event.target as HTMLElement).matches(
            ':focus-visible',
          );
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            interaction.current.focus = false;
        }}
        onTouchStart={() => {
          interaction.current.touch = true;
        }}
        onTouchEnd={() => {
          interaction.current.touch = false;
          interaction.current.manual = -Infinity;
        }}
        onTouchCancel={() => {
          interaction.current.touch = false;
          interaction.current.manual = -Infinity;
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          moved.current = false;
          interaction.current.focus = false;
          interaction.current.pointer = true;
          if (event.pointerType === 'mouse')
            drag.current = {
              id: event.pointerId,
              x: event.clientX,
              scroll: event.currentTarget.scrollLeft,
            };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          const delta = event.clientX - start.x;
          if (!moved.current && Math.abs(delta) < 5) return;
          moved.current = true;
          event.preventDefault();
          event.currentTarget.dataset.dragging = 'true';
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.scrollLeft = start.scroll - delta;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onClickCapture={(event) => {
          if (moved.current && event.detail !== 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onWheel={() => {
          interaction.current.manual = performance.now();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            step(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
      >
        <div className="bx-gallery-track">
          {Array.from({ length: images.length > 1 ? 4 : 1 }, (_, copy) => (
            <div
              ref={copy === 0 ? group : undefined}
              key={copy}
              className="bx-gallery-group"
              aria-hidden={copy > 0 ? true : undefined}
            >
              {images.map((image, index) => (
                <button
                  key={image.imageId}
                  type="button"
                  className="bx-gallery-photo"
                  tabIndex={copy > 0 ? -1 : 0}
                  aria-label={`Ampliar fotografía ${index + 1} de ${name}`}
                  disabled={!state.urls[image.imageId]}
                  onClick={(event) => {
                    trigger.current =
                      copy === 0 ? event.currentTarget : strip.current;
                    setSelected(index);
                  }}
                >
                  {state.urls[image.imageId] ? (
                    <img
                      src={state.urls[image.imageId]}
                      alt={copy > 0 ? '' : `Fotografía ${index + 1} de ${name}`}
                      loading="lazy"
                    />
                  ) : (
                    <span className="bx-gallery-placeholder">
                      {state.failed.includes(image.imageId)
                        ? 'Fotografía no disponible'
                        : 'Cargando fotografía…'}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      {state.failed.length > 0 && (
        <button
          type="button"
          className="bx-gallery-button"
          onClick={() => setRefresh((v) => v + 1)}
        >
          Reintentar fotografías
        </button>
      )}
      <dialog
        ref={dialog}
        className={`bx-gallery bx-gallery-lightbox${closing ? ' is-closing' : ''}`}
        aria-modal="true"
        aria-labelledby="bx-gallery-lightbox-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            navigate(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
      >
        <header>
          <h3 id="bx-gallery-lightbox-title">{name}</h3>
          <button
            type="button"
            className="bx-gallery-icon"
            aria-label="Cerrar fotografía"
            onClick={close}
          >
            <GalleryIcon name="close" />
          </button>
        </header>
        {selected !== null &&
          images[selected] &&
          (state.urls[images[selected].imageId] ? (
            <img
              key={images[selected].imageId}
              src={state.urls[images[selected].imageId]}
              alt={`Fotografía ${selected + 1} de ${name}`}
            />
          ) : (
            <p role="status">Fotografía no disponible.</p>
          ))}
        <footer>
          <button
            type="button"
            className="bx-gallery-icon"
            disabled={images.length < 2}
            aria-label="Fotografía anterior"
            onClick={() => navigate(-1)}
          >
            <GalleryIcon name="previous" />
          </button>
          <span className="bx-gallery-counter" aria-live="polite">
            {selected === null ? '' : `${selected + 1} / ${images.length}`}
          </span>
          <button
            type="button"
            className="bx-gallery-icon"
            disabled={images.length < 2}
            aria-label="Fotografía siguiente"
            onClick={() => navigate(1)}
          >
            <GalleryIcon name="next" />
          </button>
        </footer>
      </dialog>
    </section>
  );
}
