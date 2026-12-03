/* Carrito de compras del cliente. */

import { state, cartCount, cartTotal } from '../state.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { $, esc, money, initials, clamp } from '../ui/dom.js';
import { icon, emptyState, setBusy } from '../ui/components.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { updateCartBadge } from '../shell.js';

function cartRow(item, index) {
  return `<div class="cart-item">
    <div class="cart-thumb" aria-hidden="true">${esc(initials(item.nombre))}</div>
    <div class="cart-info">
      <p class="cart-name">${esc(item.nombre)}</p>
      <p class="muted small">${money(item.precio)} c/u · ${item.max} disponibles</p>
    </div>
    <div class="qty" role="group" aria-label="Cantidad de ${esc(item.nombre)}">
      <button type="button" class="icon-btn qty-btn" data-step="-1" data-k="${index}" aria-label="Quitar una unidad">${icon('minus')}</button>
      <input class="qty-input" data-k="${index}" type="number" min="1" max="${item.max}" value="${item.n}" aria-label="Cantidad de ${esc(item.nombre)}">
      <button type="button" class="icon-btn qty-btn" data-step="1" data-k="${index}" aria-label="Añadir una unidad">${icon('plus')}</button>
    </div>
    <div class="cart-line">
      <p class="line-total" data-line="${index}">${money(item.n * item.precio)}</p>
      <button type="button" class="icon-btn danger" data-remove="${index}" aria-label="Quitar ${esc(item.nombre)} del carrito">${icon('trash')}</button>
    </div>
  </div>`;
}

function updateSummary() {
  const count = $('#sum-count');
  const subtotal = $('#sum-sub');
  const total = $('#sum-total');
  if (count) count.textContent = String(cartCount());
  if (subtotal) subtotal.textContent = money(cartTotal());
  if (total) total.textContent = money(cartTotal());
}

function syncRow(index) {
  const item = state.cart[index];
  if (!item) return;

  const line = $(`[data-line="${index}"]`);
  if (line) line.textContent = money(item.n * Number(item.precio));

  const input = $(`.qty-input[data-k="${index}"]`);
  if (input && document.activeElement !== input) input.value = String(item.n);

  updateSummary();
  updateCartBadge();
}

export async function carrito() {
  if (!state.cart.length) {
    $('#contenido').innerHTML = `
      <div class="page-head">
        <div><h1>Tu pedido</h1><p>Revisa las cantidades y confirma tu pedido.</p></div>
      </div>
      ${emptyState({
        icon: 'cart',
        title: 'Tu carrito está vacío',
        text: 'Agrega productos del catálogo para comenzar un pedido.',
        action: `<button type="button" class="btn btn-primary" data-nav="catalogo">${icon('box')} Ver catálogo</button>`,
      })}`;
    return;
  }

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Tu pedido</h1><p>Revisa las cantidades y confirma tu pedido.</p></div>
      <div class="page-actions"><span class="badge badge-info">${cartCount()} artículo${cartCount() === 1 ? '' : 's'}</span></div>
    </div>

    <div class="cart-layout" id="cart-root">
      <section class="card cart-items" aria-label="Productos del carrito">
        ${state.cart.map(cartRow).join('')}
      </section>

      <aside class="card cart-summary" aria-label="Resumen del pedido">
        <h2>Resumen</h2>
        <dl class="summary-lines">
          <div><dt>Artículos</dt><dd id="sum-count">${cartCount()}</dd></div>
          <div><dt>Subtotal</dt><dd id="sum-sub">${money(cartTotal())}</dd></div>
          <div class="total"><dt>Total</dt><dd id="sum-total">${money(cartTotal())}</dd></div>
        </dl>
        <button type="button" class="btn btn-primary btn-block" id="checkout">${icon('check')} Confirmar pedido</button>
        <button type="button" class="btn btn-secondary btn-block" data-nav="catalogo">${icon('arrow-right')} Seguir comprando</button>
        <button type="button" class="btn btn-ghost btn-block" id="clear-cart">${icon('trash')} Vaciar carrito</button>
      </aside>
    </div>`;

  const root = $('#cart-root');

  root.addEventListener('click', async (event) => {
    const step = event.target.closest('[data-step]');
    if (step) {
      changeQty(Number(step.dataset.k), Number(step.dataset.step));
      return;
    }

    const remove = event.target.closest('[data-remove]');
    if (remove) {
      await removeItem(Number(remove.dataset.remove));
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target.closest('.qty-input');
    if (input) setQty(Number(input.dataset.k), input.value, input);
  });

  $('#checkout').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setBusy(button, true, 'Enviando pedido…');
    try {
      await api('pedidos', 'POST', {
        items: state.cart.map((item) => ({ producto_id: item.id, cantidad: item.n })),
      });
      state.cart = [];
      updateCartBadge();
      toast('Pedido creado correctamente');
      navigate('mis');
    } catch (error) {
      toast(error.message, 'error');
      setBusy(button, false);
    }
  });

  $('#clear-cart').addEventListener('click', async () => {
    const confirmed = await confirmDialog({
      title: 'Vaciar carrito',
      message: 'Se quitarán todos los productos del carrito. Esta acción no se puede deshacer.',
      confirmText: 'Vaciar',
      danger: true,
    });
    if (!confirmed) return;
    state.cart = [];
    updateCartBadge();
    navigate('carrito');
  });
}

function changeQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;

  const next = clamp(item.n + delta, 1, item.max);
  if (next === item.n) {
    if (delta > 0) toast('No hay más existencias disponibles', 'error');
    return;
  }

  item.n = next;
  syncRow(index);
}

function setQty(index, raw, input) {
  const item = state.cart[index];
  if (!item) return;

  const parsed = parseInt(raw, 10);
  const next = clamp(Number.isFinite(parsed) ? parsed : 1, 1, item.max);
  item.n = next;
  if (input) input.value = String(next);
  syncRow(index);
}

async function removeItem(index) {
  const item = state.cart[index];
  if (!item) return;

  const confirmed = await confirmDialog({
    title: 'Quitar producto',
    message: `¿Quitar “${item.nombre}” del carrito?`,
    confirmText: 'Quitar',
    danger: true,
  });
  if (!confirmed) return;

  state.cart.splice(index, 1);
  updateCartBadge();
  navigate('carrito');
}
