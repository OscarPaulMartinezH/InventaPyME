/* Header, navegación, menú de usuario y tema claro/oscuro. */

import { state, isStaff, isAdmin, cartCount, logout } from './state.js';
import { navigate } from './router.js';
import { $, esc, initials } from './ui/dom.js';
import { icon, ROLE_LABELS } from './ui/components.js';
import { toast } from './ui/toast.js';

export function tabsFor() {
  if (!state.user) {
    return [['catalogo', 'Catálogo', 'box']];
  }

  if (isStaff()) {
    const tabs = [
      ['panel', 'Panel', 'dashboard'],
      ...(isAdmin() ? [['productos', 'Productos', 'tag']] : []),
      ['inventario', 'Inventario', 'boxes'],
      ['pedidos', 'Pedidos', 'clipboard'],
    ];
    if (isAdmin()) {
      tabs.push(['reportes', 'Reportes', 'chart'], ['usuarios', 'Usuarios', 'users']);
    }
    return tabs;
  }

  return [
    ['catalogo', 'Catálogo', 'box'],
    ['carrito', 'Carrito', 'cart'],
    ['mis', 'Mis pedidos', 'receipt'],
  ];
}

const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

export function initTheme() {
  const saved = localStorage.getItem('theme');
  const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme =
    saved === 'dark' || saved === 'light' ? saved : (systemDark ? 'dark' : 'light');
}

export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
  renderShell();
}

export function renderShell() {
  const nav = $('#nav');
  if (nav) {
    nav.innerHTML = tabsFor().map(([key, label, iconName]) => {
      const active = state.view === key;
      const count = key === 'carrito' ? cartCount() : 0;
      return `<button type="button" class="nav-link${active ? ' is-active' : ''}" data-nav="${key}"${active ? ' aria-current="page"' : ''}>
        ${icon(iconName)}<span>${esc(label)}</span>${count ? `<span class="nav-count">${count}</span>` : ''}
      </button>`;
    }).join('');
  }

  const who = $('#who');
  if (who) {
    who.innerHTML = state.user
      ? `<span class="avatar" aria-hidden="true">${esc(initials(state.user.nombre))}</span>
         <span class="who-text"><strong>${esc(state.user.nombre)}</strong><small>${esc(ROLE_LABELS[state.user.rol] || state.user.rol)}</small></span>`
      : '';
  }

  const io = $('#io');
  if (io) {
    io.className = `btn btn-sm ${state.user ? 'btn-secondary' : 'btn-primary'}`;
    io.innerHTML = state.user
      ? `${icon('logout')}<span>Salir</span>`
      : `${icon('user')}<span>Ingresar</span>`;
    io.setAttribute('aria-label', state.user ? 'Cerrar sesión' : 'Iniciar sesión');
  }

  const themeButton = $('#theme-toggle');
  if (themeButton) {
    const theme = currentTheme();
    themeButton.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    themeButton.setAttribute('aria-label', theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro');
  }
}

export function updateCartBadge() {
  const button = $('#nav [data-nav="carrito"]');
  if (!button) return;

  const count = cartCount();
  let badge = button.querySelector('.nav-count');

  if (!count) {
    badge?.remove();
    return;
  }

  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'nav-count';
    button.appendChild(badge);
  }
  badge.textContent = String(count);
}

export function initShell() {
  const nav = $('#nav');
  const menuButton = $('#menu-toggle');

  const closeMenu = () => {
    nav?.classList.remove('is-open');
    menuButton?.setAttribute('aria-expanded', 'false');
  };

  menuButton?.addEventListener('click', () => {
    const open = nav?.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  document.querySelector('.app-header')?.addEventListener('click', (event) => {
    const link = event.target.closest('[data-nav]');
    if (!link) return;
    event.preventDefault();
    closeMenu();
    navigate(link.dataset.nav);
  });

  $('#theme-toggle')?.addEventListener('click', toggleTheme);

  $('#io')?.addEventListener('click', () => {
    if (state.user) {
      logout();
      toast('Sesión cerrada');
      navigate('catalogo');
    } else {
      navigate('login');
    }
  });
}
