/* Gestión de pedidos para administradores y empleados. */

import { api } from '../api.js';
import { navigate } from '../router.js';
import { $, esc, money, fmtDate } from '../ui/dom.js';
import { icon, table, statusBadge, setBusy, STATUS_LABELS } from '../ui/components.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

const CONFIRMATIONS = {
  confirmado: {
    title: 'Confirmar pedido',
    message: 'Se descontarán las existencias de los productos del inventario.',
    confirmText: 'Confirmar pedido',
    danger: false,
  },
  entregado: {
    title: 'Marcar como entregado',
    message: 'El pedido se marcará como entregado al cliente.',
    confirmText: 'Marcar entregado',
    danger: false,
  },
  cancelado: {
    title: 'Cancelar pedido',
    message: 'Si el pedido estaba confirmado, las existencias se devolverán al inventario. Esta acción no se puede deshacer.',
    confirmText: 'Cancelar pedido',
    danger: true,
  },
};

function actions(order) {
  const buttons = [];

  if (order.estado === 'pendiente') {
    buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-order="${order.id}" data-state="confirmado">${icon('check')} Confirmar</button>`);
  }
  if (order.estado === 'confirmado') {
    buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-order="${order.id}" data-state="entregado">${icon('check')} Entregar</button>`);
  }
  if (['pendiente', 'confirmado'].includes(order.estado)) {
    buttons.push(`<button type="button" class="btn btn-danger-ghost btn-sm" data-order="${order.id}" data-state="cancelado">${icon('x')} Cancelar</button>`);
  }

  return `<div class="row-actions">${buttons.join('') || '<span class="muted small">—</span>'}</div>`;
}

export async function pedidos() {
  const orders = await api('pedidos');
  const pending = orders.filter((order) => order.estado === 'pendiente').length;

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Pedidos</h1><p>Confirma, entrega o cancela los pedidos de tus clientes.</p></div>
      <div class="page-actions">
        ${pending ? `<span class="badge badge-warning">${pending} pendiente${pending === 1 ? '' : 's'}</span>` : '<span class="badge badge-success">Sin pendientes</span>'}
      </div>
    </div>
    <section id="orders-table">
      ${table({
        columns: [
          { label: 'Folio' },
          { label: 'Cliente' },
          { label: 'Detalle' },
          { label: 'Fecha' },
          { label: 'Total' },
          { label: 'Estado' },
          { label: 'Acciones' },
        ],
        rows: orders.map((order) => [
          `<span class="mono">${esc(order.folio || '—')}</span>`,
          esc(order.cliente || '—'),
          `<span class="cell-detail" title="${esc(order.detalle || '')}">${esc(order.detalle || '—')}</span>`,
          fmtDate(order.fecha),
          money(order.total),
          statusBadge(order.estado),
          actions(order),
        ]),
        empty: 'Aún no hay pedidos registrados.',
      })}
    </section>`;

  $('#orders-table').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-order]');
    if (!button) return;

    const nextState = button.dataset.state;
    const config = CONFIRMATIONS[nextState];
    if (!config) return;

    const confirmed = await confirmDialog(config);
    if (!confirmed) return;

    setBusy(button, true);
    try {
      await api(`pedidos/${button.dataset.order}/estado`, 'PUT', { estado: nextState });
      toast(`Pedido marcado como ${STATUS_LABELS[nextState].toLowerCase()}`);
      navigate('pedidos');
    } catch (error) {
      toast(error.message, 'error');
      setBusy(button, false);
    }
  });
}
