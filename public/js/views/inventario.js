/* Inventario: movimientos, existencias e historial (kardex). */

import { api } from '../api.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { $, esc, fmtDateTime } from '../ui/dom.js';
import { icon, table, badge, stockBadge, setBusy } from '../ui/components.js';
import { toast } from '../ui/toast.js';

const MOVE_LABELS = { entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste' };
const MOVE_TONES = { entrada: 'success', salida: 'danger', ajuste: 'warning' };

function meterCell(product) {
  const ratio = Number(product.minimo) > 0
    ? Math.min(100, Math.round((Number(product.existencia) / Number(product.minimo)) * 100))
    : 0;
  const width = Number(product.existencia) <= 0 ? 0 : Math.max(6, ratio);
  return `<div class="meter-cell">
    <strong>${product.existencia} u.</strong>
    <div class="meter"><span style="width:${width}%"></span></div>
  </div>`;
}

function kardexHead(product) {
  return `<div class="card-head">
    <div>
      <h2>Historial · ${esc(product.nombre)}</h2>
      <p class="muted small">Últimos 100 movimientos registrados.</p>
    </div>
    <button type="button" class="icon-btn" id="close-kardex" aria-label="Cerrar historial">${icon('x')}</button>
  </div>`;
}

export async function inventario() {
  const products = await api('productos');
  state.products = products;

  const options = products
    .map((product) => `<option value="${product.id}">${esc(product.nombre)} — ${product.existencia} en existencia</option>`)
    .join('');

  const rows = products.map((product) => [
    `<span class="mono">${esc(product.sku)}</span>`,
    `<strong>${esc(product.nombre)}</strong>`,
    meterCell(product),
    stockBadge(product),
  ]);

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Inventario</h1><p>Registra entradas, salidas y ajustes de existencias.</p></div>
      <div class="page-actions"><span class="badge badge-neutral">${products.length} producto${products.length === 1 ? '' : 's'}</span></div>
    </div>

    <div class="stack">
      <section class="card">
        <div class="card-head">
          <div>
            <h2>Registrar movimiento</h2>
            <p class="muted small">Los ajustes aceptan cantidades positivas o negativas y requieren motivo.</p>
          </div>
        </div>

        <form id="mov-form" novalidate>
          <div class="form-grid">
            <div class="field span-2">
              <label for="m-producto">Producto</label>
              <select id="m-producto" required>${options}</select>
            </div>
            <div class="field">
              <label for="m-tipo">Tipo de movimiento</label>
              <select id="m-tipo">
                <option value="entrada">Entrada</option>
                <option value="salida">Salida</option>
                <option value="ajuste">Ajuste (+/−)</option>
              </select>
            </div>
            <div class="field">
              <label for="m-cantidad">Cantidad</label>
              <input id="m-cantidad" type="number" step="1" placeholder="0" required>
            </div>
            <div class="field span-2">
              <label for="m-motivo">Motivo</label>
              <input id="m-motivo" maxlength="160" placeholder="Ej. Compra a proveedor">
              <p class="hint">Obligatorio cuando el tipo es ajuste.</p>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">${icon('check')} Registrar movimiento</button>
            <button type="button" class="btn btn-secondary" id="view-kardex">${icon('clipboard')} Ver historial</button>
          </div>
        </form>
      </section>

      <section id="kardex" class="card kardex" hidden></section>

      <section id="stock-table">
        <div class="card-head">
          <h2>Existencias</h2>
          <span class="badge badge-neutral">${products.length}</span>
        </div>
        ${table({
          columns: [
            { label: 'SKU' },
            { label: 'Producto' },
            { label: 'Existencia' },
            { label: 'Estado' },
          ],
          rows,
          empty: 'No hay productos registrados.',
        })}
      </section>
    </div>`;

  const form = $('#mov-form');

  async function openKardex() {
    const box = $('#kardex');
    const product = state.products.find((entry) => entry.id === Number($('#m-producto').value));
    if (!product) return;

    box.hidden = false;
    box.innerHTML = `${kardexHead(product)}<p class="muted">Cargando…</p>`;
    $('#close-kardex').addEventListener('click', () => { box.hidden = true; });

    try {
      const moves = await api(`inventario/${product.id}`);
      box.innerHTML = `${kardexHead(product)}${table({
        columns: [
          { label: 'Fecha' },
          { label: 'Tipo' },
          { label: 'Cantidad' },
          { label: 'Saldo' },
          { label: 'Motivo' },
          { label: 'Usuario' },
        ],
        rows: moves.map((move) => [
          fmtDateTime(move.fecha),
          badge(MOVE_TONES[move.tipo] || 'neutral', MOVE_LABELS[move.tipo] || move.tipo),
          `<strong>${Number(move.cantidad) > 0 ? '+' : ''}${move.cantidad}</strong>`,
          move.saldo,
          esc(move.motivo || '—'),
          esc(move.usuario || '—'),
        ]),
        empty: 'Sin movimientos registrados.',
      })}`;
      $('#close-kardex').addEventListener('click', () => { box.hidden = true; });
    } catch (error) {
      box.innerHTML = `${kardexHead(product)}<p class="form-error">${esc(error.message)}</p>`;
      $('#close-kardex').addEventListener('click', () => { box.hidden = true; });
      toast(error.message, 'error');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const productId = $('#m-producto').value;
    const type = $('#m-tipo').value;
    const quantity = parseInt($('#m-cantidad').value, 10);
    const reason = $('#m-motivo').value.trim();

    if (!productId) {
      toast('Selecciona un producto', 'error');
      return;
    }
    if (!Number.isInteger(quantity) || quantity === 0) {
      toast('La cantidad debe ser un número distinto de cero', 'error');
      $('#m-cantidad').focus();
      return;
    }
    if (type !== 'ajuste' && quantity < 0) {
      toast('La cantidad debe ser positiva para entradas y salidas', 'error');
      $('#m-cantidad').focus();
      return;
    }
    if (type === 'ajuste' && !reason) {
      toast('El ajuste requiere un motivo', 'error');
      $('#m-motivo').focus();
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    setBusy(submit, true, 'Registrando…');
    try {
      await api('inventario', 'POST', {
        producto_id: productId,
        tipo: type,
        cantidad: quantity,
        motivo: reason,
      });
      toast('Movimiento registrado');
      navigate('inventario');
    } catch (error) {
      toast(error.message, 'error');
      setBusy(submit, false);
    }
  });

  $('#view-kardex').addEventListener('click', openKardex);

  $('#m-producto').addEventListener('change', () => {
    if (!$('#kardex').hidden) openKardex();
  });
}
