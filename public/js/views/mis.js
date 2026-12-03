/* Historial de pedidos del cliente. */

import { api } from '../api.js';
import { $, esc, money, fmtDate } from '../ui/dom.js';
import { icon, emptyState, statusBadge, table } from '../ui/components.js';

export async function mis() {
  const orders = await api('pedidos');

  const content = orders.length
    ? table({
      columns: [
        { label: 'Folio' },
        { label: 'Fecha' },
        { label: 'Detalle' },
        { label: 'Total' },
        { label: 'Estado' },
      ],
      rows: orders.map((order) => [
        `<span class="mono">${esc(order.folio || '—')}</span>`,
        fmtDate(order.fecha),
        `<span class="cell-detail" title="${esc(order.detalle || '')}">${esc(order.detalle || '—')}</span>`,
        money(order.total),
        statusBadge(order.estado),
      ]),
    })
    : emptyState({
      icon: 'receipt',
      title: 'Aún no tienes pedidos',
      text: 'Cuando confirmes un pedido aparecerá aquí con su estado.',
      action: `<button type="button" class="btn btn-primary" data-nav="catalogo">${icon('box')} Ir al catálogo</button>`,
    });

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Mis pedidos</h1><p>Consulta el estado de tus compras.</p></div>
      <div class="page-actions"><span class="badge badge-neutral">${orders.length} pedido${orders.length === 1 ? '' : 's'}</span></div>
    </div>
    ${content}`;
}
