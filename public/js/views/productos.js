/* Administración del catálogo de productos (solo administradores). */

import { api } from '../api.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { $, esc, money } from '../ui/dom.js';
import { icon, table, stockLabel, setBusy } from '../ui/components.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

function categoryOptions() {
  return state.categories
    .map((category) => `<option value="${category.id}">${esc(category.nombre)}</option>`)
    .join('');
}

export async function productos() {
  if (!state.categories.length) {
    state.categories = await api('categorias');
  }

  const products = await api('productos');
  state.products = products;

  const rows = products.map((product) => [
    `<span class="mono">${esc(product.sku)}</span>`,
    `<strong>${esc(product.nombre)}</strong>`,
    money(product.precio),
    `<div class="meter-cell"><strong>${product.existencia} u.</strong><span class="muted small">${esc(stockLabel(product))}</span></div>`,
    esc(product.categoria || '—'),
    `<div class="row-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-edit="${product.id}" aria-label="Editar ${esc(product.nombre)}">${icon('pencil')} Editar</button>
      <button type="button" class="btn btn-danger-ghost btn-sm" data-del="${product.id}" aria-label="Dar de baja ${esc(product.nombre)}">${icon('trash')} Baja</button>
    </div>`,
  ]);

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Productos</h1><p>Administra el catálogo, precios y existencias mínimas.</p></div>
      <div class="page-actions"><span class="badge badge-neutral">${products.length} producto${products.length === 1 ? '' : 's'}</span></div>
    </div>

    <div class="stack">
      <section class="card" id="product-form-card">
        <div class="card-head">
          <div>
            <h2 id="form-title">Nuevo producto</h2>
            <p class="muted small" id="form-sub">Completa los datos para agregarlo al catálogo.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="cancel-edit" hidden>${icon('x')} Cancelar edición</button>
        </div>

        <form id="product-form" novalidate>
          <div class="form-grid">
            <div class="field">
              <label for="p-sku">SKU <span class="req">*</span></label>
              <input id="p-sku" name="sku" required maxlength="40" autocomplete="off" placeholder="Ej. PAP-001">
            </div>
            <div class="field">
              <label for="p-nombre">Nombre <span class="req">*</span></label>
              <input id="p-nombre" name="nombre" required maxlength="120" placeholder="Ej. Cuaderno profesional">
            </div>
            <div class="field">
              <label for="p-precio">Precio <span class="req">*</span></label>
              <input id="p-precio" name="precio" type="number" min="0" step="0.01" required placeholder="0.00">
            </div>
            <div class="field">
              <label for="p-costo">Costo</label>
              <input id="p-costo" name="costo" type="number" min="0" step="0.01" value="0">
            </div>
            <div class="field">
              <label for="p-minimo">Existencia mínima</label>
              <input id="p-minimo" name="minimo" type="number" min="0" step="1" value="5">
            </div>
            <div class="field">
              <label for="p-categoria">Categoría</label>
              <select id="p-categoria" name="categoria_id">
                <option value="">Sin categoría</option>
                ${categoryOptions()}
              </select>
            </div>
            <div class="field span-2">
              <label for="p-desc">Descripción</label>
              <textarea id="p-desc" name="descripcion" rows="3" maxlength="500" placeholder="Descripción breve del producto"></textarea>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary" id="save-product">${icon('check')} Guardar producto</button>
            <button type="button" class="btn btn-secondary" id="reset-product">${icon('x')} Limpiar</button>
          </div>
        </form>

        <hr class="divider">

        <form id="category-form" class="inline-form" novalidate>
          <div class="field grow">
            <label for="new-cat">Nueva categoría</label>
            <input id="new-cat" maxlength="80" placeholder="Ej. Bebidas" required>
          </div>
          <button type="submit" class="btn btn-secondary">${icon('plus')} Agregar categoría</button>
        </form>
      </section>

      <section id="products-table">
        ${table({
          columns: [
            { label: 'SKU' },
            { label: 'Producto' },
            { label: 'Precio' },
            { label: 'Existencia' },
            { label: 'Categoría' },
            { label: 'Acciones' },
          ],
          rows,
          empty: 'Aún no hay productos registrados.',
        })}
      </section>
    </div>`;

  const form = $('#product-form');
  let editingId = null;

  function resetForm() {
    editingId = null;
    form.reset();
    $('#p-costo').value = 0;
    $('#p-minimo').value = 5;
    $('#form-title').textContent = 'Nuevo producto';
    $('#form-sub').textContent = 'Completa los datos para agregarlo al catálogo.';
    $('#cancel-edit').hidden = true;
    $('#save-product').innerHTML = `${icon('check')} Guardar producto`;
  }

  function fillForm(product) {
    editingId = product.id;
    $('#p-sku').value = product.sku || '';
    $('#p-nombre').value = product.nombre || '';
    $('#p-precio').value = product.precio ?? '';
    $('#p-costo').value = product.costo ?? 0;
    $('#p-minimo').value = product.minimo ?? 5;
    $('#p-categoria').value = product.categoria_id ?? '';
    $('#p-desc').value = product.descripcion || '';
    $('#form-title').textContent = 'Editar producto';
    $('#form-sub').textContent = `Modificando ${product.nombre}`;
    $('#cancel-edit').hidden = false;
    $('#save-product').innerHTML = `${icon('check')} Guardar cambios`;
    $('#product-form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#p-sku').focus({ preventScroll: true });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const payload = {
      sku: form.elements.sku.value.trim(),
      nombre: form.elements.nombre.value.trim(),
      precio: form.elements.precio.value,
      costo: form.elements.costo.value || 0,
      minimo: form.elements.minimo.value || 5,
      categoria_id: form.elements.categoria_id.value || null,
      descripcion: form.elements.descripcion.value.trim(),
    };

    const button = $('#save-product');
    setBusy(button, true, editingId ? 'Guardando cambios…' : 'Guardando…');
    try {
      await api(`productos${editingId ? `/${editingId}` : ''}`, editingId ? 'PUT' : 'POST', payload);
      toast(editingId ? 'Producto actualizado' : 'Producto creado');
      await productos();
    } catch (error) {
      toast(error.message, 'error');
      setBusy(button, false);
    }
  });

  $('#reset-product').addEventListener('click', resetForm);
  $('#cancel-edit').addEventListener('click', resetForm);

  $('#products-table').addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      const product = state.products.find((entry) => entry.id === Number(edit.dataset.edit));
      if (product) fillForm(product);
      return;
    }

    const remove = event.target.closest('[data-del]');
    if (!remove) return;

    const product = state.products.find((entry) => entry.id === Number(remove.dataset.del));
    if (!product) return;

    const confirmed = await confirmDialog({
      title: 'Dar de baja producto',
      message: `“${product.nombre}” dejará de mostrarse en el catálogo y no podrá pedirse.`,
      confirmText: 'Dar de baja',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await api(`productos/${product.id}`, 'DELETE');
      toast('Producto dado de baja');
      navigate('productos');
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  $('#category-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#new-cat');
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }

    try {
      await api('categorias', 'POST', { nombre: name });
      state.categories = await api('categorias');
      toast('Categoría creada');
      navigate('productos');
    } catch (error) {
      toast(error.message, 'error');
    }
  });
}
