/* Notificaciones no bloqueantes. */

import { $, esc } from './dom.js';
import { icon } from './components.js';

const TONE_ICON = {
  success: 'check',
  error: 'alert',
  info: 'info',
};

export function toast(message, type = 'success') {
  const host = $('#toasts');
  if (!host) return;

  const element = document.createElement('div');
  element.className = `toast toast-${type}`;
  element.setAttribute('role', type === 'error' ? 'alert' : 'status');
  element.innerHTML = `
    <span class="toast-icon">${icon(TONE_ICON[type] || 'info')}</span>
    <p>${esc(message)}</p>
    <button type="button" class="toast-close" aria-label="Cerrar notificación">${icon('x')}</button>`;

  host.appendChild(element);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    element.classList.add('toast-out');
    element.addEventListener('transitionend', () => element.remove(), { once: true });
    setTimeout(() => element.remove(), 400);
  };

  let timer = setTimeout(close, type === 'error' ? 6500 : 4000);

  element.addEventListener('mouseenter', () => clearTimeout(timer));
  element.addEventListener('mouseleave', () => {
    timer = setTimeout(close, 2200);
  });
  element.querySelector('.toast-close').addEventListener('click', () => {
    clearTimeout(timer);
    close();
  });
}
