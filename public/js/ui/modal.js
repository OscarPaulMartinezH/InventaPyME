/* Diálogos de confirmación accesibles basados en <dialog>. */

import { $, esc } from './dom.js';
import { icon } from './components.js';

export function confirmDialog({
  title = '¿Confirmar acción?',
  message = '',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
} = {}) {
  const dialog = $('#modal');
  if (!dialog) return Promise.resolve(window.confirm(message || title));

  return new Promise((resolve) => {
    dialog.innerHTML = `
      <div class="modal-head">
        <h2 id="modal-title">${esc(title)}</h2>
        <button type="button" class="icon-btn" data-cancel aria-label="Cerrar">${icon('x')}</button>
      </div>
      <div class="modal-body"><p>${esc(message)}</p></div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-cancel>${esc(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmText)}</button>
      </div>`;

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      dialog.close();
      resolve(value);
    };

    dialog.querySelectorAll('[data-cancel]').forEach((button) => {
      button.addEventListener('click', () => finish(false));
    });

    dialog.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
    dialog.oncancel = (event) => {
      event.preventDefault();
      finish(false);
    };

    dialog.showModal();
    dialog.querySelector('[data-confirm]').focus();
  });
}
