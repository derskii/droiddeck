import type React from 'react';

/**
 * Spawn a lightweight Material Design 3 pointer-origin ripple inside clickable surfaces.
 */
export function triggerRipple(event: React.MouseEvent<HTMLElement>): void {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const size = Math.max(rect.width, rect.height) * 1.4;
  const x = event.clientX ? event.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
  const y = event.clientY ? event.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;

  const wave = document.createElement('span');
  wave.className = 'ripple-wave';
  wave.style.width = `${size}px`;
  wave.style.height = `${size}px`;
  wave.style.left = `${x}px`;
  wave.style.top = `${y}px`;

  target.appendChild(wave);
  wave.addEventListener(
    'animationend',
    () => {
      wave.remove();
    },
    { once: true }
  );
}
