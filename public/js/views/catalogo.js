/* Catálogo de productos con búsqueda y filtros. */

import { api } from '../api.js';
import { state, isClient } from '../state.js';
import { $, esc, money, debounce, initials } from '../ui/dom.js';
import { icon, stockBadge, emptyState, skeletonCards } from '../ui/components.js';
import { toast } from '../ui/toast.js';
import { updateCartBadge } from '../shell.js';

let controller = null;

function toneFor(text) {
  let hash = 0;
  for (const char of String(text || '')) hash = (hash * 31 + char.charCodeAt(0)) % 6;
  return hash + 1;
}

function productCard(product) {
  const soldOut = Number(product.existencia) <= 0;
  const action = isClient()
    ? `<button type="button" class="btn ${soldOut ? 'btn-secondary' : 'btn-primary'} btn-block"
         ${soldOut ? 'disabled' : `data-add="${product.id}"`}>
         ${soldOut ? `${icon('x')} Agotado` : `${icon('cart')} Agregar al carrito`}
       </button>`
    : '';

  return `<article class="product-card">
    <div class="product-thumb thumb-${toneFor(product.nombre)}">
      <span aria-hidden="true">${esc(initials(product.nombre))}</span>
      ${stockBadge(product)}
    </div>
    <div class="product-body">
      <p class="eyebrow">${esc(product.categoria || 'Sin categoría')}</p>
      <h2 class="product-name">${esc(product.nombre)}</h2>
      <p class="product-desc">${esc(product.descripcion || 'Sin descripción.')}</p>
      <div class="product-foot">
        <p class="price">${money(product.precio)}</p>
        <span class="muted small">SKU ${esc(product.sku)}</span>
      </div>
      ${action}
    </div>
  </article>`;
}

async function load() {
  const list = $('#lista');
  if (!list) return;

  controller?.abort();
  controller = new AbortController();

  const params = new URLSearchParams({
    q: state.filters.q,
    cat: state.filters.cat,
    max: state.filters.max,
  });

  try {
    const products = await api(`productos?${params}`, 'GET', undefined, { signal: controller.signal });
    state.products = products;

    const count = $('#result-count');
    if (count) count.textContent = `${products.length} producto${products.length === 1 ? '' : 's'}`;

    list.innerHTML = products.length
      ? products.map(productCard).join('')
      : emptyState({
        icon: 'search',
        title: 'Sin resultados',
        text: 'Prueba con otros filtros o limpia la búsqueda.',
      });
  } catch (error) {
    if (error.name === 'AbortError') return;
    list.innerHTML = emptyState({
      icon: 'alert',
      title: 'No se pudo cargar el catálogo',
      text: error.message,
    });
    toast(error.message, 'error');
  }
}

function addToCart(product, button) {
  const item = state.cart.find((entry) => entry.id === product.id);

  if (item) {
    if (item.n >= Number(product.existencia)) {
      toast('No hay más existencias disponibles', 'error');
      return;
    }
    item.n += 1;
  } else {
    state.cart.push({
      id: product.id,
      nombre: product.nombre,
      precio: Number(product.precio),
      n: 1,
      max: Number(product.existencia),
    });
  }

  updateCartBadge();
  toast(`${product.nombre} agregado al carrito`);

  if (!button) return;
  const original = button.innerHTML;
  button.classList.add('btn-added');
  button.innerHTML = `${icon('check')} Agregado`;
  button.disabled = true;
  setTimeout(() => {
    if (!button.isConnected) return;
    button.classList.remove('btn-added');
    button.innerHTML = original;
    button.disabled = false;
  }, 1000);
}

export async function catalogo() {
  if (!state.categories.length) {
    try {
      state.categories = await api('categorias');
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  const categoryOptions = state.categories
    .map((category) => `<option value="${category.id}" ${String(state.filters.cat) === String(category.id) ? 'selected' : ''}>${esc(category.nombre)}</option>`)
    .join('');

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Catálogo</h1>
        <p>Explora los productos disponibles en tu PyME.</p>
      </div>
      <div class="page-actions">
        <span id="result-count" class="badge badge-neutral">Cargando…</span>
      </div>
    </div>

    <form id="filters" class="filters card" role="search" novalidate>
      <div class="search-field">
        ${icon('search')}
        <input id="q" type="search" value="${esc(state.filters.q)}" placeholder="Buscar por nombre…" aria-label="Buscar producto">
      </div>
      <select id="cat" aria-label="Filtrar por categoría">
        <option value="">Todas las categorías</option>
        ${categoryOptions}
      </select>
      <input id="max" type="number" min="0" step="0.01" value="${esc(state.filters.max)}" placeholder="Precio máximo" aria-label="Precio máximo">
      <button type="button" class="btn btn-ghost" id="clear-filters">${icon('x')} Limpiar</button>
    </form>

    <div id="lista" class="product-grid" aria-live="polite">${skeletonCards(8)}</div>`;

  const reload = debounce(load, 250);

  $('#q').addEventListener('input', (event) => {
    state.filters.q = event.target.value;
    reload();
  });

  $('#cat').addEventListener('change', (event) => {
    state.filters.cat = event.target.value;
    load();
  });

  $('#max').addEventListener('input', (event) => {
    state.filters.max = event.target.value;
    reload();
  });

  $('#clear-filters').addEventListener('click', () => {
    state.filters = { q: '', cat: '', max: '' };
    $('#q').value = '';
    $('#cat').value = '';
    $('#max').value = '';
    load();
    $('#q').focus();
  });

  $('#lista').addEventListener('click', (event) => {
    const button = event.target.closest('[data-add]');
    if (!button) return;
    const product = state.products.find((entry) => entry.id === Number(button.dataset.add));
    if (product) addToCart(product, button);
  });

  await load();
}
