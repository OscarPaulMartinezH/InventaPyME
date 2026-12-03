/* Panel de resumen para administradores y empleados. */

import { api } from '../api.js';
import { state, isAdmin } from '../state.js';
import { $, esc, money } from '../ui/dom.js';
import { icon, ROLE_LABELS, statCard, stockBadge } from '../ui/components.js';

function alertRow(product) {
  const ratio = Number(product.minimo) > 0
    ? Math.min(100, Math.round((Number(product.existencia) / Number(product.minimo)) * 100))
    : 0;
  const width = Number(product.existencia) <= 0 ? 0 : Math.max(6, ratio);

  return `<div class="alert-row">
    <div>
      <p class="alert-name">${esc(product.nombre)}</p>
      <p class="muted small">SKU ${esc(product.sku)} · mínimo ${product.minimo}</p>
    </div>
    <div class="alert-meter">
      <div class="meter"><span style="width:${width}%"></span></div>
      <span class="muted small">${product.existencia} en existencia</span>
    </div>
    <div>${stockBadge(product)}</div>
  </div>`;
}

export async function panel() {
  const [stats, alerts] = await Promise.all([api('panel'), api('alertas')]);
  const firstName = String(state.user?.nombre || '').split(' ')[0];

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Hola, ${esc(firstName)}</h1>
        <p>Este es el estado de tu inventario hoy.</p>
      </div>
      <div class="page-actions">
        <span class="badge badge-info">${esc(ROLE_LABELS[state.user?.rol] || '')}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="inventario">${icon('boxes')} Inventario</button>
        ${isAdmin() ? `<button type="button" class="btn btn-primary btn-sm" data-nav="productos">${icon('plus')} Nuevo producto</button>` : ''}
      </div>
    </div>

    <div class="stat-grid">
      ${statCard({
        icon: 'alert',
        label: 'Por agotarse',
        value: stats.agotarse,
        tone: Number(stats.agotarse) > 0 ? 'warning' : 'success',
      })}
      ${statCard({
        icon: 'clipboard',
        label: 'Pedidos pendientes',
        value: stats.pendientes,
        tone: Number(stats.pendientes) > 0 ? 'info' : 'success',
      })}
      ${statCard({
        icon: 'chart',
        label: 'Ventas de hoy',
        value: money(stats.ventasHoy),
        tone: 'brand',
      })}
    </div>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Productos por agotarse</h2>
          <p class="muted small">Existencias en o por debajo del mínimo configurado.</p>
        </div>
        <span class="badge ${alerts.length ? 'badge-warning' : 'badge-success'}">${alerts.length}</span>
      </div>
      ${alerts.length
        ? `<div class="alert-list">${alerts.map(alertRow).join('')}</div>`
        : '<p class="muted">No hay productos por debajo del mínimo. Todo en orden.</p>'}
    </section>`;
}
