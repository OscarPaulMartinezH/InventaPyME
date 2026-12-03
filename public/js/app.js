/* Arranque de InventaPyME: registro de vistas y renderizado. */

import { state } from './state.js';
import { register, getView, setRenderer, navigate } from './router.js';
import { renderShell, initShell, initTheme, tabsFor } from './shell.js';
import { toast } from './ui/toast.js';
import { emptyState } from './ui/components.js';

import * as auth from './views/auth.js';
import * as catalogo from './views/catalogo.js';
import * as carrito from './views/carrito.js';
import * as mis from './views/mis.js';
import * as panel from './views/panel.js';
import * as productos from './views/productos.js';
import * as inventario from './views/inventario.js';
import * as pedidos from './views/pedidos.js';
import * as reportes from './views/reportes.js';
import * as usuarios from './views/usuarios.js';

const VIEWS = {
  login: auth.login,
  registro: auth.registro,
  catalogo: catalogo.catalogo,
  carrito: carrito.carrito,
  mis: mis.mis,
  panel: panel.panel,
  productos: productos.productos,
  inventario: inventario.inventario,
  pedidos: pedidos.pedidos,
  reportes: reportes.reportes,
  usuarios: usuarios.usuarios,
};

Object.entries(VIEWS).forEach(([name, view]) => register(name, view));
setRenderer(draw);

const PUBLIC_VIEWS = new Set(['login', 'registro']);

function ensureView() {
  if (PUBLIC_VIEWS.has(state.view)) return;
  const tabs = tabsFor();
  if (!tabs.some(([key]) => key === state.view)) {
    state.view = tabs[0][0];
  }
}

async function draw() {
  ensureView();
  renderShell();

  const view = getView(state.view);
  const main = document.getElementById('contenido');
  if (!view) {
    toast('La vista solicitada no existe', 'error');
    return;
  }

  main.setAttribute('aria-busy', 'true');
  try {
    await view();
  } catch (error) {
    if (error?.name !== 'AbortError' && !error?.handled) {
      toast(error?.message || 'No se pudo cargar la vista', 'error');
      main.innerHTML = emptyState({
        icon: 'alert',
        title: 'No se pudo cargar la vista',
        text: error?.message || 'Intenta de nuevo en unos momentos.',
      });
    }
  } finally {
    main.removeAttribute('aria-busy');
  }
}

document.getElementById('contenido').addEventListener('click', (event) => {
  const link = event.target.closest('[data-nav]');
  if (!link) return;
  event.preventDefault();
  navigate(link.dataset.nav);
});

initTheme();
initShell();
draw();
