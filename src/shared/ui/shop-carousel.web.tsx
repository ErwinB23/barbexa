import { useEffect, useRef, type ReactNode } from 'react';
export function animateShopCarousel(
  element: HTMLElement,
  paused: () => boolean,
) {
  let frame = 0,
    last = 0,
    position = element.scrollLeft,
    written = element.scrollLeft,
    direction = 1,
    stopped = false;
  const tick = (now: number) => {
    if (stopped) return;
    const elapsed = last ? Math.min(now - last, 50) : 0;
    last = now;
    if (Math.abs(element.scrollLeft - written) > 1)
      position = element.scrollLeft;
    if (paused() || document.hidden || element.clientWidth === 0) {
      position = element.scrollLeft;
    } else {
      const max = Math.max(0, element.scrollWidth - element.clientWidth);
      position = Math.min(
        max,
        Math.max(0, position + direction * elapsed * 0.018),
      );
      element.scrollLeft = position;
      if (position >= max) direction = -1;
      else if (position <= 0) direction = 1;
    }
    written = element.scrollLeft;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}
export function ShopCarouselWeb({
  children,
  enabled = true,
  label,
}: {
  children: readonly ReactNode[];
  enabled?: boolean;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    interaction = useRef({ focus: false, pressed: false }),
    drag = useRef<{ id: number; x: number; scroll: number } | null>(null),
    moved = useRef(false);
  const active = children.length > 3;
  function release() {
    interaction.current.pressed = false;
    drag.current = null;
    if (ref.current) delete ref.current.dataset.dragging;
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
  useEffect(() => {
    if (!active || !enabled || !ref.current) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let stop = () => {};
    const start = () => {
      stop();
      if (!media.matches)
        stop = animateShopCarousel(
          ref.current!,
          () => interaction.current.focus || interaction.current.pressed,
        );
    };
    start();
    media.addEventListener('change', start);
    return () => {
      stop();
      media.removeEventListener('change', start);
    };
  }, [active, enabled, children.length]);
  return (
    <>
      <style>{`
.bx-private .bx-shop-carousel.bx-shop-grid,.bx-shop-carousel.bx-shop-grid{display:flex;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;gap:21px;direction:ltr;padding-bottom:16px;margin-bottom:-16px;}
.bx-shop-carousel::-webkit-scrollbar{display:none;}.bx-shop-carousel>.bx-shop-card{flex:0 0 calc((100% - 42px)/3);}
.bx-shop-carousel{cursor:grab;}.bx-shop-carousel[data-dragging=true]{cursor:grabbing;user-select:none;}.bx-shop-carousel img{-webkit-user-drag:none;}
@media(max-width:1200px){.bx-shop-carousel>.bx-shop-card{flex-basis:calc((100% - 21px)/2);}}
@media(max-width:650px){.bx-shop-carousel>.bx-shop-card{flex-basis:100%;}}
`}</style>
      <div
        ref={ref}
        className={'bx-shop-grid' + (active ? ' bx-shop-carousel' : '')}
        aria-label={label}
        onDragStart={(e) => {
          if (active) e.preventDefault();
        }}
        onPointerDown={(e) => {
          if (!active || e.button !== 0) return;
          moved.current = false;
          interaction.current.pressed = true;
          interaction.current.focus = false;
          if (e.pointerType === 'mouse')
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              scroll: e.currentTarget.scrollLeft,
            };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || e.pointerId !== d.id) return;
          const distance = e.clientX - d.x;
          if (!moved.current && Math.abs(distance) < 5) return;
          moved.current = true;
          e.preventDefault();
          e.currentTarget.dataset.dragging = 'true';
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.scrollLeft = d.scroll - distance;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onClickCapture={(e) => {
          if (moved.current && e.detail !== 0) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onFocusCapture={(e) => {
          interaction.current.focus = (e.target as HTMLElement).matches(
            ':focus-visible',
          );
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            interaction.current.focus = false;
        }}
      >
        {children}
      </div>
    </>
  );
}
