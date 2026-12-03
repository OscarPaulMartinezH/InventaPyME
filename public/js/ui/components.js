/* Componentes de interfaz reutilizables. */

import { esc, money } from './dom.js';

export const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;

export const ROLE_LABELS = {
  admin: 'Administrador',
  empleado: 'Empleado',
  cliente: 'Cliente',
};

export const STATUS_LABELS = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

const STATUS_TONES = {
  pendiente: 'warning',
  confirmado: 'info',
  entregado: 'success',
  cancelado: 'neutral',
};

export const statusBadge = (status) =>
  `<span class="badge badge-${STATUS_TONES[status] || 'neutral'}">${esc(STATUS_LABELS[status] || status)}</span>`;

export const stockTone = (product) => {
  if (Number(product.existencia) <= 0) return 'danger';
  if (Number(product.existencia) <= Number(product.minimo)) return 'warning';
  return 'success';
};

export const stockLabel = (product) => {
  if (Number(product.existencia) <= 0) return 'Agotado';
  if (Number(product.existencia) <= Number(product.minimo)) return `Quedan ${product.existencia}`;
  return 'Disponible';
};

export const stockBadge = (product) =>
  `<span class="badge badge-${stockTone(product)}"><span class="dot"></span>${esc(stockLabel(product))}</span>`;

export function badge(tone, text) {
  return `<span class="badge badge-${tone}">${esc(text)}</span>`;
}

export function table({ columns = [], rows = [], empty = 'Sin registros' }) {
  const head = columns.map((column) => `<th scope="col">${esc(column.label)}</th>`).join('');
  const body = rows.length
    ? rows
      .map((cells) => `<tr>${cells
        .map((cell, index) => `<td data-label="${esc(columns[index]?.label ?? '')}">${cell}</td>`)
        .join('')}</tr>`)
      .join('')
    : `<tr><td colspan="${columns.length}" data-label="" class="table-empty">${esc(empty)}</td></tr>`;

  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function statCard({ icon: iconName, label, value, tone = 'brand' }) {
  return `<article class="stat-card stat-${tone}">
    <span class="stat-icon">${icon(iconName)}</span>
    <div>
      <p class="stat-label">${esc(label)}</p>
      <p class="stat-value">${value}</p>
    </div>
  </article>`;
}

export function emptyState({ icon: iconName = 'box', title, text, action = '' }) {
  return `<div class="empty-state">
    <span class="empty-icon">${icon(iconName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${action}
  </div>`;
}

export function pageHead(title, subtitle = '', actions = '') {
  return `<div class="page-head">
    <div>
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
    </div>
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}
  </div>`;
}

export function setBusy(button, busy, text = 'Procesando…') {
  if (!button) return;
  if (busy) {
    if (!button.dataset.label) button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(text)}`;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (button.dataset.label) {
      button.innerHTML = button.dataset.label;
      delete button.dataset.label;
    }
  }
}

export function skeletonCards(count = 6) {
  return Array.from({ length: count }, () => `<article class="product-card skeleton-card" aria-hidden="true">
    <div class="product-thumb"></div>
    <div class="product-body">
      <div class="sk-line" style="width:40%"></div>
      <div class="sk-line" style="width:85%"></div>
      <div class="sk-line" style="width:70%"></div>
      <div class="sk-line" style="width:50%"></div>
      <div class="sk-line" style="width:100%;height:38px;margin-top:8px"></div>
    </div>
  </article>`).join('');
}

/* Exportado para vistas que muestran importes dentro de una celda. */
export { money };
